import { z } from "zod";

export const publicCreateTokenSchema = z.object({
  orgSlug: z.string().trim().min(2).max(80),
  serviceId: z.string().uuid("Invalid service ID."),
  visitorName: z.string().trim().max(60).optional(),
  visitorPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,16}$/, "Enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  priorityRequested: z.enum(["standard", "priority"]).default("standard"),
  priorityReason: z.string().trim().max(80).optional(),
  accessibilityNeeds: z.boolean().default(false),
});

export const staffCreateTokenSchema = z
  .object({
    organizationId: z.string().uuid("Invalid organization ID."),
    serviceId: z.string().uuid("Invalid service ID."),
    visitorName: z.string().trim().max(60).optional(),
    visitorPhone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{7,16}$/, "Enter a valid phone number.")
      .optional()
      .or(z.literal("")),
    priorityClass: z.enum(["standard", "priority", "emergency"]),
    priorityReason: z.string().trim().max(120).optional(),
    accessibilityNeeds: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.priorityClass !== "emergency" ||
      Boolean(data.priorityReason && data.priorityReason.trim().length >= 2),
    {
      message: "A brief reason is required for emergency priority tokens.",
      path: ["priorityReason"],
    }
  );

export const callNextSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID."),
  serviceId: z.string().uuid().optional(),
});

export const counterStatusSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID."),
  status: z.enum(["open", "paused", "closed"]),
});

export const staffTransitionSchema = z
  .object({
    organizationId: z.string().uuid("Invalid organization ID."),
    action: z.enum([
      "start_serving",
      "complete",
      "recall",
      "skip",
      "no_show",
      "requeue",
      "escalate_emergency",
      "cancel",
    ]),
    counterId: z.string().uuid().optional(),
    reason: z.string().trim().max(160).optional(),
  })
  .refine(
    (data) =>
      data.action !== "escalate_emergency" ||
      Boolean(data.reason && data.reason.trim().length >= 2),
    {
      message: "A reason is required when escalating a token to emergency.",
      path: ["reason"],
    }
  );

export const sessionActionSchema = z.object({
  organizationId: z.string().uuid("Invalid organization ID."),
  action: z.enum(["open", "pause", "resume", "close"]),
});
