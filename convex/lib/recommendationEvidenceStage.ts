import type { AIJsonSchema } from "./aiProvider";
import {
  serializeUntrustedEvidence,
  withUntrustedEvidenceBoundary,
} from "./aiPromptSafety";
import { withBritishEnglish } from "./aiLanguage";
import {
  buildRecommendationsUserContent,
  FREQUENCIES,
  INTERVENTIONS,
  makeNameScrubber,
  MAX_RECOMMENDATIONS,
  TECHNICAL_INTERVENTIONS,
  type GeneratedRecommendation,
  type Intervention,
  type RecommendationFrequency,
} from "./recommendationStage";

/**
 * The evidence-first recommendation stage (prompt variant "v11").
 *
 * v10 reads only the process flow, which is a model's summary of the
 * interviews. A rated review of 79 live recommendations
 * (docs/recommendations-evidence-review.md) found most failures were grounding
 * failures: problems nobody described, causes that restate the fix, and changes
 * that ignore a constraint a contributor did describe. In a blind proxy test,
 * Haiku given the transcripts themselves and the goal below beat the live
 * stage on all three processes tried.
 *
 * So this stage reads the transcripts as primary evidence and the flow only to
 * name the steps a change touches. Every recommendation must quote a
 * contributor, and the quotes are checked in code against exactly the text the
 * model was sent: a recommendation with no quote that checks out is dropped.
 * What would matter but nobody described comes back as questions for the next
 * interview instead of as a recommendation.
 *
 * It is a preview variant only until it has been compared with v10 on real
 * processes. Quotes and questions are kept in the preview row, never in
 * `processRecommendations`: a quote from a process with one contributor
 * identifies who said it.
 */

export const EVIDENCE_PROMPT_VARIANT = "v11" as const;
export const EVIDENCE_PROMPT_VERSION = "recommendations-v11-evidence-2026-12-01";

/**
 * Whether a run's recorded prompt version is the evidence stage, in any of its
 * revisions: a run started before a prompt change still finishes as v11.
 */
export function isEvidencePromptVersion(promptVersion: string): boolean {
  return promptVersion.startsWith("recommendations-v11-");
}

/**
 * v10's 12,000 tokens was not enough: on the 1 December prod preview, a v11
 * call on a three-interview process hit it, because thinking counts toward the
 * cap and v11's answer is longer (quotes, three parts, questions). 20,000 fits
 * a 280 s call (`isWithinTimeBudget`). To keep two asks inside the 10-minute
 * action limit (2 x 280 s = 560 s) the call has no transport retry of its own;
 * a 429 is still rescheduled by the caller, and a failed run is retried by
 * hand as today.
 */
export const EVIDENCE_MAX_TOKENS = 20_000;
export const EVIDENCE_TIMEOUT_MS = 280_000;
export const EVIDENCE_MAX_RETRIES = 0;
export const EVIDENCE_REASONING = "medium" as const;

/**
 * Transcript characters sent per process, about 70k tokens. The largest
 * process today is about 25k tokens of transcript; with the flow and the
 * prompt this keeps every call under Haiku's 100k-token price step.
 */
export const EVIDENCE_TRANSCRIPT_CHAR_BUDGET = 280_000;

/** A quote shorter than this proves little ("Yep, it helps."). */
const MIN_QUOTE_WORDS = 4;
/** Fragments between "..." shorter than this are not checked on their own. */
const MIN_QUOTE_PIECE_CHARS = 8;

const TOOL_NAME = "return_process_recommendations";

// ---------------------------------------------------------------------------
// Transcripts
// ---------------------------------------------------------------------------

export type RawEvidenceConversation = {
  inputMode?: string;
  contributorName: string;
  transcript?: ReadonlyArray<{
    role: string;
    content: string;
    speakerId?: string;
    speakerName?: string;
  }>;
  speakerLabels?: ReadonlyArray<{ speakerId: string; displayName: string }>;
};

export type EvidenceLine = {
  speaker: "interviewer" | "contributor";
  /** "Interviewer", "Contributor", or "Speaker N" in a recording. */
  label: string;
  text: string;
};

