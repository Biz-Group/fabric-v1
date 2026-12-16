import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { readProcessFlow } from "../processFlows";
import { describedNodes, type FlowNode, type ProcessFlow } from "../lib/insightsDerivations";
import {
  contributorKeysFor,
  nameKeyResolver,
  resolveSourceRefs,
} from "../lib/contributorIdentity";

/**
 * Stored pipeline outputs for a set of processes, the only input to the
 * aggregation tools (FR-1.14): no model calls, nothing derived on the fly but
 * the deterministic passes in this folder.
 *
 * Conversation rows carry their transcripts, so they are the heavy read here.
 * The caps keep a call well inside Convex's per-query limits; the result says
 * when one was hit. FR-1.14's `askSignals` index replaces these reads if the
 * eval snapshot shows them above a quarter of the limits.
 */

/** Processes whose flows are read per call. */
export const MAX_FLOW_PROCESSES = 300;
/** Completed contributions read per call. */
export const MAX_EVIDENCE_CONVERSATIONS = 400;
/** Below this many processes, contributions are read per process. */
const PER_PROCESS_READ_THRESHOLD = 20;

export type ConversationEvidence = NonNullable<
  Doc<"conversations">["processSummaryEvidenceV2"]
>;

export type ScopeEvidence = {
  processById: Map<Id<"processes">, Doc<"processes">>;
  flows: Array<{
    process: Doc<"processes">;
    flow: ProcessFlow;
    nodes: FlowNode[];
    /**
     * The people behind each contribution, in the flow's `Conv. N` order
     * (done contributions, oldest first). Null when that order cannot be
     * trusted (the flow is stale, or not every contribution it was built from
     * was read) or the flow's steps cite no contribution at all.
     */
    keysInOrder?: string[][] | null;
  }>;
  contributions: Array<{ conversation: Doc<"conversations">; evidence: ConversationEvidence }>;
  /**
   * The people each read contribution stands for (`contributorKeysFor` over
   * every contribution read), to count a finding's sources as people.
   * Absent where a caller builds the evidence by hand.
   */
  contributorKeysById?: Map<Id<"conversations">, string[]>;
  /** A name in model text as a key in the same space (`nameKeyResolver`). */
  nameKey?: (name: string) => string | null;
  capped: boolean;
};

