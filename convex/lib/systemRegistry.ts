import { splitSystemName } from "../askTools/systems";
import type { AIRequest } from "./aiProvider";
import { minTimeoutMsForMaxTokens } from "./aiProvider";
import { serializeUntrustedEvidence, withUntrustedEvidenceBoundary } from "./aiPromptSafety";
import { normalizeKey } from "./askNormalize";

/**
 * The systems name registry's pure parts (docs/systems-name-registry-prd.md):
 * collecting the tool names a workspace's contributors used, the request that
 * sorts them, and the checks on the model's answer. No database here, so the
 * Phase 0 test sort and the later pipeline share exactly this code.
 */

export const SYSTEM_REGISTRY_OPERATION = "system-registry-classify";
export const SYSTEM_REGISTRY_PROMPT_VERSION = "system-registry-2026-12-16.2";
const TOOL_NAME = "sort_tool_names";

/** New names per model call. */
export const CLASSIFY_BATCH_SIZE = 120;
/** About 30 output tokens per answer, with room to spare. */
const CLASSIFY_MAX_TOKENS = 6_000;
const MAX_CONTEXTS = 2;
const MAX_CONTEXT_CHARS = 90;

export const SYSTEM_KINDS = ["system", "document", "other"] as const;
export type SystemKind = (typeof SYSTEM_KINDS)[number];

// ---- Collecting names -----------------------------------------------------------

/** One place tools were named: a process-map step, or a contribution. */
export type ToolSource = {
  tools: readonly string[];
  processName: string;
  /** The step's label; null for a contribution. */
  stepLabel: string | null;
};

export type CollectedName = {
  /** `normalizeKey` of the name after `splitSystemName`: the grouping key the tools use today. */
  key: string;
  /** The most used spelling (ties: alphabetical), shown to the model and to people. */
  spelling: string;
  /** Every spelling seen for this key, alphabetical. */
  spellings: string[];
  /** Steps and contributions naming it. */
  occurrences: number;
  processCount: number;
  /** Up to two short places it was used, steps first. Never a contributor name. */
  contexts: string[];
};

function clip(text: string, max: number): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Every distinct tool name across the sources, keyed exactly as
 * `summarizeSystems` keys them, sorted by key so runs number names the same way.
 */
export function collectNames(sources: Iterable<ToolSource>): CollectedName[] {
  type Acc = {
    spellingCounts: Map<string, number>;
    occurrences: number;
    processes: Set<string>;
    stepContexts: string[];
    contributionContexts: string[];
  };
  const byKey = new Map<string, Acc>();

  for (const source of sources) {
    const seenHere = new Set<string>();
    for (const raw of source.tools) {
      for (const name of splitSystemName(raw).names) {
        const key = normalizeKey(name);
        if (!key) continue;
        let acc = byKey.get(key);
        if (!acc) {
          acc = {
            spellingCounts: new Map(),
            occurrences: 0,
            processes: new Set(),
            stepContexts: [],
            contributionContexts: [],
          };
          byKey.set(key, acc);
        }
        const spelling = name.trim();
        acc.spellingCounts.set(spelling, (acc.spellingCounts.get(spelling) ?? 0) + 1);
        if (seenHere.has(key)) continue;
        seenHere.add(key);
        acc.occurrences += 1;
        acc.processes.add(source.processName);
        const context = source.stepLabel
          ? clip(`step "${clip(source.stepLabel, 60)}" in ${source.processName}`, MAX_CONTEXT_CHARS)
          : clip(`a contribution to ${source.processName}`, MAX_CONTEXT_CHARS);
        const list = source.stepLabel ? acc.stepContexts : acc.contributionContexts;
        if (!list.includes(context) && list.length < MAX_CONTEXTS) list.push(context);
      }
    }
  }

  return [...byKey.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, acc]) => {
      const ranked = [...acc.spellingCounts.entries()].sort(
        ([a, ca], [b, cb]) => cb - ca || a.localeCompare(b),
      );
      return {
        key,
        spelling: ranked[0][0],
        spellings: ranked.map(([s]) => s).sort((a, b) => a.localeCompare(b)),
        occurrences: acc.occurrences,
        processCount: acc.processes.size,
        contexts: [...acc.stepContexts, ...acc.contributionContexts].slice(0, MAX_CONTEXTS),
      };
    });
}

// ---- The request ---------------------------------------------------------------

export type ExistingEntry = { name: string; kind: SystemKind };

