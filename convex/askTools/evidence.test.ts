/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import schema from "../schema";
import { loadScopeEvidence } from "./evidence";

const modules = import.meta.glob("/convex/**/*.ts");
const ORG = "org_ask_evidence";

const STEP = {
  description: "Schedule is re-keyed",
  actors: ["Planner"],
  tools: ["Excel"],
  painPoints: ["Re-keying takes an hour"],
  automationPotential: "none" as const,
  confidence: "medium" as const,
  isBottleneck: false,
  isTribalKnowledge: false,
  riskIndicators: [],
  sources: ["Ana, Conv. 1", "Bo, Conv. 2"],
};

type FlowShape = { stale: boolean; conversationCount: number; sources?: string[] };

async function seed(ctx: MutationCtx, { sources = STEP.sources, ...flow }: FlowShape): Promise<Id<"processes">> {
  const functionId = await ctx.db.insert("functions", { name: "Operations", sortOrder: 0, clerkOrgId: ORG });
  const departmentId = await ctx.db.insert("departments", { functionId, name: "Dispatch", sortOrder: 0, clerkOrgId: ORG });
  const processId = await ctx.db.insert("processes", { departmentId, name: "Dispatch scheduling", sortOrder: 0, clerkOrgId: ORG });
  // Oldest first, as the flow numbers them: Ana is Conv. 1, Bo is Conv. 2.
  for (const name of ["Ana", "Bo"]) {
    await ctx.db.insert("conversations", {
      processId,
      contributorName: name,
      status: "done",
      title: `${name}'s walkthrough`,
      summary: "",
      clerkOrgId: ORG,
    });
  }
  await ctx.db.insert("processFlows", {
    processId,
    status: "ready",
    generatedAt: 0,
    ...flow,
    nodes: [{ id: "plan", label: "Build schedule", category: "start", ...STEP, sources }],
    edges: [],
    insights: { criticalPath: [], handoffCount: 0, toolCount: 0, automationOpportunities: [], topBottlenecks: [] },
    clerkOrgId: ORG,
  });
  return processId;
}

async function keysInOrderFor(flow: FlowShape) {
  const t = convexTest(schema, modules);
  return await t.run(async (ctx) => {
    const processId = await seed(ctx, flow);
    const process = (await ctx.db.get(processId))!;
    const evidence = await loadScopeEvidence(ctx, ORG, [process]);
    return evidence.flows[0].keysInOrder;
  });
}

describe("loadScopeEvidence: a flow's Conv. N order", () => {
  test("is trusted when every contribution the flow was built from was read", async () => {
    expect(await keysInOrderFor({ stale: false, conversationCount: 2 })).toEqual([
      ["name:ana"],
      ["name:bo"],
    ]);
  });

  test("is not trusted when the flow is stale", async () => {
    expect(await keysInOrderFor({ stale: true, conversationCount: 2 })).toBeNull();
  });

  test("is not trusted when contributions were added or removed since generation", async () => {
    expect(await keysInOrderFor({ stale: false, conversationCount: 1 })).toBeNull();
  });

  test("is not used when no step cites a contribution, so names still count", async () => {
    expect(
      await keysInOrderFor({ stale: false, conversationCount: 2, sources: ["Ana", "Bo"] }),
    ).toBeNull();
  });
});
