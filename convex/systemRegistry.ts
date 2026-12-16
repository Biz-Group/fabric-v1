import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalAction, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { readProcessFlow } from "./processFlows";
import { describedNodes, type FlowNode } from "./lib/insightsDerivations";
import { loadHierarchy, scopedProcesses } from "./askTools/scope";
import { assertCompletionNotTruncated, isAIConfigured } from "./lib/aiProvider";
import { meteredCompletion } from "./lib/aiUsageMeter";
import {
  CLASSIFY_BATCH_SIZE,
  SYSTEM_REGISTRY_OPERATION,
  SYSTEM_REGISTRY_PROMPT_VERSION,
  buildClassifyRequest,
  checkAnswers,
  collectNames,
  groupAnswers,
  type ExistingEntry,
  type ProposedEntry,
  type ToolSource,
} from "./lib/systemRegistry";

// ---------------------------------------------------------------------------
// Systems name registry, Phase 0: the test sort
// (docs/systems-name-registry-prd.md §6).
//
// `dryRun` reads a workspace's tool names, optionally asks the model to sort
// them, and returns the proposal as JSON. It writes nothing but the usage
// ledger row. Run it from the CLI, e.g.
//   npx convex run systemRegistry:dryRun '{"workspace":"<slug>","collectOnly":true}'
// ---------------------------------------------------------------------------

const FLOW_PROCESSES_PER_READ = 10;
const CONTRIBUTIONS_PER_PAGE = 20;

const scopeKind = v.union(v.literal("function"), v.literal("department"), v.literal("process"));

type ScopeResult = {
  clerkOrgId: string;
  tenantName: string;
  scopeLabel: string;
  processes: Array<{ id: Id<"processes">; name: string }>;
  hierarchyTruncated: boolean;
};

/**
 * The workspace (slug or Clerk org id) and the processes in scope. A scope id
 * may also be the exact name of a function, department or process, so the CLI
 * needs no id lookup; an ambiguous name fails and lists the candidates.
 */
export const resolveScope = internalQuery({
  args: {
    workspace: v.string(),
    scope: v.optional(v.object({ kind: scopeKind, id: v.string() })),
  },
  handler: async (ctx, args): Promise<ScopeResult> => {
    const tenant =
      (await ctx.db
        .query("tenants")
        .withIndex("by_slug", (q) => q.eq("slug", args.workspace))
        .unique()) ??
      (await ctx.db
        .query("tenants")
        .withIndex("by_clerkOrgId", (q) => q.eq("clerkOrgId", args.workspace))
        .unique());
    if (!tenant) throw new Error(`No workspace with slug or org id "${args.workspace}".`);
    const orgId = tenant.clerkOrgId;
    const hierarchy = await loadHierarchy(ctx, orgId);

    let processes: Doc<"processes">[];
    let scopeLabel = `${tenant.name} (whole workspace)`;
    if (!args.scope) {
      processes = hierarchy.processes;
    } else {
      const { kind } = args.scope;
      let id = args.scope.id.trim();
      const pool: Array<{ _id: string; name: string }> =
        kind === "function" ? hierarchy.functions : kind === "department" ? hierarchy.departments : hierarchy.processes;
      if (!pool.some((row) => row._id === id)) {
        const named = pool.filter((row) => row.name.trim().toLowerCase() === id.toLowerCase());
        if (named.length !== 1) {
          throw new Error(
            named.length === 0
              ? `No ${kind} with id or name "${id}" in ${tenant.name}.`
              : `Several ${kind}s are named "${id}": ${named.map((row) => row._id).join(", ")}. Pass an id.`,
          );
        }
        id = named[0]._id;
      }
      const scope = await scopedProcesses(ctx, orgId, hierarchy, kind, id);
      if (!scope) throw new Error(`No ${kind} "${id}" in ${tenant.name}.`);
      processes = scope.processes;
      scopeLabel = `${tenant.name} / ${kind} ${pool.find((row) => row._id === id)?.name ?? id}`;
    }
    return {
      clerkOrgId: orgId,
      tenantName: tenant.name,
      scopeLabel,
      processes: processes.map((p) => ({ id: p._id, name: p.name })),
      hierarchyTruncated: hierarchy.truncated,
    };
  },
});