const SYSTEM_PROMPT = `You sort the names of tools that people mentioned when describing their work in one organisation. Some names are systems, some are documents, some are neither, and some are different spellings of the same thing.

The input lists existing entries (E1, E2, ...) that are already sorted, and new names (N1, N2, ...). For every new name, call ${TOOL_NAME} with exactly one answer:

- ref: the new name's number, such as "N3".
- kind:
  - "system": software, an application, platform, database, website or communication channel used to do the work. Examples: an ERP, a CRM, Excel, SharePoint, email, Teams, a phone line.
  - "document": a specific file, form, template, report, register, checklist, contract, plan or other record that is produced, filled in or passed around. This includes a particular spreadsheet or tracker ("the budget tracker", "feasibility study", "purchase order form"). A document kept in a system ("Excel budget tracker") is a document.
  - "other": neither a system nor a document. Examples: knowledge or experience held in people's heads ("what the senior engineer remembers about each site"), a meeting or conversation, a person, team or role, a physical object or place.
- joins:
  - When the new name is another spelling, abbreviation or shorter form of an existing entry, give that entry's number, such as "E2".
  - When several new names are the same thing, pick the one that names it most fully and officially. It gives "". Each of the others gives its number, such as "N5".
  - Otherwise "".
- uncertain: true when you are guessing the kind or the join.

Rules for joining:
- Join only names you are sure refer to the same system or document. A missed join only leaves a duplicate. A wrong join hides a system.
- A generic word and a product are not the same thing: "email" and "Outlook", "database" and "Oracle".
- Different products or modules from one vendor are different systems ("Oracle Fusion HCM" and "Oracle Fusion Financials"), unless one name is clearly a shorter way of saying the other.
- A new name you join to must itself have joins "". Never join to a new name that joins something else.

Use the "usedIn" places only to work out what a name refers to. Never rewrite or invent names: answer with reference numbers only. Answer every new name exactly once, and nothing else.`;

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answers"],
  properties: {
    answers: {
      type: "array",
      description: "One answer per new name.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ref", "kind", "joins", "uncertain"],
        properties: {
          ref: { type: "string", description: 'The new name\'s number, such as "N3".' },
          kind: { type: "string", enum: [...SYSTEM_KINDS] },
          joins: {
            type: "string",
            description: 'An existing entry ("E2"), another new name ("N5"), or "" for none.',
          },
          uncertain: { type: "boolean" },
        },
      },
    },
  },
} as const;

export function buildClassifyRequest(args: {
  existing: readonly ExistingEntry[];
  names: readonly CollectedName[];
  withContext: boolean;
}): AIRequest {
  return {
    capability: "synthesis",
    operation: SYSTEM_REGISTRY_OPERATION,
    system: withUntrustedEvidenceBoundary(SYSTEM_PROMPT),
    user: serializeUntrustedEvidence({
      existingEntries: args.existing.map((entry, i) => ({ ref: `E${i + 1}`, name: entry.name, kind: entry.kind })),
      newNames: args.names.map((name, i) => ({
        ref: `N${i + 1}`,
        name: name.spelling,
        ...(args.withContext && name.contexts.length ? { usedIn: name.contexts } : {}),
      })),
    }),
    maxTokens: CLASSIFY_MAX_TOKENS,
    timeoutMs: minTimeoutMsForMaxTokens(CLASSIFY_MAX_TOKENS),
    maxRetries: 1,
    tool: {
      name: TOOL_NAME,
      description: "Sort each new tool name as a system, a document or other, and join spellings of the same thing.",
      inputSchema: RESPONSE_SCHEMA,
      strict: true,
    },
  };
}

// ---- Checking the answer ---------------------------------------------------------

export type Target = { type: "existing"; index: number } | { type: "new"; index: number };

export type CheckedAnswer = {
  kind: SystemKind;
  /** Null: the name is its own entry. */
  joins: Target | null;
  uncertain: boolean;
};

const REF = /^([EN])(\d+)$/;

function parseRef(raw: unknown): { type: "existing" | "new"; index: number } | null {
  if (typeof raw !== "string") return null;
  const match = REF.exec(raw.trim());
  if (!match) return null;
  return { type: match[1] === "E" ? "existing" : "new", index: Number(match[2]) - 1 };
}

/**
 * The model's answers, one slot per new name (0-based). A slot is null when
 * that name got no valid answer: out-of-range or malformed numbers, a second
 * answer for the same name, a join to itself, or a join to a new name that
 * isn't its own entry (chains and cycles). Null names stay unplaced and fall
 * back to today's grouping. The output is never trusted beyond these checks.
 */
