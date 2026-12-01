import type { ClientRecommendation } from "../../../convex/recommendations";
import type { StatusTone } from "@/features/status/status-meta";
import { technicalKindOf } from "../../../convex/lib/recommendationStage";

export type { ClientRecommendation };
export type RecommendationContent = NonNullable<ClientRecommendation["content"]>;
export type Intervention = RecommendationContent["intervention"];
export type DecisionStatus = ClientRecommendation["decisionStatus"];
export type DismissReason = NonNullable<ClientRecommendation["dismissReason"]>;
export type ScoreLevel = NonNullable<ClientRecommendation["scores"]>["value"]["level"];

export const INTERVENTION_LABEL: Record<Intervention, string> = {
  eliminate: "Remove a step",
  simplify: "Simplify",
  standardise: "Standardise",
  role_or_policy: "Role or policy",
  training: "Training",
  workflow: "Workflow",
  integration: "Integration",
  ai_assist: "AI assist",
  agent: "Agent",
};

/**
 * Whether a recommendation changes systems or adds AI. A recommendation from
 * the evidence stage combines people, systems and AI parts under one main kind
 * that is often "Standardise"; it is technical when a technical kind is part
 * of it. See `technicalKindOf`.
 */
export function isTechnical(
  content: Pick<RecommendationContent, "intervention" | "supportingInterventions" | "changes">,
): boolean {
  return technicalKindOf(content) !== null;
}

export type ChangePart = keyof NonNullable<RecommendationContent["changes"]>;

export const CHANGE_PART_LABEL: Record<ChangePart, string> = {
  people: "People",
  system: "Systems",
  ai: "AI",
};

/**
 * A one-line kind for plain-text surfaces: the parts it changes ("People ·
 * Systems · AI") when it has them, otherwise its kind of change.
 */
export function kindLabel(content: RecommendationContent): string {
  const parts = changeParts(content);
  return parts.length > 0
    ? parts.map((part) => CHANGE_PART_LABEL[part]).join(" · ")
    : INTERVENTION_LABEL[content.intervention];
}

/** People first: the parts a recommendation changes, in reading order. */
export function changeParts(content: RecommendationContent): ChangePart[] {
  const changes = content.changes;
  if (!changes) return [];
  return (["people", "system", "ai"] as const).filter((part) => changes[part].trim() !== "");
}

export const DECISION_LABEL: Record<DecisionStatus, string> = {
  new: "New",
  shortlisted: "Shortlisted",
  dismissed: "Dismissed",
  in_progress: "In progress",
  done: "Done",
};

/** Only a decision asks for colour; "new" is the resting state. */
export const DECISION_TONE: Record<DecisionStatus, StatusTone> = {
  new: "neutral",
  shortlisted: "info",
  dismissed: "neutral",
  in_progress: "warning",
  done: "success",
};

export const DISMISS_REASONS: Array<{ value: DismissReason; label: string }> = [
  { value: "not_a_real_problem", label: "Not a real problem" },
  { value: "already_fixed", label: "Already fixed" },
  { value: "too_costly", label: "Too costly" },
  { value: "not_a_priority", label: "Not a priority" },
  { value: "wrong_recommendation", label: "Wrong recommendation" },
];

export const DISMISS_REASON_LABEL = Object.fromEntries(
  DISMISS_REASONS.map((reason) => [reason.value, reason.label]),
) as Record<DismissReason, string>;

export const CAUSE_BASIS_LABEL: Record<RecommendationContent["causeBasis"], string> = {
  reported: "Reported by a contributor",
  inferred: "Fabric's reading of the evidence",
  unknown: "Not known yet",
};

/** High value is good news; high effort is a cost worth flagging. */
export const VALUE_TONE: Record<ScoreLevel, StatusTone> = {
  high: "success",
  medium: "info",
  low: "neutral",
  unknown: "neutral",
};

export const EFFORT_TONE: Record<ScoreLevel, StatusTone> = {
  low: "success",
  medium: "neutral",
  high: "warning",
  unknown: "neutral",
};

export function interviewsLabel(interviews: number): string {
  if (interviews === 0) return "No interview cited";
  return `Based on ${interviews} ${interviews === 1 ? "interview" : "interviews"}`;
}