export type EvidenceContribution = {
  /** The N in "Conv. N", the numbering the flow's step sources use. */
  position: number;
  inputMode: string;
  lines: EvidenceLine[];
  /** Left out because the process went over the transcript budget. */
  leftOut: boolean;
};

/**
 * Transcripts as the model sees them: speakers by role, never by name, and
 * every known name in the text replaced. The quote gate checks against these
 * same lines, so a quote that crosses a removed name still matches.
 * Conversations are in "Conv. N" order; once the budget is spent the rest are
 * left out whole rather than cut mid-answer.
 */
export function prepareEvidenceTranscripts(
  conversations: readonly RawEvidenceConversation[],
  budgetChars: number = EVIDENCE_TRANSCRIPT_CHAR_BUDGET,
): EvidenceContribution[] {
  const names = conversations
    .flatMap((conversation) => [
      conversation.contributorName,
      ...(conversation.speakerLabels ?? []).map((label) => label.displayName),
      ...(conversation.transcript ?? []).flatMap((message) =>
        message.speakerName ? [message.speakerName] : [],
      ),
    ])
    // Diarisation placeholders ("Speaker 1") are not names; scrubbing them
    // would replace the word "Speaker" wherever it is said.
    .filter((name) => !/^(speaker|unknown|agent|contributor)\b/i.test(name.trim()));
  const { scrub } = makeNameScrubber(names, "[name]");

  let used = 0;
  return conversations.map((conversation, index) => {
    const messages = (conversation.transcript ?? []).filter(
      (message) => message.content.trim().length > 0,
    );
    const speakerKeys = [
      ...new Set(
        messages
          .filter((message) => message.role !== "ai")
          .map((message) => message.speakerId ?? message.speakerName ?? ""),
      ),
    ];
    // A recording can hold several people; an interview holds one.
    const numbered = speakerKeys.length > 1;
    const lines: EvidenceLine[] = messages.map((message) => {
      if (message.role === "ai") {
        return { speaker: "interviewer", label: "Interviewer", text: scrub(message.content.trim()) };
      }
      const key = message.speakerId ?? message.speakerName ?? "";
      return {
        speaker: "contributor",
        label: numbered ? `Speaker ${speakerKeys.indexOf(key) + 1}` : "Contributor",
        text: scrub(message.content.trim()),
      };
    });
    const size = lines.reduce((sum, line) => sum + line.label.length + line.text.length + 3, 0);
    const leftOut = used + size > budgetChars;
    if (!leftOut) used += size;
    return {
      position: index + 1,
      inputMode: conversation.inputMode ?? "agent",
      lines: leftOut ? [] : lines,
      leftOut,
    };
  });
}