/** Tools on the described steps of these processes' ready flows. */
export const flowTools = internalQuery({
  args: { clerkOrgId: v.string(), processIds: v.array(v.id("processes")) },
  handler: async (ctx, args): Promise<ToolSource[]> => {
    const sources: ToolSource[] = [];
    for (const processId of args.processIds) {
      const process = await ctx.db.get(processId);
      if (!process || process.clerkOrgId !== args.clerkOrgId) continue;
      const flow = await readProcessFlow(ctx, args.clerkOrgId, processId);
      if (!flow || flow.status !== "ready" || flow.nodes.length === 0) continue;
      for (const node of describedNodes(flow.nodes as FlowNode[])) {
        if (node.tools.length === 0) continue;
        sources.push({ tools: node.tools, processName: process.name, stepLabel: node.label });
      }
    }
    return sources;
  },
});

/** One page of completed contributions' extracted tools, with nothing else. */
export const contributionTools = internalQuery({
  args: { clerkOrgId: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("conversations")
      .withIndex("by_clerkOrgId_and_status", (q) => q.eq("clerkOrgId", args.clerkOrgId).eq("status", "done"))
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page.flatMap((row) =>
        row.processSummaryEvidenceV2 && row.processSummaryEvidenceV2.tools.length > 0
          ? [{ processId: row.processId, tools: row.processSummaryEvidenceV2.tools }]
          : [],
      ),
    };
  },
});

