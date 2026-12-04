# QFLOW — FlowSense Queue Engine Specification

> **Related Documents:** [System Architecture](./SYSTEM_ARCHITECTURE.md) | [Database Schema](./DATABASE_SCHEMA.md) | [API Specification](./API_SPECIFICATION.md) | [Testing Strategy](./TESTING.md)

> **Transparency Statement:** FlowSense v1 is a **deterministic, rule-based scheduling and statistical smoothing (EWMA) engine**. It does **not** use machine learning or AI models. Every scheduling decision and wait-time estimate is reproducible, bounded, and explainable to staff in plain language ([ADR-001](./DECISIONS.md#adr-001-deterministic-flowsense-engine-instead-of-mlai)).

---

## 1. Queue & Token Lifecycle

### 1.1 Queue Session States
- `scheduled` -> `active` -> `paused` (temporary break, no new public check-ins) <-> `active` -> `closed` (end of day; resets daily sequence on next `active` session).

### 1.2 Token State Machine
```mermaid
stateDiagram-v2
    [*] --> waiting: QR Check-in / Staff Walk-in
    waiting --> called: FlowSense Call Next
    waiting --> cancelled: Visitor or Staff Cancel
    called --> serving: Visitor Arrives at Counter
    called --> called: Staff Recall
    called --> skipped: Temporary Skip (optional re-queue)
    called --> no_show: Visitor Absent
    serving --> completed: Service Finished (Updates EWMA)
    serving --> cancelled: Aborted Mid-Service
    skipped --> waiting: Staff Re-activate (keeps original check_in_at)
    completed --> [*]
    no_show --> [*]
    cancelled --> [*]
```

---

## 2. Priority Classes

| Class | Tier | Who Uses It | Creation Permission |
| :--- | :--- | :--- | :--- |
| `emergency` | Tier 3 (Highest) | Medical emergency, critical escalation | **Staff / Admin only** |
| `priority` | Tier 2 | Pre-booked appointment, senior citizen, pregnant visitor, differently-abled, special pass | Staff, or Visitor if org enables self-declared priority |
| `standard` | Tier 1 (Base) | General walk-in or QR visitor | Public QR & Staff |

---

## 3. Deterministic Scheduling Logic & Starvation Prevention

When a staff member at `counter` clicks **Call Next**, FlowSense filters eligible `waiting` tokens matching `counter.supported_service_ids` (or all active org services if empty) and applies a **three-stage deterministic selector**:

### Stage 1: Emergency Override
If one or more waiting tokens have `priority_class = 'emergency'`, select the `emergency` token with the earliest `(check_in_at ASC, sequence_number ASC)`.
- **Rule Applied:** `EMERGENCY_OVERRIDE`
- **Explanation:** `"Emergency override: Critical token {tokenNumber} prioritized immediately."`

### Stage 2: Starvation Prevention Guardrails *(FairFlow Engine)*
To ensure `standard` visitors are never starved by continuous `priority` arrivals, check two hard fairness rules (evaluated per service):

1. **Consecutive Priority Cap (`K_priority`, default `2`, configurable per service):**
   If `service.consecutive_priority_count >= service.consecutive_priority_cap` AND at least one `standard` token is waiting:
   - Select the longest-waiting `standard` token (`check_in_at ASC, sequence_number ASC`).
   - Reset `service.consecutive_priority_count = 0`.
   - **Rule Applied:** `FAIRNESS_RATIO_CAP`
   - **Explanation:** `"Fairness ratio: {K} consecutive priority tokens served; serving longest-waiting standard token {tokenNumber}."`

2. **Hard Aging Threshold (`T_max_wait`, default `25` minutes, configurable per service):**
   Compute `wait_minutes = (now - token.check_in_at) / 60s`.
   If any `standard` token has `wait_minutes >= service.aging_threshold_minutes`:
   - Select the `standard` token with the highest `wait_minutes` (tie-break: `sequence_number ASC`).
   - Reset `service.consecutive_priority_count = 0`.
   - **Rule Applied:** `AGING_PROMOTION`
   - **Explanation:** `"Fairness safeguard: Standard token {tokenNumber} waited {wait_minutes}m (limit {T_max_wait}m), promoted ahead of priority queue."`

### Stage 3: Weighted Priority + Aging Score
For remaining non-emergency tokens (`priority` and `standard`), compute:
$$\text{score}(t) = W_{\text{base}}(t.\text{priority\_class}) + \alpha \times \text{wait\_minutes}(t)$$
Where defaults are:
- $W_{\text{base}}(\text{priority}) = 40.0$
- $W_{\text{base}}(\text{standard}) = 0.0$
- Aging rate $\alpha = 1.0\text{ point per minute waited}$

Select token with maximum `score(t)` (tie-break: `check_in_at ASC`, then `sequence_number ASC`).
- If selected token is `priority`, increment `service.consecutive_priority_count += 1`.
- If selected token is `standard`, reset `service.consecutive_priority_count = 0`.
- **Rule Applied:** `WEIGHTED_PRIORITY_SCORE`
- **Explanation:** `"Selected {tokenNumber} ({priority_class}, base {W_base} + {wait_minutes}m wait = {score} pts)."`

*(Notice: With $W_{\text{base}}(\text{priority}) = 40$ and $\alpha = 1.0$, a `standard` token naturally catches up to a newly arrived `priority` token after 40 minutes, while Stage 2's hard aging threshold of 25m and consecutive cap of 2 provide double protection against starvation.)*

---

## 4. Multi-Counter Workload Distribution

- **Pull-Based Atomic Claim:** Counters pull work on demand when staff click **Call Next**, preventing tokens from getting stuck behind a stalled or paused counter.
- **Multi-Service Counters:** If a counter serves multiple services (`supported_service_ids` has 2+ IDs, or is empty = all org services), FlowSense evaluates eligible `waiting` tokens across all supported services of that counter using each token's respective service thresholds and normalized score.
- **Open Counter Capacity ($C_{\text{active}}$):** Wait-time predictions count only counters with `status = 'open'` whose `supported_service_ids` include the target service (minimum `1` fallback in denominator to avoid division by zero if all counters are temporarily paused; UI displays `"Counters paused"` when `open_counters = 0`).

---

## 5. Dynamic Wait-Time Prediction (EWMA) & Queue Pressure

### 5.1 Service-Time Tracking
When a token transitions from `serving` to `completed`:
$$d_{\text{obs}} = \frac{\text{completed\_at} - \text{serving\_started\_at}}{60}$$
Outlier filter (prevents forgotten open tickets from skewing predictions):
- Valid sample range: $d_{\text{obs}} \in [0.5\text{ min},\ 120.0\text{ min}]$ (configurable per service). Samples outside bounds are recorded in `service_events` but excluded from EWMA updates.

### 5.2 Exponentially Weighted Moving Average (EWMA)
- **Cold Start:** Before the first valid completion in a session/service, $\hat{S}_0 = \text{service.default\_service\_minutes}$ (e.g., `8.0` min).
- **Update Formula** ($\lambda = 0.3$, responsive to recent shifts without overreacting to one slow visitor):
  $$\hat{S}_t = \lambda \cdot d_{\text{obs}} + (1 - \lambda) \cdot \hat{S}_{t-1}$$

### 5.3 Estimated Wait Time (EWT) for a Visitor
For a waiting token at deterministic sorted rank $k$ ($k = 0$ means next to be called) for a service served by $C_{\text{active}}$ open counters:
1. Estimate remaining time for each currently `serving` token $c$ on those counters:
   $$r_c = \max\left(1.0,\ \hat{S}_t - \text{elapsed\_minutes}(c)\right)$$
2. Predicted wait in minutes:
   $$\text{EWT}(k) = \frac{k \cdot \hat{S}_t + \sum_{c \in \text{serving}} r_c}{C_{\text{active}}}$$
   If $C_{\text{active}} = 0$ (all counters paused/closed), display `"Paused / Unknown"` rather than a misleading number.
3. **Smart Return Window (for `/track/[tokenId]`):**
   Compute a realistic arrival buffer around $\text{EWT}(k)$ (e.g., $\pm 2.5\text{ min}$ or $\pm 15\%$ rounded to whole minutes):
   - `min_minutes = max(0, round(EWT - buffer))`
   - `max_minutes = round(EWT + buffer)`
   - `start_time = now + min_minutes`, `end_time = now + max_minutes` (formatted e.g. `10:05 – 10:10`).

### 5.4 Queue Pressure Estimation *(CrowdSense UI Panel)*
Given $N_{\text{waiting}}$ waiting tokens and a target SLA window (default `30` minutes):
$$P = \frac{N_{\text{waiting}} \times \hat{S}_t}{\max(1, C_{\text{active}}) \times \text{SLA\_minutes}}$$
- `Low` (`Green · Normal`): $P < 0.7$
- `Moderate` (`Amber · Elevated`): $0.7 \le P < 1.2$
- `High` (`Red · High Pressure`): $P \ge 1.2$ (UI warns visitors and recommends opening an idle counter to staff)

---

## 6. Pseudocode (Deterministic Reference)

```ts
function selectNextToken(
  waitingTokens: Token[],
  servicesById: Record<string, ServiceConfig>,
  now: Date
): SelectionResult | null {
  if (waitingTokens.length === 0) return null;

  const byArrival = (a: Token, b: Token) =>
    a.checkInAt.getTime() - b.checkInAt.getTime() || a.sequenceNumber - b.sequenceNumber;

  // Stage 1: Emergency Override
  const emergencies = waitingTokens.filter((t) => t.priorityClass === "emergency").sort(byArrival);
  if (emergencies.length > 0) {
    const chosen = emergencies[0];
    return {
      token: chosen,
      ruleApplied: "EMERGENCY_OVERRIDE",
      score: 10000,
      explanation: `Emergency override: Critical token ${chosen.tokenNumber} prioritized immediately.`,
    };
  }

  // Stage 2: Starvation Prevention (Aging Threshold or Consecutive Priority Cap)
  const agedStandard = waitingTokens
    .filter((t) => {
      if (t.priorityClass !== "standard") return false;
      const waitMin = (now.getTime() - t.checkInAt.getTime()) / 60000;
      return waitMin >= servicesById[t.serviceId].agingThresholdMinutes;
    })
    .sort(byArrival);

  if (agedStandard.length > 0) {
    const chosen = agedStandard[0];
    const waitMin = Math.floor((now.getTime() - chosen.checkInAt.getTime()) / 60000);
    const limit = servicesById[chosen.serviceId].agingThresholdMinutes;
    return {
      token: chosen,
      ruleApplied: "AGING_PROMOTION",
      score: 5000 + waitMin,
      explanation: `Fairness safeguard: Standard token ${chosen.tokenNumber} waited ${waitMin}m (limit ${limit}m), promoted ahead of priority queue.`,
    };
  }

  const ratioTriggeredStandard = waitingTokens
    .filter((t) => {
      if (t.priorityClass !== "standard") return false;
      const svc = servicesById[t.serviceId];
      return svc.consecutivePriorityCount >= svc.consecutivePriorityCap;
    })
    .sort(byArrival);

  if (ratioTriggeredStandard.length > 0) {
    const chosen = ratioTriggeredStandard[0];
    const cap = servicesById[chosen.serviceId].consecutivePriorityCap;
    return {
      token: chosen,
      ruleApplied: "FAIRNESS_RATIO_CAP",
      score: 4000,
      explanation: `Fairness ratio: ${cap} consecutive priority tokens served; serving longest-waiting standard token ${chosen.tokenNumber}.`,
    };
  }

  // Stage 3: Weighted Priority + Linear Aging Score
  const scored = waitingTokens.map((t) => {
    const waitMin = Math.max(0, (now.getTime() - t.checkInAt.getTime()) / 60000);
    const baseWeight = t.priorityClass === "priority" ? 40 : 0;
    const score = Number((baseWeight + waitMin).toFixed(2));
    return { token: t, baseWeight, waitMin: Math.floor(waitMin), score };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.token.checkInAt.getTime() - b.token.checkInAt.getTime() ||
      a.token.sequenceNumber - b.token.sequenceNumber
  );

  const winner = scored[0];
  return {
    token: winner.token,
    ruleApplied: "WEIGHTED_PRIORITY_SCORE",
    score: winner.score,
    explanation: `Selected ${winner.token.tokenNumber} (${winner.token.priorityClass}, base ${winner.baseWeight} + ${winner.waitMin}m wait = ${winner.score} pts).`,
  };
}
```

---

## 7. Example Scheduling Scenarios

| Scenario | Waiting Queue State | FlowSense Choice | Rule & Explanation |
| :--- | :--- | :--- | :--- |
| **1. Emergency Arrival** | `A-010` (standard, 25m wait), `B-003` (priority, 10m wait), `A-015` (emergency, 1m wait) | `A-015` | `EMERGENCY_OVERRIDE` — immediate service regardless of arrival time |
| **2. Starvation Guard (Aging)** | `A-004` (standard, 27m wait; threshold 25m), `B-008` (priority, 5m wait) | `A-004` | `AGING_PROMOTION` — standard token waited >= 25m limit |
| **3. Starvation Guard (Ratio Cap)** | `consecutive_priority_count = 2` (cap `2`), `A-009` (standard, 12m), `B-009` (priority, 10m) | `A-009` | `FAIRNESS_RATIO_CAP` — guarantees 1 standard turn after 2 priority calls |
| **4. Normal Priority Ordering** | `consecutive_priority_count = 1`, `A-012` (standard, 15m -> 15 pts), `B-010` (priority, 2m -> 42 pts) | `B-010` | `WEIGHTED_PRIORITY_SCORE` — 42 pts > 15 pts |

---

## 8. Edge Cases & Evaluation Against FIFO

### Edge Cases Handled
- **Empty Queue:** Returns `null` gracefully without advancing sequence or throwing errors.
- **No `serving_started_at` (Staff jumped straight from `called` to `completed`):** Do not record an invalid `0s` duration in EWMA; fall back to previous EWMA.
- **Concurrent Multi-Counter Calls:** Executed inside a database transaction locking the selected row (`FOR UPDATE SKIP LOCKED`) so two counters never claim the same token.
- **Paused Counters:** Excluded from $C_{\text{active}}$; if all counters are paused, EWT shows `"Paused"` instead of `Infinity`.

### Evaluation Framework: FlowSense vs. FIFO / Manual Queues *(Benchmarked in Phase 2)*
FlowSense will be benchmarked against a naive FIFO replay over synthetic and anonymized session logs using four objective metrics:
1. **Priority / Emergency Turnaround Time:** Time from `check_in_at` to `called_at` for urgent/priority classes.
2. **Standard Visitor Max Wait & Starvation Rate:** Percentage of `standard` tokens exceeding `aging_threshold_minutes`.
3. **Wait-Time Prediction Error (MAE / MAPE):** $|\text{actual\_wait} - \text{estimated\_wait\_at\_checkin}|$ compared against static average wait guesses.
4. **Counter Idle Balance:** Variance in completed tokens across open counters serving shared services.
