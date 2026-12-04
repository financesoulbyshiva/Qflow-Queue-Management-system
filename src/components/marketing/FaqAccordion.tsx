"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "What is QFLOW?",
    answer:
      "QFLOW is a web-based queue management platform built for organisations that serve walk-in and scheduled visitors. It brings digital token generation, live visitor tracking, public waiting-area displays, and multi-counter staff operations together in one place.",
  },
  {
    question: "How can visitors join a queue?",
    answer:
      "Visitors can scan an organisation's QR code or open its queue link in a standard mobile browser to select a service and receive a token immediately—without downloading any mobile app. Reception or counter staff can also issue walk-in tokens directly from the Staff Dashboard.",
  },
  {
    question: "Can staff manage multiple counters?",
    answer:
      "Yes. Counter staff can sign in to the Staff Dashboard, open or switch between assigned counters, call the next token, start and complete service, recall or skip absent visitors, and view active queue pressure across the organisation.",
  },
  {
    question: "Can visitors track their tokens on mobile?",
    answer:
      "Yes. Every issued token has a dedicated tracking page that works in a standard smartphone browser. Visitors can see their token number, how many people are ahead of them, an estimated waiting time based on recent service durations, a Smart Return Window, and an option to cancel their token if they leave early.",
  },
  {
    question: "How does priority handling work?",
    answer:
      "QFLOW uses the deterministic FlowSense scheduling engine rather than opaque heuristics. Regular visitors are served in FIFO order, while priority or emergency tokens are routed fairly with configurable consecutive priority caps and waiting-time aging so regular visitors are never left waiting indefinitely.",
  },
  {
    question: "Is QFLOW suitable for small clinics?",
    answer:
      "Yes. A single-doctor clinic or small diagnostic centre can start with one queue and one counter on an existing laptop or tablet, then add extra service counters or priority lanes as daily visitor volume grows.",
  },
  {
    question: "Does QFLOW require special hardware?",
    answer:
      "No specialised hardware or kiosk terminal is required to get started. Staff operations, visitor tracking, and the Public Queue Display all run in modern web browsers across laptops, tablets, smartphones, and browser-capable lobby screens. Full offline sync for intermittent connectivity is planned for Phase 2.",
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-outline-variant/80 rounded-2xl border border-outline-variant/80 bg-surface-container-lowest">
      {FAQ_ITEMS.map((item, index) => {
        const isOpen = openIndex === index;
        const panelId = `faq-panel-${index}`;
        const buttonId = `faq-button-${index}`;

        return (
          <div key={item.question}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-container-low/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-6 sm:py-5"
              >
                <span className="font-display text-base font-semibold text-on-surface sm:text-lg">
                  {item.question}
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-on-surface-variant transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-primary" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="px-5 pb-5 text-sm leading-relaxed text-on-surface-variant sm:px-6"
            >
              {item.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
}