export async function loadScopeEvidence(
  ctx: QueryCtx,
  orgId: string,
  processes: Doc<"processes">[],
): Promise<ScopeEvidence> {
  const processById = new Map(processes.map((p) => [p._id, p]));
  let capped = processes.length > MAX_FLOW_PROCESSES;

  const flows: ScopeEvidence["flows"] = [];
  for (const process of processes.slice(0, MAX_FLOW_PROCESSES)) {
    const flow = await readProcessFlow(ctx, orgId, process._id);
    if (!flow || flow.status !== "ready" || flow.nodes.length === 0) continue;
    // Detail-derived signals only come from described steps (see
    // `describedNodes`): a placeholder must never read as an assessment.
    flows.push({ process, flow: flow as ProcessFlow, nodes: describedNodes(flow.nodes as FlowNode[]) });
  }

  let rows: Doc<"conversations">[] = [];
  // Processes whose done contributions were all read, so a flow's `Conv. N`
  // positions can be matched to them.
  const complete = new Set<Id<"processes">>();
  if (processes.length <= PER_PROCESS_READ_THRESHOLD) {
    const readCount = new Map<Id<"processes">, number>();
    for (const process of processes) {
      const read = await ctx.db
        .query("conversations")
        .withIndex("by_clerkOrgId_and_processId_and_status", (q) =>
          q.eq("clerkOrgId", orgId).eq("processId", process._id).eq("status", "done"),
        )
        .order("desc")
        .take(MAX_EVIDENCE_CONVERSATIONS);
      rows.push(...read);
      if (read.length < MAX_EVIDENCE_CONVERSATIONS) readCount.set(process._id, read.length);
    }
    if (rows.length > MAX_EVIDENCE_CONVERSATIONS) {
      rows = rows.sort((a, b) => b._creationTime - a._creationTime).slice(0, MAX_EVIDENCE_CONVERSATIONS);
      capped = true;
    }
    const kept = countBy(rows, (row) => row.processId);
    for (const [processId, count] of readCount) {
      if ((kept.get(processId) ?? 0) === count) complete.add(processId);
    }
  } else {
    const scanned = await ctx.db
      .query("conversations")
      .withIndex("by_clerkOrgId_and_status", (q) => q.eq("clerkOrgId", orgId).eq("status", "done"))
      .order("desc")
      .take(MAX_EVIDENCE_CONVERSATIONS);
    if (scanned.length === MAX_EVIDENCE_CONVERSATIONS) capped = true;
    rows = scanned.filter((row) => processById.has(row.processId));
    if (!capped) for (const process of processes) complete.add(process._id);
  }

  const contributions = rows.flatMap((conversation) =>
    conversation.processSummaryEvidenceV2
      ? [{ conversation, evidence: conversation.processSummaryEvidenceV2 }]
      : [],
  );
  const keys = contributorKeysFor(rows);
  const contributorKeysById = new Map(rows.map((row, i) => [row._id, keys[i]]));

  // The same trust test as the evidence backfill's `trustedKeysInOrder`: a
  // contribution added, moved or deleted since generation shifts positions.
  for (const entry of flows) {
    const processRows = rows
      .filter((row) => row.processId === entry.process._id)
      .sort((a, b) => a._creationTime - b._creationTime);
    const trusted =
      complete.has(entry.process._id) &&
      !entry.flow.stale &&
      processRows.length > 0 &&
      processRows.length === entry.flow.conversationCount;
    const keysInOrder = trusted
      ? processRows.map((row) => contributorKeysById.get(row._id) ?? [])
      : null;
    // A flow whose steps cite no contribution at all (legacy flows, or a
    // detail pass that wrote no sources) names people only; reading it by
    // reference would count nobody. The same rule as
    // `uncitedContributionPositions`.
    const cites =
      keysInOrder !== null &&
      entry.nodes.some(
        (node) => resolveSourceRefs(node.sources, keysInOrder).conversations.size > 0,
      );
    entry.keysInOrder = cites ? keysInOrder : null;
  }

  return {
    processById,
    flows,
    contributions,
    contributorKeysById,
    nameKey: nameKeyResolver(rows),
    capped,
  };
}

function countBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, number> {
  const counts = new Map<K, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

const nameOnly = nameKeyResolver([]);

/**
 * Who a flow node's evidence came from, as contributor keys. Node sources read
 * "Name, Conv. N". Where the flow's numbering can be trusted (`keysInOrder`),
 * only the reference counts, as it does for step confidence
 * (`resolveSourceRefs`). Otherwise the name before the first comma is folded
 * into the same key space.
 */
export function nodeContributors(
  node: FlowNode,
  keysInOrder: ReadonlyArray<readonly string[]> | null | undefined,
  nameKey: ScopeEvidence["nameKey"],
): string[] {
  if (keysInOrder) return [...resolveSourceRefs(node.sources, keysInOrder).contributors];
  const resolve = nameKey ?? nameOnly;
  return node.sources.flatMap((source) => {
    const key = resolve(source.split(",")[0] ?? "");
    return key ? [key] : [];
  });
}

/**
 * The people a contribution stands for, in the same key space as
 * `nodeContributors`, so a person counts once whether the signal came from a
 * flow node or from their contribution's evidence.
 */
export function conversationContributors(
  conversation: Doc<"conversations">,
  evidence: Pick<ScopeEvidence, "contributorKeysById" | "nameKey">,
): string[] {
  const keys = evidence.contributorKeysById?.get(conversation._id);
  if (keys) return keys;
  const key = (evidence.nameKey ?? nameOnly)(conversation.contributorName);
  return key ? [key] : [];
}