function renderTranscripts(contributions: readonly EvidenceContribution[]): string {
  return contributions
    .map((contribution) => {
      const heading = `### Contribution ${contribution.position} (Conv. ${contribution.position}), ${
        contribution.inputMode === "agent" ? "interview" : "recording"
      }`;
      if (contribution.leftOut) {
        return `${heading}\n(Transcript left out: the process has more interview text than fits. Its steps are still in the flow.)`;
      }
      if (!contribution.lines.some((line) => line.speaker === "contributor")) {
        return `${heading}\n(The contributor said nothing in this transcript.)`;
      }
      return `${heading}\n${contribution.lines.map((line) => `${line.label}: ${line.text}`).join("\n")}`;
    })
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// Quote gate
// ---------------------------------------------------------------------------

export function normaliseForQuote(value: string): string {
  return String(value)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export type QuoteVerdict = "verified" | "weak" | "interviewer" | "not_found";

export type QuoteSource = {
  /** Every contributor line, by contribution position, normalised and joined. */
  contributorText: Map<number, string>;
  interviewerText: string;
};

export function quoteSourceFor(contributions: readonly EvidenceContribution[]): QuoteSource {
  const contributorText = new Map<number, string>();
  const interviewer: string[] = [];
  for (const contribution of contributions) {
    contributorText.set(
      contribution.position,
      normaliseForQuote(
        contribution.lines
          .filter((line) => line.speaker === "contributor")
          .map((line) => line.text)
          .join(" "),
      ),
    );
    interviewer.push(
      ...contribution.lines
        .filter((line) => line.speaker === "interviewer")
        .map((line) => line.text),
    );
  }
  return { contributorText, interviewerText: normaliseForQuote(interviewer.join(" ")) };
}

/**
 * Whether a quote is a contributor's own words. A quote may skip words with
 * "..."; each fragment of at least 8 characters must then appear. The cited
 * contribution number is not trusted: the words only have to appear in some
 * contributor's lines. Words found only in the interviewer's lines fail: the
 * interviewer's summary of an answer is not evidence. A verified quote under
 * four words is "weak" — it does not ground a recommendation on its own.
 */
function quotePieces(quote: string): string[] {
  return normaliseForQuote(quote)
    .split(/\s*\.\.\.\s*/)
    .map((piece) => piece.replace(/^["'\s]+|["'\s]+$/g, ""))
    .filter((piece) => piece.length >= MIN_QUOTE_PIECE_CHARS);
}

/**
 * The contribution whose contributor lines hold the whole quote, or null. The
 * model's own contribution number is not trusted: this is what a stored quote
 * links to.
 */
export function quotePosition(quote: string, source: QuoteSource): number | null {
  const pieces = quotePieces(quote);
  if (pieces.length === 0) return null;
  for (const [position, text] of source.contributorText) {
    if (pieces.every((piece) => text.includes(piece))) return position;
  }
  return null;
}

export function checkQuote(quote: string, source: QuoteSource): QuoteVerdict {
  const pieces = quotePieces(quote);
  if (pieces.length === 0) return "not_found";
  const texts = [...source.contributorText.values()];
  const fromContributor = pieces.every((piece) => texts.some((text) => text.includes(piece)));
  if (!fromContributor) {
    return pieces.every((piece) => source.interviewerText.includes(piece))
      ? "interviewer"
      : "not_found";
  }
  const words = normaliseForQuote(quote).split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  return words.length < MIN_QUOTE_WORDS ? "weak" : "verified";
}

// ---------------------------------------------------------------------------
// Prompt and schema
// ---------------------------------------------------------------------------

const INTERVENTION_GUIDE = `- "eliminate": stop doing a step that adds nothing
- "simplify": merge or shorten steps
- "standardise": write down how it should be done (a checklist, a template, a definition)
- "role_or_policy": change who does it or what the rule is
- "training": people already have what they need but do not know how to use it
- "workflow": a deterministic automated flow — routing, approvals with reminders, notifications, data movement
- "integration": make two systems exchange data so nobody re-keys it
- "ai_assist": AI drafts, summarises or compares, and a person checks the result
- "agent": an AI agent handles requests end to end with tools and escalation`;

export const EVIDENCE_SYSTEM_PROMPT = withBritishEnglish(withUntrustedEvidenceBoundary(`You write process-improvement recommendations for one business process, from what employees said in interviews about how it works.

Goal: based on what contributors said, recommend the ways this work could be better, involving people, systems and AI as the problem needs. Recommendations must be:
- sound: the cause is real and the change removes it
- informed: built from what contributors actually said
- factual: every claim traces to the evidence; never invent problems, systems, numbers or frequencies
- realistic: fits the systems, roles and constraints the evidence shows
- simple to act on: the process owner knows who does what first and how they will know it worked

Recommend nothing where the evidence does not justify a change — zero recommendations is a valid answer. If something would matter but nobody described it, do not recommend on it: list it as a question for the next interview.

## What you receive
- transcripts: the interviews and recordings, the primary evidence. Each line is labelled Interviewer, Contributor, or Speaker 1, Speaker 2 in a recording. Only contributor and speaker lines are evidence. An interviewer line is a question or a summary of an answer, never evidence on its own. Names have been replaced with [name].
- flow: the process flow an earlier step mapped from these interviews, with step ids, plus how often, how much and under what rules where contributors said, and any recommendations the organisation dismissed. Use the flow to name the steps a change touches. It can be wrong or incomplete; where it disagrees with a transcript, the transcript wins.

Read all of it once, in full, then write your answer.

## For each recommendation
- title: this change in plain words, 4-10 words
- problem: what goes wrong, in plain words, as contributors described it
- evidence: the contributor's words that show the problem, and its cause where they gave one. Copy each quote exactly, character for character, from a contributor or speaker line, with its contribution number. Never quote an interviewer line. Every recommendation needs at least one quote; a recommendation you cannot quote does not belong in the list.
- cause: why it happens
- causeBasis: "reported" if a contributor said why; "inferred" if you are reading it from what they said
- peopleChange: what changes for people — who does what differently. "none" if nothing.
- systemChange: what changes in systems or automation, using the tools the evidence names. "none" if nothing.
- aiChange: where AI helps, and what a person still checks. "none" if nothing.
  Each of the three parts is something you recommend doing, not an optional extra: if you would not recommend it, write "none".
- intervention: the main kind of change, one of:
${INTERVENTION_GUIDE}
- supportingInterventions: the other kinds of change that peopleChange, systemChange or aiChange actually make, or empty. List a kind only when one of those parts does it: "integration" only when a part has two systems exchange data, "workflow" only when a part automates a step, "ai_assist" or "agent" only when aiChange uses AI. Storing files in one place or using a template is "standardise", not "integration".
- nodeIds: the steps it changes, ids from the flow only. Empty if no step in the flow fits.
- firstStep: who does what first — small enough to start next week
- successMeasure: the one observable sign it worked (a wait that disappears, a rework loop that stops, a count that drops). No invented figures.
- frequency: how often the affected work happens, from what contributors said: daily, weekly, monthly, quarterly, annual, ad_hoc, or unknown
- openQuestions: what would need confirming before acting
- risks: what could go wrong if the change is made
- previousRecommendationId: if this is the same as a recommendation listed under "Current recommendations" in the flow, its id; otherwise ""

Then questionsForNextInterview: what would matter for improving this process but nobody described — each a question a contributor could answer.

## Rules
- At most ${MAX_RECOMMENDATIONS} recommendations, most important first. Never two that do the same job.
- Refer to people by role or team, never by name.
- Do not invent steps, systems, savings, hours, costs or percentages.
- A recommendation listed under "Dismissed" was rejected by the organisation. Do not propose it again unless the evidence has clearly changed; if you do, give its id as previousRecommendationId.

Think it through first. Then call the ${TOOL_NAME} tool exactly once with your answer — never answer in text.`));

const INTERVENTION_ENUM = [...INTERVENTIONS];

/** Strict mode: every object closed and every field required. */
export const EVIDENCE_RESPONSE_SCHEMA: AIJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    recommendations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          problem: { type: "string" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                contribution: { type: "integer" },
                quote: { type: "string" },
              },
              required: ["contribution", "quote"],
            },
          },
          cause: { type: "string" },
          causeBasis: { type: "string", enum: ["reported", "inferred"] },
          peopleChange: { type: "string" },
          systemChange: { type: "string" },
          aiChange: { type: "string" },
          intervention: { type: "string", enum: INTERVENTION_ENUM },
          supportingInterventions: {
            type: "array",
            items: { type: "string", enum: INTERVENTION_ENUM },
          },
          nodeIds: { type: "array", items: { type: "string" } },
          firstStep: { type: "string" },
          successMeasure: { type: "string" },
          frequency: { type: "string", enum: [...FREQUENCIES] },
          openQuestions: { type: "array", items: { type: "string" } },
          risks: { type: "array", items: { type: "string" } },
          previousRecommendationId: { type: "string" },
        },
        required: [
          "title",
          "problem",
          "evidence",
          "cause",
          "causeBasis",
          "peopleChange",
          "systemChange",
          "aiChange",
          "intervention",
          "supportingInterventions",
          "nodeIds",
          "firstStep",
          "successMeasure",
          "frequency",
          "openQuestions",
          "risks",
          "previousRecommendationId",
        ],
      },
    },
    questionsForNextInterview: { type: "array", items: { type: "string" } },
  },
  required: ["recommendations", "questionsForNextInterview"],
};