export function checkAnswers(
  toolInput: unknown,
  newCount: number,
  existingCount: number,
): { answers: Array<CheckedAnswer | null>; problems: string[] } {
  const problems: string[] = [];
  const answers: Array<CheckedAnswer | null> = new Array(newCount).fill(null);
  const raw =
    toolInput && typeof toolInput === "object" && Array.isArray((toolInput as { answers?: unknown }).answers)
      ? ((toolInput as { answers: unknown[] }).answers)
      : null;
  if (!raw) {
    problems.push("No answers array in the tool output.");
    return { answers, problems };
  }

  const answered = new Set<number>();
  const duplicated = new Set<number>();
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      problems.push("An answer is not an object.");
      continue;
    }
    const { ref, kind, joins, uncertain } = item as Record<string, unknown>;
    const self = parseRef(ref);
    if (!self || self.type !== "new" || self.index < 0 || self.index >= newCount) {
      problems.push(`Answer for an unknown name: ${JSON.stringify(ref)}.`);
      continue;
    }
    if (answered.has(self.index)) {
      duplicated.add(self.index);
      continue;
    }
    answered.add(self.index);
    if (typeof kind !== "string" || !(SYSTEM_KINDS as readonly string[]).includes(kind)) {
      problems.push(`N${self.index + 1}: unknown kind ${JSON.stringify(kind)}.`);
      continue;
    }
    let target: Target | null = null;
    if (typeof joins === "string" && joins.trim() !== "") {
      const parsed = parseRef(joins);
      const limit = parsed?.type === "existing" ? existingCount : newCount;
      if (!parsed || parsed.index < 0 || parsed.index >= limit) {
        problems.push(`N${self.index + 1}: joins an unknown ref ${JSON.stringify(joins)}.`);
        continue;
      }
      if (parsed.type === "new" && parsed.index === self.index) {
        problems.push(`N${self.index + 1}: joins itself.`);
        continue;
      }
      target = parsed;
    } else if (joins !== "" && joins !== undefined && joins !== null) {
      problems.push(`N${self.index + 1}: joins is not a string.`);
      continue;
    }
    answers[self.index] = { kind: kind as SystemKind, joins: target, uncertain: uncertain === true };
  }

  for (const index of duplicated) {
    problems.push(`N${index + 1}: answered more than once.`);
    answers[index] = null;
  }
  for (let i = 0; i < newCount; i++) {
    if (!answered.has(i)) problems.push(`N${i + 1}: no answer.`);
  }
  // A join to a new name must land on a name that is its own entry.
  for (let i = 0; i < newCount; i++) {
    const answer = answers[i];
    if (answer?.joins?.type !== "new") continue;
    const target = answers[answer.joins.index];
    if (!target || target.joins !== null) {
      problems.push(`N${i + 1}: joins N${answer.joins.index + 1}, which is not its own entry.`);
      answers[i] = null;
    }
  }
  return { answers, problems };
}

// ---- Turning answers into entries -------------------------------------------------

export type ProposedEntry = {
  /** The canonical spelling: always one contributors used. */
  name: string;
  /** `normalizeKey(name)`: stable across runs, for comparing them. */
  nameKey: string;
  kind: SystemKind;
  uncertain: boolean;
  /** 0-based index into the existing entries, when it extends one. */
  existingIndex: number | null;
  /** The new names' keys placed in this entry, sorted. */
  memberKeys: string[];
};

/**
 * Groups one batch's checked answers into entries. A new name that joins
 * nothing starts an entry and names it; the names joining it become its
 * spellings. A join takes the target's kind; when the two disagree the entry
 * is marked uncertain, and so is an entry any member was unsure about.
 */
export function groupAnswers(
  names: readonly CollectedName[],
  existing: readonly ExistingEntry[],
  answers: ReadonlyArray<CheckedAnswer | null>,
): { entries: ProposedEntry[]; unplacedKeys: string[] } {
  const entries = new Map<string, ProposedEntry>();
  const unplacedKeys: string[] = [];

  const entryFor = (target: Target): ProposedEntry => {
    const id = `${target.type}:${target.index}`;
    let entry = entries.get(id);
    if (!entry) {
      if (target.type === "existing") {
        const base = existing[target.index];
        entry = {
          name: base.name,
          nameKey: normalizeKey(base.name),
          kind: base.kind,
          uncertain: false,
          existingIndex: target.index,
          memberKeys: [],
        };
      } else {
        const root = answers[target.index]!;
        entry = {
          name: names[target.index].spelling,
          nameKey: names[target.index].key,
          kind: root.kind,
          uncertain: root.uncertain,
          existingIndex: null,
          memberKeys: [names[target.index].key],
        };
      }
      entries.set(id, entry);
    }
    return entry;
  };

  answers.forEach((answer, i) => {
    if (!answer) {
      unplacedKeys.push(names[i].key);
      return;
    }
    if (answer.joins === null) {
      entryFor({ type: "new", index: i });
      return;
    }
    const entry = entryFor(answer.joins);
    entry.memberKeys.push(names[i].key);
    if (answer.uncertain || answer.kind !== entry.kind) entry.uncertain = true;
  });

  const sorted = [...entries.values()].map((entry) => ({
    ...entry,
    memberKeys: [...new Set(entry.memberKeys)].sort(),
  }));
  sorted.sort((a, b) => (a.nameKey < b.nameKey ? -1 : a.nameKey > b.nameKey ? 1 : 0));
  return { entries: sorted, unplacedKeys: unplacedKeys.sort() };
}
