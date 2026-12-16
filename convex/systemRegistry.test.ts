/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import schema from "./schema";

// Phase 0's collect-only read against a real schema. Invented names only.

const modules = import.meta.glob("./**/*.ts");
const ORG = "org_registry";
const OTHER = "org_other";

function step(id: string, tools: string[]) {
  return {
    id,
    label: `Step ${id}`,
    category: "action" as const,
    description: "",
    actors: [],
    tools,
    painPoints: [],
    automationPotential: "none" as const,
    confidence: "medium" as const,
    isBottleneck: false,
    isTribalKnowledge: false,
    riskIndicators: [],
    sources: [],
  };
}

async function seedOrg(ctx: MutationCtx, orgId: string, slug: string, tools: { flow: string[]; contribution: string[] }) {
  await ctx.db.insert("tenants", {
    clerkOrgId: orgId,
    name: `Tenant ${slug}`,
    slug,
    allowedEmailDomains: [],
    status: "active",
    source: "console",
    createdAt: 0,
    updatedAt: 0,
  });
  const functionId = await ctx.db.insert("functions", { name: "Development", sortOrder: 0, clerkOrgId: orgId });
  const otherFunctionId = await ctx.db.insert("functions", { name: "Leasing", sortOrder: 1, clerkOrgId: orgId });
  const departmentId = await ctx.db.insert("departments", { functionId, name: "Projects", sortOrder: 0, clerkOrgId: orgId });
  const otherDepartmentId = await ctx.db.insert("departments", {
    functionId: otherFunctionId,
    name: "Tenancy",
    sortOrder: 0,
    clerkOrgId: orgId,
  });
  const processId = await ctx.db.insert("processes", { departmentId, name: "Feasibility", sortOrder: 0, clerkOrgId: orgId });
  const otherProcessId = await ctx.db.insert("processes", {
    departmentId: otherDepartmentId,
    name: "Renewals",
    sortOrder: 0,
    clerkOrgId: orgId,
  });
  await ctx.db.insert("processFlows", {
    processId,
    clerkOrgId: orgId,
    status: "ready",
    stale: false,
    generatedAt: 1,
    conversationCount: 1,
    nodes: [step("a", tools.flow), step("b", [])],
    edges: [],
    insights: { criticalPath: [], handoffCount: 0, toolCount: tools.flow.length, automationOpportunities: [], topBottlenecks: [] },
  });
  const evidence = (processToolNames: string[]) => ({
    schemaVersion: "v2" as const,
    sourceMode: "interview_evidence" as const,
    steps: [],
    actors: [],
    tools: processToolNames,
    handoffsAndDependencies: [],
    reportedVariations: [],
    frictionPoints: [],
    uncertainties: [],
    transcriptHash: "h",
    promptVersion: "p",
    generatedAt: 1,
    provider: "fabric-foundry",
    model: "m",
  });
  await ctx.db.insert("conversations", {
    processId,
    contributorName: "Contributor One",
    status: "done",
    clerkOrgId: orgId,
    processSummaryEvidenceV2: evidence(tools.contribution),
  });
  await ctx.db.insert("conversations", {
    processId: otherProcessId,
    contributorName: "Contributor Two",
    status: "done",
    clerkOrgId: orgId,
    processSummaryEvidenceV2: evidence(["Lease Desk"]),
  });
  // Not done: never read.
  await ctx.db.insert("conversations", {
    processId,
    contributorName: "Contributor Three",
    status: "processing",
    clerkOrgId: orgId,
    processSummaryEvidenceV2: evidence(["Unfinished Tool"]),
  });
}

async function setup() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    await seedOrg(ctx, ORG, "registry", {
      flow: ["Estimator Pro (being replaced)", "Site plan template"],
      contribution: ["estimator pro", "Shared drive or Data room"],
    });
    await seedOrg(ctx, OTHER, "other", { flow: ["Secret Other Tool"], contribution: ["Another Secret"] });
  });
  return t;
}

describe("systemRegistry.dryRun collectOnly", () => {
  test("lists the whole workspace's names from flows and done contributions, and nothing from other workspaces", async () => {
    const t = await setup();
    const result = (await t.action(internal.systemRegistry.dryRun, { workspace: "registry", collectOnly: true })) as {
      distinctNames: number;
      stepsWithTools: number;
      contributionsWithTools: number;
      names: Array<{ n: number; key: string; spelling: string; occurrences: number }>;
    };
    expect(result.names.map((n) => n.key)).toEqual([
      "data room",
      "estimator pro",
      "lease desk",
      "shared drive",
      "site plan template",
    ]);
    expect(result.names.map((n) => n.n)).toEqual([1, 2, 3, 4, 5]);
    expect(result.stepsWithTools).toBe(1);
    expect(result.contributionsWithTools).toBe(2);
    expect(result.names.find((n) => n.key === "estimator pro")?.occurrences).toBe(2);
  });

  test("scopes to a function by name or id", async () => {
    const t = await setup();
    const byName = (await t.action(internal.systemRegistry.dryRun, {
      workspace: "registry",
      scope: { kind: "function", id: "development" },
      collectOnly: true,
    })) as { scope: string; names: Array<{ key: string }> };
    expect(byName.scope).toBe("Tenant registry / function Development");
    expect(byName.names.map((n) => n.key)).not.toContain("lease desk");

    const functionId = await t.run(async (ctx) => {
      const rows = await ctx.db.query("functions").withIndex("by_clerkOrgId", (q) => q.eq("clerkOrgId", ORG)).take(10);
      return rows.find((row) => row.name === "Development")!._id as Id<"functions">;
    });
    const byId = (await t.action(internal.systemRegistry.dryRun, {
      workspace: ORG,
      scope: { kind: "function", id: functionId },
      collectOnly: true,
    })) as { names: Array<{ key: string }> };
    expect(byId.names).toEqual(byName.names);
  });

  test("keeps only the listed keys and reports keys it can't find", async () => {
    const t = await setup();
    const result = (await t.action(internal.systemRegistry.dryRun, {
      workspace: "registry",
      collectOnly: true,
      onlyKeys: ["lease desk", "estimator pro", "gone tool"],
    })) as { distinctNames: number; namesKept: number; missingKeys: string[]; names: Array<{ n: number; key: string }> };
    expect(result.distinctNames).toBe(5);
    expect(result.namesKept).toBe(2);
    expect(result.missingKeys).toEqual(["gone tool"]);
    expect(result.names).toEqual([
      expect.objectContaining({ n: 1, key: "estimator pro" }),
      expect.objectContaining({ n: 2, key: "lease desk" }),
    ]);
  });

  test("fails clearly on an unknown workspace or scope", async () => {
    const t = await setup();
    await expect(t.action(internal.systemRegistry.dryRun, { workspace: "nope", collectOnly: true })).rejects.toThrow(
      /No workspace/,
    );
    await expect(
      t.action(internal.systemRegistry.dryRun, {
        workspace: "registry",
        scope: { kind: "department", id: "Nowhere" },
        collectOnly: true,
      }),
    ).rejects.toThrow(/No department/);
  });
});