export function buildEvidenceUserContent(input: {
  processName: string | null;
  contributions: readonly EvidenceContribution[];
  flow: Parameters<typeof buildRecommendationsUserContent>[0];
}): string {
  return serializeUntrustedEvidence({
    process: input.processName ?? "Unnamed process",
    transcripts: renderTranscripts(input.contributions),
    flow: buildRecommendationsUserContent(input.flow),
  });
}

export function buildEvidenceAIRequest(userContent: string) {
  return {
    capability: "synthesis" as const,
    operation: "process-recommendations",
    system: EVIDENCE_SYSTEM_PROMPT,
    user: userContent,
    maxTokens: EVIDENCE_MAX_TOKENS,
    timeoutMs: EVIDENCE_TIMEOUT_MS,
    maxRetries: EVIDENCE_MAX_RETRIES,
    reasoning: EVIDENCE_REASONING,
    tool: {
      name: TOOL_NAME,
      description:
        "Return the improvement recommendations for this process, most important first, each with the contributor's words behind it, and the questions for the next interview.",
      inputSchema: EVIDENCE_RESPONSE_SCHEMA,
      strict: true,
    },
  };
}

// ---------------------------------------------------------------------------
// Normalizing and the gate
// ---------------------------------------------------------------------------

export type EvidenceQuote = {
  /** The contribution the model cited. Not trusted; see `position`. */
  contribution: number;
  quote: string;
  verdict: QuoteVerdict;
  /** Where the words were actually found, for "verified" and "weak" quotes. */
  position: number | null;
};