export const dryRun = internalAction({
  args: {
    workspace: v.string(),
    scope: v.optional(v.object({ kind: scopeKind, id: v.string() })),
    /** Show the model up to two places each name was used. Default true. */
    withContext: v.optional(v.boolean()),
    /** Return the name list only, with no model call: the list to label. */
    collectOnly: v.optional(v.boolean()),
    /**
     * Keep only these name keys (as `collectOnly` lists them), so every run
     * of the test sees exactly the labelled set. Unknown keys are reported.
     */
    onlyKeys: v.optional(v.array(v.string())),
    /** New names per model call; default `CLASSIFY_BATCH_SIZE`. For testing the multi-batch path. */
    batchSize: v.optional(v.number()),
    /** Entries to treat as already sorted, to test joining new names to them. */
    existing: v.optional(
      v.array(
        v.object({ name: v.string(), kind: v.union(v.literal("system"), v.literal("document"), v.literal("other")) }),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const scope: ScopeResult = await ctx.runQuery(internal.systemRegistry.resolveScope, {
      workspace: args.workspace,
      scope: args.scope,
    });
    const processNames = new Map(scope.processes.map((p) => [p.id as string, p.name]));

    const sources: ToolSource[] = [];
    for (let i = 0; i < scope.processes.length; i += FLOW_PROCESSES_PER_READ) {
      const page: ToolSource[] = await ctx.runQuery(internal.systemRegistry.flowTools, {
        clerkOrgId: scope.clerkOrgId,
        processIds: scope.processes.slice(i, i + FLOW_PROCESSES_PER_READ).map((p) => p.id),
      });
      sources.push(...page);
    }
    const stepSources = sources.length;
    let cursor: string | null = null;
    for (;;) {
      const page: { page: Array<{ processId: Id<"processes">; tools: string[] }>; isDone: boolean; continueCursor: string } =
        await ctx.runQuery(internal.systemRegistry.contributionTools, {
          clerkOrgId: scope.clerkOrgId,
          paginationOpts: { numItems: CONTRIBUTIONS_PER_PAGE, cursor },
        });
      for (const row of page.page) {
        const processName = processNames.get(row.processId);
        if (processName !== undefined) sources.push({ tools: row.tools, processName, stepLabel: null });
      }
      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    const collected = collectNames(sources);
    const wanted = args.onlyKeys ? new Set(args.onlyKeys) : null;
    const names = wanted ? collected.filter((name) => wanted.has(name.key)) : collected;
    const missingKeys = wanted ? [...wanted].filter((key) => !collected.some((name) => name.key === key)).sort() : [];
    const summary = {
      scope: scope.scopeLabel,
      processes: scope.processes.length,
      hierarchyTruncated: scope.hierarchyTruncated,
      stepsWithTools: stepSources,
      contributionsWithTools: sources.length - stepSources,
      distinctNames: collected.length,
      ...(wanted ? { namesKept: names.length, missingKeys } : {}),
    };
    const nameList = names.map((name, i) => ({ n: i + 1, ...name }));
    if (args.collectOnly) return { ...summary, names: nameList };

    if (!isAIConfigured("synthesis")) throw new Error("AI synthesis is not configured on this deployment.");
    const withContext = args.withContext ?? true;
    const runId = `system-registry-dryrun-${Date.now()}`;
    const existing: ExistingEntry[] = [...(args.existing ?? [])];
    const given = existing.length;
    const proposed = new Map<number | string, ProposedEntry>();
    const unplacedKeys: string[] = [];
    const problems: string[] = [];
    const usage = { calls: 0, inputTokens: 0, outputTokens: 0, model: "" };

    const batchSize = Math.max(1, Math.min(CLASSIFY_BATCH_SIZE, Math.floor(args.batchSize ?? CLASSIFY_BATCH_SIZE)));
    for (let start = 0; start < names.length; start += batchSize) {
      const batch = names.slice(start, start + batchSize);
      const request = buildClassifyRequest({ existing, names: batch, withContext });
      const completion = await meteredCompletion(
        ctx,
        {
          clerkOrgId: scope.clerkOrgId,
          tenantName: scope.tenantName,
          entityType: "org",
          entityId: scope.clerkOrgId,
          entityLabel: scope.tenantName,
          runId,
        },
        request,
      );
      assertCompletionNotTruncated(completion, SYSTEM_REGISTRY_OPERATION, request.maxTokens);
      usage.calls += 1;
      usage.inputTokens += completion.usage?.inputTokens ?? 0;
      usage.outputTokens += completion.usage?.outputTokens ?? 0;
      usage.model = completion.model;

      const checked = checkAnswers(completion.toolInput, batch.length, existing.length);
      problems.push(...checked.problems.map((p) => `batch ${start / batchSize + 1}: ${p}`));
      const grouped = groupAnswers(batch, existing, checked.answers);
      unplacedKeys.push(...grouped.unplacedKeys);
      for (const entry of grouped.entries) {
        if (entry.existingIndex === null) {
          // A new entry: later batches see it as existing.
          existing.push({ name: entry.name, kind: entry.kind });
          proposed.set(existing.length - 1, { ...entry, existingIndex: null });
        } else {
          const previous = proposed.get(entry.existingIndex);
          if (previous) {
            previous.memberKeys = [...new Set([...previous.memberKeys, ...entry.memberKeys])].sort();
            previous.uncertain ||= entry.uncertain;
          } else {
            // Joins an entry passed in through `existing`.
            proposed.set(entry.existingIndex, { ...entry });
          }
        }
      }
    }

    const entries = [...proposed.values()].sort((a, b) => (a.nameKey < b.nameKey ? -1 : a.nameKey > b.nameKey ? 1 : 0));
    const merged = entries.filter((e) => e.memberKeys.length > 1 || (e.existingIndex !== null && e.memberKeys.length > 0));
    return {
      ...summary,
      promptVersion: SYSTEM_REGISTRY_PROMPT_VERSION,
      withContext,
      batchSize,
      existingGiven: given,
      usage,
      counts: {
        entries: entries.length,
        systems: entries.filter((e) => e.kind === "system").length,
        documents: entries.filter((e) => e.kind === "document").length,
        other: entries.filter((e) => e.kind === "other").length,
        merged: merged.length,
        uncertain: entries.filter((e) => e.uncertain).length,
        unplaced: unplacedKeys.length,
      },
      entries: entries.map((e) => ({
        name: e.name,
        nameKey: e.nameKey,
        kind: e.kind,
        uncertain: e.uncertain,
        joinsExisting: e.existingIndex !== null && e.existingIndex < given ? `E${e.existingIndex + 1}` : null,
        memberKeys: e.memberKeys,
      })),
      unplacedKeys: unplacedKeys.sort(),
      problems,
      names: nameList,
    };
  },
});