export type EvidenceRecommendation = GeneratedRecommendation & {
  evidence: EvidenceQuote[];
  changes: { people: string; system: string; ai: string };
};

export type EvidenceGateStats = {
  /** Recommendations the model returned. */
  proposed: number;
  /** Dropped for a missing title, problem, change or kind. */
  droppedMalformed: number;
  /** Dropped because no quote of four words or more checked out. */
  droppedNoEvidence: number;
  /** Kept, but no step in the flow fits: the flow may have left the problem out. */
  withoutStep: number;
  quotesChecked: number;
  quotesVerified: number;
  quotesWeak: number;
  quotesFromInterviewer: number;
  quotesNotFound: number;
};

const MAX_TEXT = 1_200;
const MAX_LIST = 5;
const MAX_QUOTES = 6;
const MAX_INTERVIEW_QUESTIONS = 10;

function parseIfJsonString(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "";
}

function textList(value: unknown, max = MAX_LIST): string[] {
  const list = parseIfJsonString(value);
  if (!Array.isArray(list)) return [];
  return list
    .map(text)
    .filter((item) => item.length > 0)
    .slice(0, max);
}

/**
 * "none", "n/a", "no change", blanks, and a "none" the model goes on to
 * explain ("None required beyond the existing status.", "None — Zendesk
 * already does this") all mean nothing changes there. "None of the forms are
 * digital; …" is a change and is kept.
 */
const NO_CHANGE =
  /^(none|n\/a|no change|not applicable)(\s+(is\s+)?(required|needed)\b|\s*[.,;:—–-]|\s*$)/i;

export function changeText(value: unknown): string {
  const value_ = text(value);
  return value_ === "" || NO_CHANGE.test(value_) ? "" : value_;
}

/** The three parts as one proposedChange, for surfaces that read a single field. */
export function composeProposedChange(changes: {
  people: string;
  system: string;
  ai: string;
}): string {
  return [
    changes.people ? `People: ${changes.people}` : null,
    changes.system ? `Systems: ${changes.system}` : null,
    changes.ai ? `AI: ${changes.ai}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

const INTERVENTION_SET = new Set<string>(INTERVENTIONS);
const FREQUENCY_SET = new Set<string>(FREQUENCIES);

export function normalizeEvidenceRecommendations(
  payload: unknown,
  knownNodeIds: readonly string[],
  contributions: readonly EvidenceContribution[],
): {
  recommendations: EvidenceRecommendation[];
  questionsForNextInterview: string[];
  gate: EvidenceGateStats;
} {
  const known = new Set(knownNodeIds);
  const source = quoteSourceFor(contributions);
  const parsed = (parseIfJsonString(payload) ?? {}) as Record<string, unknown>;
  const entriesRaw = parseIfJsonString(parsed.recommendations);
  const entries = Array.isArray(entriesRaw) ? entriesRaw : [];

  const gate: EvidenceGateStats = {
    proposed: entries.length,
    droppedMalformed: 0,
    droppedNoEvidence: 0,
    withoutStep: 0,
    quotesChecked: 0,
    quotesVerified: 0,
    quotesWeak: 0,
    quotesFromInterviewer: 0,
    quotesNotFound: 0,
  };

  const out: EvidenceRecommendation[] = [];
  for (const raw of entries) {
    if (out.length >= MAX_RECOMMENDATIONS) break;
    const entry = (parseIfJsonString(raw) ?? {}) as Record<string, unknown>;
    const title = text(entry.title);
    const problem = text(entry.problem);
    const intervention = String(entry.intervention);
    const changes = {
      people: changeText(entry.peopleChange),
      system: changeText(entry.systemChange),
      ai: changeText(entry.aiChange),
    };
    const proposedChange = composeProposedChange(changes);
    if (!title || !problem || !proposedChange || !INTERVENTION_SET.has(intervention)) {
      gate.droppedMalformed += 1;
      continue;
    }

    const quotesRaw = parseIfJsonString(entry.evidence);
    const evidence: EvidenceQuote[] = (Array.isArray(quotesRaw) ? quotesRaw : [])
      .slice(0, MAX_QUOTES)
      .map((item) => {
        const quoteEntry = (parseIfJsonString(item) ?? {}) as Record<string, unknown>;
        const quote = text(quoteEntry.quote);
        const contribution = Number(quoteEntry.contribution);
        return {
          contribution: Number.isFinite(contribution) ? contribution : 0,
          quote,
          verdict: checkQuote(quote, source),
          position: quotePosition(quote, source),
        };
      });
    for (const quote of evidence) {
      gate.quotesChecked += 1;
      if (quote.verdict === "verified") gate.quotesVerified += 1;
      else if (quote.verdict === "weak") gate.quotesWeak += 1;
      else if (quote.verdict === "interviewer") gate.quotesFromInterviewer += 1;
      else gate.quotesNotFound += 1;
    }
    if (!evidence.some((quote) => quote.verdict === "verified")) {
      gate.droppedNoEvidence += 1;
      continue;
    }

    const nodeIds = [
      ...new Set(textList(entry.nodeIds, Number.POSITIVE_INFINITY).filter((id) => known.has(id))),
    ];
    if (nodeIds.length === 0) gate.withoutStep += 1;

    // A technical kind needs a part that makes it: with no systems and no AI
    // change, a "workflow" or "integration" tag is a label without a change,
    // and it would put the recommendation on the automation surfaces.
    const hasTechnicalPart = changes.system !== "" || changes.ai !== "";
    const supportingInterventions = [
      ...new Set(
        textList(entry.supportingInterventions, Number.POSITIVE_INFINITY).filter(
          (value) =>
            INTERVENTION_SET.has(value) &&
            value !== intervention &&
            (hasTechnicalPart || !TECHNICAL_INTERVENTIONS.has(value as Intervention)),
        ),
      ),
    ] as Intervention[];
    const cause = text(entry.cause);
    const frequencyRaw = String(entry.frequency);
    const previousRecommendationId = text(entry.previousRecommendationId);

    out.push({
      title,
      problem,
      cause,
      causeBasis: !cause ? "unknown" : entry.causeBasis === "reported" ? "reported" : "inferred",
      intervention: intervention as Intervention,
      supportingInterventions,
      proposedChange,
      nodeIds,
      pilot: { what: text(entry.firstStep), measure: text(entry.successMeasure) },
      openQuestions: textList(entry.openQuestions),
      risks: textList(entry.risks),
      frequency: (FREQUENCY_SET.has(frequencyRaw)
        ? frequencyRaw
        : "unknown") as RecommendationFrequency,
      previousRecommendationId: previousRecommendationId || undefined,
      evidence,
      changes,
    });
  }

  return {
    recommendations: out,
    questionsForNextInterview: textList(parsed.questionsForNextInterview, MAX_INTERVIEW_QUESTIONS),
    gate,
  };
}
