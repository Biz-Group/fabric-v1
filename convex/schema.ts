import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  descriptionSafetyRiskValidator,
  descriptionSafetyStatusValidator,
} from "./lib/descriptionSafetyValidators";
import {
  departmentOverviewArtifactV2Validator,
  flowSummarySourceSnapshotValidator,
  functionOverviewArtifactV2Validator,
  processOverviewArtifactV2Validator,
  processSummaryEvidenceV2Validator,
  conversationEvidenceFailureV2Validator,
  hierarchySummaryRollupPhaseValidator,
  hierarchySummarySourceInputValidator,
  hierarchySummarySourceScanValidator,
  processSummarySourceInputValidator,
  processSummarySourceScanValidator,
  summaryEntityRefValidator,
  summaryChunkOutputV2Validator,
  summaryChunkStateValidator,
  summaryRunErrorValidator,
  summaryRunProgressValidator,
  summaryRunSourceSnapshotValidator,
  summaryRunStateValidator,
} from "./summaryV2";
import { conversationFailureReasonValidator } from "./lib/conversationFailure";
import {
  askDisplayKindValidator,
  askEntityRefValidator,
  askErrorReasonValidator,
  askMessagePartValidator,
  askMessageStatusValidator,
  askSharedToolCallValidator,
  askSourceKindValidator,
  askSuggestionCategoryValidator,
  askSuggestionTopicValidator,
  askThreadStatusValidator,
  askToolTelemetryValidator,
  askTurnQualityValidator,
  askTurnUsageValidator,
} from "./lib/askSchema";

const rgbValidator = v.object({
  r: v.number(),
  g: v.number(),
  b: v.number(),
});

const orgThemeTokensValidator = v.object({
  accent: v.string(),
  accentForeground: v.string(),
  subtle: v.string(),
  border: v.string(),
  ring: v.string(),
  selected: v.string(),
  selectedForeground: v.string(),
  chart1: v.string(),
  chart2: v.string(),
  chart3: v.string(),
  chart4: v.string(),
  chart5: v.string(),
});

const themeSourceValidator = v.union(v.literal("logo"), v.literal("manual"));

const transcriptMessageValidator = v.object({
  role: v.string(),
  content: v.string(),
  time_in_call_secs: v.number(),
  speakerId: v.optional(v.string()),
  speakerName: v.optional(v.string()),
});

const speakerLabelValidator = v.object({
  speakerId: v.string(),
  displayName: v.string(),
  userId: v.optional(v.id("users")),
});

const conversationStatusValidator = v.union(
  v.literal("processing"),
  v.literal("needs_speaker_labels"),
  v.literal("done"),
  v.literal("failed"),
);

export const flowNodeCategoryValidator = v.union(
  v.literal("start"),
  v.literal("end"),
  v.literal("action"),
  v.literal("decision"),
  v.literal("handoff"),
  v.literal("wait"),
);

const automationPotentialValidator = v.union(
  v.literal("none"),
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
);

const confidenceValidator = v.union(
  v.literal("high"),
  v.literal("medium"),
  v.literal("low"),
);

export const flowEdgeFields = {
  id: v.string(),
  source: v.string(),
  target: v.string(),
  type: v.union(
    v.literal("sequential"),
    v.literal("conditional"),
    v.literal("parallel"),
    v.literal("fallback"),
  ),
  label: v.optional(v.string()),
  isHappyPath: v.boolean(),
};

/**
 * An automation opportunity identified across the whole enriched graph.
 *
 * Structured rather than prose because it is meant to be built from: an
 * opportunity spanning three approval handoffs is one thing to build, and
 * downstream tooling needs to know which steps it covers and what kind of
 * automation it is, not just read a sentence about it.
 */
export const automationOpportunityValidator = v.object({
  title: v.string(),
  kind: v.union(
    v.literal("agent"),
    v.literal("workflow"),
    v.literal("integration"),
    v.literal("other"),
  ),
  /** Graph node ids this would replace or assist. */
  nodeIds: v.array(v.string()),
  rationale: v.string(),
  expectedBenefit: v.optional(v.string()),
  prerequisites: v.array(v.string()),
  confidence: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
});

/**
 * The kinds of change a recommendation can propose, simplest first. The first
 * five are non-technical; the recommendation stage has to consider them before
 * the technical ones and say why a simpler change would not do.
 */
export const recommendationInterventionValidator = v.union(
  v.literal("eliminate"),
  v.literal("simplify"),
  v.literal("standardise"),
  v.literal("role_or_policy"),
  v.literal("training"),
  v.literal("workflow"),
  v.literal("integration"),
  v.literal("ai_assist"),
  v.literal("agent"),
);

export const recommendationFrequencyValidator = v.union(
  v.literal("daily"),
  v.literal("weekly"),
  v.literal("monthly"),
  v.literal("quarterly"),
  v.literal("annual"),
  v.literal("ad_hoc"),
  v.literal("unknown"),
);

export const recommendationDecisionStatusValidator = v.union(
  v.literal("new"),
  v.literal("shortlisted"),
  v.literal("dismissed"),
  v.literal("in_progress"),
  v.literal("done"),
);

export const recommendationDismissReasonValidator = v.union(
  v.literal("not_a_real_problem"),
  v.literal("already_fixed"),
  v.literal("too_costly"),
  v.literal("not_a_priority"),
  v.literal("wrong_recommendation"),
);

const recommendationScoreValidator = v.object({
  level: v.union(
    v.literal("high"),
    v.literal("medium"),
    v.literal("low"),
    v.literal("unknown"),
  ),
  /** The two or three facts that drove the level, shown as chips. */
  reasons: v.array(v.string()),
});

/** What the model wrote. Text refers to roles, never contributor names. */
export const recommendationContentValidator = v.object({
  problem: v.string(),
  cause: v.string(),
  causeBasis: v.union(
    v.literal("reported"),
    v.literal("inferred"),
    v.literal("unknown"),
  ),
  intervention: recommendationInterventionValidator,
  supportingInterventions: v.array(recommendationInterventionValidator),
  proposedChange: v.string(),
  /** Technical interventions only: why a non-technical change is not enough. */
  whyNotSimpler: v.optional(v.string()),
  pilot: v.object({ what: v.string(), measure: v.string() }),
  openQuestions: v.array(v.string()),
  risks: v.array(v.string()),
  frequency: recommendationFrequencyValidator,
  /**
   * Evidence stage (v11) only: what changes for people, in systems and with
   * AI, each "" when nothing changes there. `proposedChange` holds the three
   * joined, for surfaces that read one field.
   */
  changes: v.optional(
    v.object({ people: v.string(), system: v.string(), ai: v.string() }),
  ),
  /**
   * Evidence stage (v11) only: contributors' words behind the recommendation,
   * each checked word for word against the transcript. Shown in the app only;
   * readers drop quotes whose contribution has since been deleted or moved.
   */
  evidence: v.optional(
    v.array(v.object({ conversationId: v.id("conversations"), quote: v.string() })),
  ),
});

/** Computed in code from the flow, so every score can be explained. */
export const recommendationScoresValidator = v.object({
  value: recommendationScoreValidator,
  effort: recommendationScoreValidator,
  evidence: v.object({ interviews: v.number(), contributors: v.number() }),
  /** Distinct actors on the covered steps, as contributors named them. */
  peopleAffected: v.array(v.string()),
});

/**
 * The enrichable half of a flow node — everything the graph pass does *not*
 * produce. Shared between the aggregate row (where a legacy single-call
 * generation wrote it inline) and `processFlowNodeDetails` (where a staged
 * generation writes it one batch at a time), so the two can never drift.
 */
export const flowNodeDetailFields = {
  description: v.string(),
  actors: v.array(v.string()),
  tools: v.array(v.string()),
  estimatedDuration: v.optional(v.string()),
  painPoints: v.array(v.string()),
  automationPotential: automationPotentialValidator,
  confidence: confidenceValidator,
  isBottleneck: v.boolean(),
  isTribalKnowledge: v.boolean(),
  riskIndicators: v.array(v.string()),
  sources: v.array(v.string()),
};

const roleValidator = v.union(
  v.literal("admin"),
  v.literal("contributor"),
  v.literal("viewer"),
);

const membershipSourceValidator = v.union(
  v.literal("selfSignup"),
  v.literal("adminInvite"),
  v.literal("superAdminFanOut"),
  v.literal("reconcile"),
  v.literal("webhook"),
  v.literal("legacy"),
);

const membershipStatusValidator = v.union(
  v.literal("active"),
  v.literal("removed"),
);

const membershipIntentStatusValidator = v.union(
  v.literal("pending"),
  v.literal("accepted"),
  v.literal("revoked"),
  v.literal("expired"),
  v.literal("blocked"),
);

export default defineSchema({
  // App-level user profiles (linked to Clerk identity via tokenIdentifier).
  // Identity is global — membership in a specific org lives in `memberships`.
  users: defineTable({
    tokenIdentifier: v.string(),
    clerkUserId: v.optional(v.string()),
    name: v.string(),
    // Clerk's first name on its own, kept so the interview agent can greet
    // people as "Hi Abdul Rahman" rather than by their full name. Absent when
    // Clerk has none (username-only accounts) or the row predates it.
    firstName: v.optional(v.string()),
    email: v.string(),
    emailLower: v.optional(v.string()),
    jobTitle: v.optional(v.string()),
    // Placement in an org's hierarchy is per-org: memberships.departmentId.
    hireDate: v.optional(v.string()),
    profileComplete: v.boolean(),
    // Platform-level role, orthogonal to per-org roles. Only "superAdmin" today.
    // Absent = regular user. Grants: create/delete orgs, fan-out action, future
    // cross-org dashboards. Does NOT by itself grant access to any tenant's data —
    // super-admins gain that via auto-provisioned memberships (Model A).
    platformRole: v.optional(v.literal("superAdmin")),
    lastSyncedFromClerkAt: v.optional(v.number()),
    deletedAt: v.optional(v.number()),
    // When the person finished the 2-minute product tour, and how. Per person,
    // not per org: it's the same product in every tenant. Builders must watch
    // it before building (see lib/onboarding.ts); everyone else may skip it.
    tourWatchedAt: v.optional(v.number()),
    tourWatchedVia: v.optional(
      v.union(v.literal("video"), v.literal("transcript")),
    ),
  })
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_clerkUserId", ["clerkUserId"])
    .index("by_email", ["email"])
    .index("by_emailLower", ["emailLower"])
    .index("by_platformRole", ["platformRole"]),

  // Per-(user, org) role assignments. Fabric owns roles — not Clerk — so a user
  // can hold different roles in different orgs. Auto-provisioned on first
  // authenticated request into an org (see `users.store`).
  memberships: defineTable({
    tokenIdentifier: v.string(),
    userId: v.id("users"),
    clerkOrgId: v.string(),
    role: roleValidator,
    invitedBy: v.optional(v.id("users")),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
    removedAt: v.optional(v.number()),
    status: v.optional(membershipStatusValidator),
    source: v.optional(membershipSourceValidator),
    // What a super-admin fan-out replaced when it promoted an existing
    // membership to admin, so demotion can give the original role back.
    // Unset on memberships the fan-out created (demotion removes those).
    roleBeforeFanOut: v.optional(roleValidator),
    sourceBeforeFanOut: v.optional(membershipSourceValidator),
    clerkUserId: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    emailLower: v.optional(v.string()),
    // The title shown in THIS org: `jobTitleOverride` when an admin set one,
    // else the member's own title from their global profile.
    jobTitle: v.optional(v.string()),
    // An admin's correction of the member's job title, scoped to this org so
    // it never rewrites the profile other tenants see. Survives profile syncs.
    jobTitleOverride: v.optional(v.string()),
    profileComplete: v.optional(v.boolean()),
    platformRole: v.optional(v.literal("superAdmin")),
    searchText: v.optional(v.string()),
    // The member's home department in THIS org. Stored as an id (never a
    // name) so hierarchy renames need no cascade; the function is derived
    // from department.functionId so department moves need none either.
    departmentId: v.optional(v.id("departments")),
    placementUpdatedAt: v.optional(v.number()),
    // Set when the member chose "Not sure" at the placement prompt, so they
    // aren't asked again. An admin can place them later.
    placementSkippedAt: v.optional(v.number()),
    // First-run onboarding milestones in THIS org, since the path (build,
    // explore or waiting) depends on this org's tree and the member's role
    // here. Unset until the first milestone; nothing is written at insert.
    // Each timestamp is set once, except checklistDismissedAt, which "Show
    // Getting started" clears.
    onboarding: v.optional(
      v.object({
        welcomedAt: v.optional(v.number()),
        walkthroughCompletedAt: v.optional(v.number()),
        walkthroughSkippedAt: v.optional(v.number()),
        checklistDismissedAt: v.optional(v.number()),
        checklistCompletedAt: v.optional(v.number()),
        captureHintSeenAt: v.optional(v.number()),
        firstMapSeenAt: v.optional(v.number()),
      }),
    ),
  })
    .index("by_tokenIdentifier_and_clerkOrgId", [
      "tokenIdentifier",
      "clerkOrgId",
    ])
    .index("by_clerkOrgId", ["clerkOrgId"])
    .index("by_clerkOrgId_and_role", ["clerkOrgId", "role"])
    .index("by_clerkOrgId_and_role_and_departmentId", [
      "clerkOrgId",
      "role",
      "departmentId",
    ])
    .index("by_clerkOrgId_and_emailLower", ["clerkOrgId", "emailLower"])
    .index("by_clerkOrgId_and_departmentId", ["clerkOrgId", "departmentId"])
    .index("by_userId", ["userId"])
    .searchIndex("search_member", {
      searchField: "searchText",
      filterFields: ["clerkOrgId", "role", "departmentId"],
    }),

  membershipIntents: defineTable({
    clerkOrgId: v.string(),
    email: v.string(),
    emailLower: v.string(),
    requestedRole: roleValidator,
    source: membershipSourceValidator,
    status: membershipIntentStatusValidator,
    invitedBy: v.optional(v.id("users")),
    acceptedUserId: v.optional(v.id("users")),
    acceptedTokenIdentifier: v.optional(v.string()),
    clerkInvitationId: v.optional(v.string()),
    clerkUserId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerkOrgId_and_emailLower", ["clerkOrgId", "emailLower"])
    .index("by_clerkInvitationId", ["clerkInvitationId"])
    .index("by_clerkOrgId_and_status", ["clerkOrgId", "status"]),

  processedWebhookEvents: defineTable({
    eventId: v.string(),
    eventType: v.string(),
    status: v.union(v.literal("processed"), v.literal("failed")),
    processedAt: v.number(),
    error: v.optional(v.string()),
  }).index("by_eventId", ["eventId"]),

  // Platform-level tenant registry backing tenants.<root>. A *mirror* of
  // Clerk organizations (Clerk stays the source of truth), kept in sync by
  // the createTenant provisioning action, organization.* webhooks, and the
  // CLI backfill. Gives the console a reactive list plus per-tenant
  // provisioning state that Clerk has no place for.
  tenants: defineTable({
    clerkOrgId: v.string(),
    name: v.string(),
    slug: v.string(),
    logoUrl: v.optional(v.string()),
    allowedEmailDomains: v.array(v.string()),
    status: v.union(
      v.literal("active"),
      // Provisioning step(s) failed after org creation; see
      // provisioningErrors. "Retry provisioning" re-runs them idempotently.
      v.literal("needsAttention"),
      // Org deleted in Clerk; row kept for audit/history.
      v.literal("deleted"),
      // Offboarding (docs/client-offboarding-plan.md, lib/workspaceStatus.ts).
      // Suspended: nobody can reach it; reinstating reopens it. Purging and
      // purged: the one-way deletion is running or done.
      v.literal("suspended"),
      v.literal("purging"),
      v.literal("purged"),
    ),
    // Set while the workspace is closed for offboarding; cleared on reinstate.
    offboarding: v.optional(
      v.object({
        suspendedAt: v.number(),
        // Absent when Clerk closed it (the org was deleted in its dashboard).
        suspendedByUserId: v.optional(v.id("users")),
        suspendedByName: v.string(),
        // "clerkDeleted": the Clerk org is gone, so there is nothing to
        // reopen; the workspace can still be exported, then it is purged.
        origin: v.optional(v.union(v.literal("console"), v.literal("clerkDeleted"))),
        reason: v.string(),
        // When the automatic purge runs (D2: 30 days after suspension).
        purgeAfter: v.number(),
        // Clerk invitations still pending at suspension, and how many of
        // them could not be revoked (a retry is offered in the console).
        invitationsRevoked: v.optional(v.number()),
        invitationRevokeErrors: v.optional(v.array(v.string())),
      }),
    ),
    provisioningErrors: v.optional(v.array(v.string())),
    // Retained so retryProvisioning can re-run failed steps.
    logoStorageId: v.optional(v.id("_storage")),
    firstInviteEmail: v.optional(v.string()),
    firstInviteRole: v.optional(roleValidator),
    createdBy: v.optional(v.id("users")),
    source: v.union(v.literal("console"), v.literal("clerkSync")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerkOrgId", ["clerkOrgId"])
    .index("by_slug", ["slug"]),

  authAuditEvents: defineTable({
    clerkOrgId: v.optional(v.string()),
    actorUserId: v.optional(v.id("users")),
    targetUserId: v.optional(v.id("users")),
    targetEmailLower: v.optional(v.string()),
    membershipId: v.optional(v.id("memberships")),
    action: v.union(
      v.literal("selfSignup"),
      v.literal("inviteCreated"),
      v.literal("inviteRevoked"),
      v.literal("membershipAccepted"),
      v.literal("roleChanged"),
      v.literal("placementChanged"),
      v.literal("memberRemoved"),
      v.literal("webhookProcessed"),
      v.literal("webhookFailed"),
      v.literal("blockedJoin"),
      v.literal("superAdminFanOut"),
      v.literal("reconcile"),
      // A Fabric team member opened an AskFabric exchange a user shared (FR-7.3).
      v.literal("sharedExchangeViewed"),
      // Offboarding: a platform admin closed or reopened the workspace.
      v.literal("workspaceSuspended"),
      v.literal("workspaceReinstated"),
      v.literal("workspaceExported"),
      // Fabric MCP server (Phase 2): add-on granted or revoked by Fabric
      // staff; switched on or off by an admin; conversation tools changed.
      v.literal("mcpGranted"),
      v.literal("mcpRevoked"),
      v.literal("mcpEnabled"),
      v.literal("mcpDisabled"),
      v.literal("mcpConversationToolsChanged"),
      // Copilot Studio credentials (B7): created, changed (callback URL or
      // secret), deleted.
      v.literal("mcpClientCreated"),
      v.literal("mcpClientChanged"),
      v.literal("mcpClientDeleted"),
    ),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"])
    .index("by_targetUserId", ["targetUserId"]),

  // A workspace export (docs/client-offboarding-plan.md, Phase 2): audio
  // zipped in parts, then one data zip. Built in the background by
  // workspaceExportBuild.ts; the files are deleted when the link expires.
  tenantExports: defineTable({
    clerkOrgId: v.string(),
    tenantId: v.id("tenants"),
    status: v.union(
      v.literal("running"),
      v.literal("ready"),
      v.literal("failed"),
      v.literal("expired"),
    ),
    phase: v.union(v.literal("audio"), v.literal("data"), v.literal("done")),
    requestedByUserId: v.id("users"),
    requestedByName: v.string(),
    // Where the audio pass resumes: a `conversations` page cursor.
    audioCursor: v.union(v.string(), v.null()),
    audioIncluded: v.number(),
    audioMissing: v.number(),
    audioBytes: v.number(),
    partCount: v.number(),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
  }).index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"]),

  tenantExportFiles: defineTable({
    clerkOrgId: v.string(),
    exportId: v.id("tenantExports"),
    name: v.string(),
    kind: v.union(v.literal("data"), v.literal("audio")),
    storageId: v.id("_storage"),
    sizeBytes: v.number(),
    createdAt: v.number(),
  }).index("by_clerkOrgId_and_exportId", ["clerkOrgId", "exportId"]),

  // Where each interview's recording went in an export, or why it is missing;
  // written by the audio pass and read back into the data zip's index.
  tenantExportAudioEntries: defineTable({
    clerkOrgId: v.string(),
    exportId: v.id("tenantExports"),
    conversationId: v.id("conversations"),
    status: v.union(v.literal("included"), v.literal("missing")),
    path: v.optional(v.string()),
    partName: v.optional(v.string()),
    sizeBytes: v.optional(v.number()),
    reason: v.optional(v.string()),
  }).index("by_clerkOrgId_and_exportId", ["clerkOrgId", "exportId"]),

  // A workspace purge (docs/client-offboarding-plan.md, Phase 3): the driver
  // of the one-way deletion, and afterwards its completion certificate. Kept
  // after the purge (D4) with counts only, no client content.
  tenantPurges: defineTable({
    clerkOrgId: v.string(),
    tenantId: v.id("tenants"),
    trigger: v.union(v.literal("scheduled"), v.literal("manual")),
    requestedByUserId: v.optional(v.id("users")),
    requestedByName: v.optional(v.string()),
    status: v.union(
      v.literal("running"),
      // A vendor deletion failed or rows kept reappearing; a platform admin
      // retries from the console (D6: no certificate until it succeeds).
      v.literal("needsRetry"),
      v.literal("complete"),
    ),
    phase: v.union(
      v.literal("collect"),
      v.literal("tables"),
      v.literal("vendors"),
      v.literal("verify"),
      v.literal("done"),
    ),
    collectSource: v.optional(
      v.union(
        v.literal("conversations"),
        v.literal("interviewSessions"),
        v.literal("memberships"),
      ),
    ),
    // Collect: a page cursor. Tables: the scrub pass's page cursor.
    cursor: v.union(v.string(), v.null()),
    tableIndex: v.number(),
    sweepRound: v.number(),
    rowsDeleted: v.record(v.string(), v.number()),
    filesDeleted: v.number(),
    usageRowsScrubbed: v.number(),
    elevenlabs: v.object({
      deleted: v.number(),
      alreadyGone: v.number(),
      // Not production: the ElevenLabs agent is shared with production, so
      // a dev purge never deletes there.
      skipped: v.number(),
      failed: v.number(),
    }),
    clerkOrg: v.union(
      v.literal("pending"),
      v.literal("deleted"),
      v.literal("alreadyGone"),
      v.literal("failed"),
    ),
    people: v.object({
      erased: v.number(),
      keptOtherWorkspace: v.number(),
      keptStaff: v.number(),
      alreadyErased: v.number(),
      failed: v.number(),
    }),
    lastError: v.optional(v.string()),
    startedAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId_and_startedAt", ["clerkOrgId", "startedAt"])
    .index("by_status_and_updatedAt", ["status", "updatedAt"]),

  // The purge's work list outside Fabric, collected before the rows that name
  // them are deleted: ElevenLabs conversations (the only record of which
  // client one belongs to is the Fabric row) and the people to consider for
  // erasure (D5). Deleted when the purge completes.
  tenantPurgeItems: defineTable({
    clerkOrgId: v.string(),
    purgeId: v.id("tenantPurges"),
    kind: v.union(v.literal("elevenlabsConversation"), v.literal("person")),
    // An ElevenLabs conversation id, or a `users` id for a person.
    externalId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("done"),
      v.literal("skipped"),
      v.literal("failed"),
    ),
    outcome: v.optional(v.string()),
    error: v.optional(v.string()),
  })
    .index("by_clerkOrgId_and_purgeId_and_status", ["clerkOrgId", "purgeId", "status"])
    .index("by_purgeId_and_kind_and_externalId", ["purgeId", "kind", "externalId"]),

  // Erasing one person from a workspace (docs/client-offboarding-plan.md,
  // Phase 4). Drives the job, then stays as the record that it was done:
  // `emailLower` and `name` are held only while it runs, to match rows that
  // name the person rather than point at their id.
  personErasures: defineTable({
    clerkOrgId: v.string(),
    tenantId: v.id("tenants"),
    userId: v.id("users"),
    membershipId: v.optional(v.id("memberships")),
    emailLower: v.optional(v.string()),
    name: v.optional(v.string()),
    requestedByUserId: v.id("users"),
    requestedByName: v.string(),
    status: v.union(v.literal("running"), v.literal("needsRetry"), v.literal("complete")),
    phase: v.union(
      v.literal("membership"),
      v.literal("contributions"),
      v.literal("records"),
      v.literal("reprocess"),
      v.literal("vendors"),
      v.literal("done"),
    ),
    // Contributions: which index pass. Records: which scan table.
    step: v.number(),
    cursor: v.union(v.string(), v.null()),
    clerkMembership: v.union(
      v.literal("pending"),
      v.literal("removed"),
      v.literal("alreadyGone"),
      v.literal("failed"),
    ),
    account: v.union(
      v.literal("pending"),
      v.literal("erased"),
      v.literal("keptOtherWorkspace"),
      v.literal("keptStaff"),
      v.literal("alreadyErased"),
      v.literal("failed"),
    ),
    counts: v.object({
      contributionsDeleted: v.number(),
      contributionsDenamed: v.number(),
      recordsUpdated: v.number(),
      recordsDeleted: v.number(),
      filesDeleted: v.number(),
      processesRebuilt: v.number(),
      processesCleared: v.number(),
      elevenlabsDeleted: v.number(),
      elevenlabsSkipped: v.number(),
      elevenlabsFailed: v.number(),
    }),
    lastError: v.optional(v.string()),
    startedAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId_and_startedAt", ["clerkOrgId", "startedAt"])
    .index("by_status_and_updatedAt", ["status", "updatedAt"]),

  personErasureItems: defineTable({
    clerkOrgId: v.string(),
    erasureId: v.id("personErasures"),
    kind: v.union(v.literal("elevenlabsConversation"), v.literal("process")),
    externalId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("done"),
      v.literal("skipped"),
      v.literal("failed"),
    ),
    outcome: v.optional(v.string()),
    error: v.optional(v.string()),
  })
    .index("by_clerkOrgId_and_erasureId_and_kind_and_status", [
      "clerkOrgId",
      "erasureId",
      "kind",
      "status",
    ])
    .index("by_erasureId_and_kind_and_externalId", ["erasureId", "kind", "externalId"]),

  orgMembershipStats: defineTable({
    clerkOrgId: v.string(),
    activeCount: v.number(),
    adminCount: v.number(),
    contributorCount: v.number(),
    viewerCount: v.number(),
    pendingInviteCount: v.number(),
    updatedAt: v.number(),
  }).index("by_clerkOrgId", ["clerkOrgId"]),

  // Per-org visual theme derived automatically from the Clerk org logo.
  // Stored separately from Clerk so the expensive/fragile image read happens
  // once per logo URL and org pages can hydrate CSS variables cheaply.
  orgThemes: defineTable({
    clerkOrgId: v.string(),
    sourceLogoUrl: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("extracting"),
      v.literal("ready"),
      v.literal("failed"),
      v.literal("override"),
    ),
    // Deprecated during final-form migration. Kept optional so existing rows
    // remain valid until active/candidate fields are fully backfilled.
    accentRgb: v.optional(rgbValidator),
    lightTokens: v.optional(orgThemeTokensValidator),
    darkTokens: v.optional(orgThemeTokensValidator),
    candidateAccentRgb: v.optional(rgbValidator),
    candidateLightTokens: v.optional(orgThemeTokensValidator),
    candidateDarkTokens: v.optional(orgThemeTokensValidator),
    candidateSource: v.optional(themeSourceValidator),
    candidateGeneratedAt: v.optional(v.number()),
    activeAccentRgb: v.optional(rgbValidator),
    activeLightTokens: v.optional(orgThemeTokensValidator),
    activeDarkTokens: v.optional(orgThemeTokensValidator),
    activeSource: v.optional(themeSourceValidator),
    adminApprovedAt: v.optional(v.number()),
    approvedByUserId: v.optional(v.id("users")),
    // The approved theme that was live before the current one, or before a
    // reset to neutral, so an admin can bring it back. A single slot:
    // restoring swaps it with the live theme.
    previousAccentRgb: v.optional(rgbValidator),
    previousLightTokens: v.optional(orgThemeTokensValidator),
    previousDarkTokens: v.optional(orgThemeTokensValidator),
    previousSource: v.optional(themeSourceValidator),
    previousApprovedAt: v.optional(v.number()),
    extractionAttempts: v.optional(v.number()),
    lastExtractionRequestedAt: v.optional(v.number()),
    lastExtractionError: v.optional(v.string()),
    overrideReason: v.optional(v.string()),
    fallbackReason: v.optional(v.string()),
    extractedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_clerkOrgId", ["clerkOrgId"]),

  // Per-workspace feature settings (docs/fabric-mcp-build-task-list.md, Phase 2).
  // One row per org, created on first write. Today it holds the Fabric MCP
  // server: the paid add-on Fabric staff grant (M6), the admin switch with the
  // residency policy the admin accepted (M1, M4, M9), and whether
  // conversation-level tools are exposed (M2).
  orgFeatures: defineTable({
    clerkOrgId: v.string(),
    mcpGranted: v.boolean(),
    mcpGrantedAt: v.optional(v.number()),
    mcpGrantedByUserId: v.optional(v.id("users")),
    mcpEnabled: v.boolean(),
    mcpEnabledAt: v.optional(v.number()),
    mcpEnabledByUserId: v.optional(v.id("users")),
    // True when a Fabric super-admin switched it on (B5): shown to the
    // workspace's admins as "Enabled by Fabric staff".
    mcpEnabledByStaff: v.optional(v.boolean()),
    // The residency policy version the enabling admin accepted.
    mcpPolicyVersion: v.optional(v.string()),
    mcpConversationTools: v.boolean(),
    updatedAt: v.number(),
  }).index("by_clerkOrgId", ["clerkOrgId"]),

  // A workspace's own OAuth client for Microsoft Copilot Studio (Phase 6, B7):
  // a confidential Clerk OAuth application created from Admin → MCP. Its
  // secret is shown once and never stored here. Tokens from this client are
  // accepted only for this workspace's MCP URL. Deleted at Clerk when the
  // add-on is revoked or the workspace is closed (mcpClients.ts).
  mcpOAuthClients: defineTable({
    clerkOrgId: v.string(),
    kind: v.literal("copilotStudio"),
    // Clerk's OAuth application id (oa_…), for updates and deletion.
    clerkAppId: v.string(),
    clientId: v.string(),
    // Each Copilot Studio connector has its own callback URL.
    callbackUrls: v.array(v.string()),
    createdAt: v.number(),
    createdByUserId: v.optional(v.id("users")),
    secretRotatedAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId", ["clerkOrgId"])
    .index("by_clientId", ["clientId"]),

  // Fabric MCP server audit and metering (Phase 3, B2): one row per tool
  // call. No tool input or output is stored. Folded nightly into
  // mcpUsageDays, then pruned after the retention window.
  mcpCalls: defineTable({
    clerkOrgId: v.string(),
    userId: v.optional(v.id("users")),
    // The OAuth client that made the call (a Clerk client id, or a CIMD URL).
    clientId: v.string(),
    tool: v.string(),
    outcome: v.union(
      v.literal("ok"),
      v.literal("notFound"),
      v.literal("error"),
      v.literal("badArguments"),
      v.literal("rateLimited"),
    ),
    resultCount: v.number(),
    truncated: v.boolean(),
    latencyMs: v.number(),
    createdAt: v.number(),
  })
    .index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"])
    .index("by_createdAt", ["createdAt"]),

  // One row per workspace per UTC day with MCP calls: the billing record for
  // the add-on (M6, B2). Content-free and person-free (counts only).
  mcpUsageDays: defineTable({
    clerkOrgId: v.string(),
    period: v.string(),
    calls: v.number(),
    failures: v.number(),
    users: v.number(),
    tools: v.array(v.object({ tool: v.string(), calls: v.number(), failures: v.number() })),
    clients: v.array(v.object({ clientId: v.string(), calls: v.number() })),
    foldedAt: v.number(),
  })
    .index("by_clerkOrgId_and_period", ["clerkOrgId", "period"])
    .index("by_period", ["period"]),

  // Organizational hierarchy
  functions: defineTable({
    name: v.string(),
    sortOrder: v.number(),
    summary: v.optional(v.string()),
    summaryV2: v.optional(functionOverviewArtifactV2Validator),
    summaryUpdatedAt: v.optional(v.number()),
    summaryStale: v.optional(v.boolean()),
    summarySourceRevision: v.optional(v.number()),
    summaryV2SourceRevision: v.optional(v.number()),
    summaryRegenScheduledAt: v.optional(v.number()),
    summaryRegenRequestedAgain: v.optional(v.boolean()),
    summaryForceRefreshRequested: v.optional(v.boolean()),
    summaryV2GenerationId: v.optional(v.string()),
    summaryV2RunId: v.optional(v.id("summaryRuns")),
    summaryV2LastRunState: v.optional(summaryRunStateValidator),
    summaryV2LastError: v.optional(summaryRunErrorValidator),
    summaryV2LastCompletedAt: v.optional(v.number()),
    clerkOrgId: v.string(),
  }).index("by_clerkOrgId", ["clerkOrgId"]),

  departments: defineTable({
    functionId: v.id("functions"),
    name: v.string(),
    description: v.optional(v.string()),
    descriptionSafetyStatus: v.optional(descriptionSafetyStatusValidator),
    descriptionSafetyCheckedAt: v.optional(v.number()),
    descriptionSafetyModel: v.optional(v.string()),
    descriptionSafetyPromptVersion: v.optional(v.string()),
    descriptionSafetyRisk: v.optional(descriptionSafetyRiskValidator),
    descriptionSafetyReason: v.optional(v.string()),
    sortOrder: v.number(),
    summary: v.optional(v.string()),
    summaryV2: v.optional(departmentOverviewArtifactV2Validator),
    summaryUpdatedAt: v.optional(v.number()),
    summaryStale: v.optional(v.boolean()),
    summarySourceRevision: v.optional(v.number()),
    summaryV2SourceRevision: v.optional(v.number()),
    summaryRegenScheduledAt: v.optional(v.number()),
    summaryRegenRequestedAgain: v.optional(v.boolean()),
    summaryForceRefreshRequested: v.optional(v.boolean()),
    summaryV2GenerationId: v.optional(v.string()),
    summaryV2RunId: v.optional(v.id("summaryRuns")),
    summaryV2LastRunState: v.optional(summaryRunStateValidator),
    summaryV2LastError: v.optional(summaryRunErrorValidator),
    summaryV2LastCompletedAt: v.optional(v.number()),
    clerkOrgId: v.string(),
  }).index("by_clerkOrgId_and_functionId", ["clerkOrgId", "functionId"]),

  processes: defineTable({
    departmentId: v.id("departments"),
    name: v.string(),
    description: v.optional(v.string()),
    descriptionSafetyStatus: v.optional(descriptionSafetyStatusValidator),
    descriptionSafetyCheckedAt: v.optional(v.number()),
    descriptionSafetyModel: v.optional(v.string()),
    descriptionSafetyPromptVersion: v.optional(v.string()),
    descriptionSafetyRisk: v.optional(descriptionSafetyRiskValidator),
    descriptionSafetyReason: v.optional(v.string()),
    sortOrder: v.number(),
    rollingSummary: v.optional(v.string()),
    summaryV2: v.optional(processOverviewArtifactV2Validator),
    summaryUpdatedAt: v.optional(v.number()),
    // Coalescing gate for summary regeneration. Several conversations
    // finishing at once must not each start their own regen: the first sets
    // `summaryRegenScheduledAt`, later ones just raise
    // `summaryRegenRequestedAgain`, and the in-flight run schedules exactly
    // one more pass when it sees that flag. Requests are never dropped — see
    // requestProcessSummaryV2 in processSummaryV2.ts.
    summaryRegenScheduledAt: v.optional(v.number()),
    summaryRegenRequestedAgain: v.optional(v.boolean()),
    // Preparation gate. Conversation evidence finishes before this gate hands
    // the process to the reduce gate above.
    summaryEvidenceRefreshScheduledAt: v.optional(v.number()),
    summaryEvidenceRefreshRequestedAgain: v.optional(v.boolean()),
    // No longer written: only the removed incremental reducer read it. Kept
    // until a migration clears stored values.
    summaryEvidenceForceRefreshRequested: v.optional(v.boolean()),
    summaryEvidenceRefreshGenerationId: v.optional(v.string()),
    // Monotonic invalidation token. A V2 run captures this after evidence
    // preparation and refuses to publish if new evidence work starts.
    summaryEvidenceRevision: v.optional(v.number()),
    // New evidence has landed since the last published summary, so the overview
    // reads as stale until someone rebuilds it. Mirrors the department and
    // function flag, and covers legacy-only rows, whose staleness cannot be
    // derived from the V2 revision pair.
    summaryStale: v.optional(v.boolean()),
    summaryV2SourceRevision: v.optional(v.number()),
    summaryV2GenerationId: v.optional(v.string()),
    summaryV2RunId: v.optional(v.id("summaryRuns")),
    summaryV2LastRunState: v.optional(summaryRunStateValidator),
    summaryV2LastError: v.optional(summaryRunErrorValidator),
    summaryV2LastCompletedAt: v.optional(v.number()),
    clerkOrgId: v.string(),
  })
    .index("by_clerkOrgId_and_departmentId", ["clerkOrgId", "departmentId"])
    .searchIndex("search_name", {
      searchField: "name",
      filterFields: ["clerkOrgId"],
    }),

  // Conversation records
  conversations: defineTable({
    processId: v.id("processes"),
    elevenlabsConversationId: v.optional(v.string()),
    contributorName: v.string(),
    userId: v.optional(v.id("users")),
    // On-behalf-of attribution. `userId` is always the *submitting* account;
    // `contributorName` / `subjectUserId` describe whose process knowledge the
    // recording captures. Normally they are the same person, and
    // `submittedByName` is absent — its presence is the "recorded on someone
    // else's behalf" flag, and it carries the submitter's display name so read
    // surfaces can show "<subject> · submitted by <submitter>" without an extra
    // lookup (same denormalization rationale as `contributorName`).
    // `consentAttestedAt` records when the submitter asserted the subject was
    // informed and consented.
    subjectUserId: v.optional(v.id("users")),
    submittedByName: v.optional(v.string()),
    consentAttestedAt: v.optional(v.number()),
    inputMode: v.optional(
      v.union(
        v.literal("agent"),
        v.literal("voiceRecord"),
        v.literal("audioUpload"),
      ),
    ),
    audioStorageId: v.optional(v.id("_storage")),
    audioMimeType: v.optional(v.string()),
    // Authoritative size read from Convex storage at admission time. The
    // browser-provided File.size is never used for security or quota checks.
    audioSizeBytes: v.optional(v.number()),
    transcriptionProvider: v.optional(
      v.union(v.literal("elevenlabs-convai"), v.literal("elevenlabs-scribe")),
    ),
    // `fabric-openrouter` is READ-ONLY legacy: OpenRouter was sunset as a
    // sub-processor on 2026-08-19 and nothing can write this value any more
    // (see `finishVoiceRecording`). It stays in the union only so pre-cutover
    // rows keep validating. Narrowing it needs a full-table count first.
    analysisProvider: v.optional(
      v.union(
        v.literal("elevenlabs-convai"),
        v.literal("fabric-openrouter"),
        v.literal("fabric-foundry"),
      ),
    ),
    transcript: v.optional(v.array(transcriptMessageValidator)),
    speakerLabels: v.optional(v.array(speakerLabelValidator)),
    summary: v.optional(v.string()),
    // Per-conversation record the removed rolling-summary reducer used as its
    // map input, and the fingerprint of what it was derived from. Nothing
    // populates or reads it now (`processSummaryEvidenceV2` replaced it); kept
    // until a migration clears stored values.
    processSummaryInput: v.optional(v.string()),
    processSummaryInputHash: v.optional(v.string()),
    processSummaryEvidenceV2: v.optional(processSummaryEvidenceV2Validator),
    processSummaryEvidenceV2Failure: v.optional(
      conversationEvidenceFailureV2Validator,
    ),
    // One-line headline for the conversation, denormalized out of
    // `analysis.call_summary_title` so list surfaces can label rows without
    // loading the analysis blob. Absent until analysis completes, and on rows
    // written before this column existed — see lib/conversationTitle.ts.
    title: v.optional(v.string()),
    // Opaque ElevenLabs analysis payload — kept as v.any() because the
    // upstream schema is not under our control and may change.
    analysis: v.optional(v.any()),
    durationSeconds: v.optional(v.number()),
    status: conversationStatusValidator,
    // Why the row is `failed`; cleared when a retry starts. Absent on rows
    // that failed before this column existed.
    failureReason: v.optional(conversationFailureReasonValidator),
    clerkOrgId: v.string(),
  })
    .index("by_clerkOrgId", ["clerkOrgId"])
    .index("by_clerkOrgId_and_processId", ["clerkOrgId", "processId"])
    .index("by_clerkOrgId_and_processId_and_status", [
      "clerkOrgId",
      "processId",
      "status",
    ])
    .index("by_clerkOrgId_and_status", ["clerkOrgId", "status"])
    // A member's own interviews for the workspace home: the ones they submitted,
    // and the ones an admin filed on their behalf.
    .index("by_clerkOrgId_and_userId", ["clerkOrgId", "userId"])
    .index("by_clerkOrgId_and_subjectUserId", ["clerkOrgId", "subjectUserId"])
    .index("by_clerkOrgId_and_elevenlabsConversationId", [
      "clerkOrgId",
      "elevenlabsConversationId",
    ])
    // Global lookup: an ElevenLabs conversation belongs to the first org that
    // imports it (all tenants share one agent, so its ids aren't org-scoped).
    .index("by_elevenlabsConversationId", ["elevenlabsConversationId"])
    .index("by_audioStorageId", ["audioStorageId"])
    // Admin → Conversations search. One field per index, so the admin search
    // queries each and merges (see `searchForOrg`).
    .searchIndex("search_contributor", {
      searchField: "contributorName",
      filterFields: ["clerkOrgId", "status", "processId"],
    })
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["clerkOrgId", "status", "processId"],
    })
    .searchIndex("search_summary", {
      searchField: "summary",
      filterFields: ["clerkOrgId", "status", "processId"],
    }),

  // History of an admin moving a contribution to another process. The labels
  // are "Function › Department › Process" as they read at the time, so the
  // history still makes sense after a rename or a deleted process. Only done
  // contributions move, and those are never retried, so `conversationId` is
  // stable for the life of the row.
  conversationMoves: defineTable({
    clerkOrgId: v.string(),
    conversationId: v.id("conversations"),
    fromProcessId: v.id("processes"),
    toProcessId: v.id("processes"),
    fromLabel: v.string(),
    toLabel: v.string(),
    note: v.optional(v.string()),
    actorUserId: v.id("users"),
    actorName: v.string(),
    createdAt: v.number(),
  })
    .index("by_clerkOrgId_and_conversationId_and_createdAt", [
      "clerkOrgId",
      "conversationId",
      "createdAt",
    ])
    .index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"]),

  // Why an admin deleted a contribution (docs/move-contribution-task-list.md
  // D6/D7). The contribution itself is gone, so this keeps a snapshot of what
  // it was; `conversationId` and `processId` may no longer resolve.
  conversationDeletions: defineTable({
    clerkOrgId: v.string(),
    conversationId: v.id("conversations"),
    processId: v.id("processes"),
    processLabel: v.string(),
    title: v.optional(v.string()),
    contributorName: v.string(),
    inputMode: v.union(
      v.literal("agent"),
      v.literal("voiceRecord"),
      v.literal("audioUpload"),
    ),
    status: conversationStatusValidator,
    recordedAt: v.number(),
    reason: v.string(),
    actorUserId: v.id("users"),
    actorName: v.string(),
    createdAt: v.number(),
  }).index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"]),

  // One active upload grant per user/process. A grant proves the caller went
  // through the authenticated URL-issuance path and makes blob admission
  // single-use; it is deleted whether admission succeeds or is rejected.
  voiceUploadGrants: defineTable({
    token: v.string(),
    processId: v.id("processes"),
    clerkOrgId: v.string(),
    userId: v.id("users"),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_clerkOrgId_and_userId_and_processId", [
      "clerkOrgId",
      "userId",
      "processId",
    ]),

  // Fixed-window counters bound both unclaimed upload URLs and admitted audio
  // work. Keys are stable, so this stays at one row per user plus one per org
  // instead of accumulating a document for every time window.
  voiceUploadRateLimits: defineTable({
    key: v.string(),
    clerkOrgId: v.string(),
    scope: v.union(v.literal("user"), v.literal("organization")),
    windowStartedAt: v.number(),
    uploadUrlsIssued: v.number(),
    admittedUploads: v.number(),
    admittedBytes: v.number(),
    updatedAt: v.number(),
  })
    .index("by_key", ["key"])
    // Workspace offboarding deletes an org's counters (lib/tenantData.ts).
    .index("by_clerkOrgId", ["clerkOrgId"]),

  // Process flow diagrams — one per process, generated from conversation data
  processFlows: defineTable({
    processId: v.id("processes"),
    status: v.union(
      v.literal("generating"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    stale: v.boolean(),
    generatedAt: v.number(),
    conversationCount: v.number(),
    errorMessage: v.optional(v.string()),
    // Absent on legacy rows. New generations may identify the exact successful
    // overview snapshot used as graph context without forcing old flows to run.
    summarySourceSnapshot: v.optional(flowSummarySourceSnapshotValidator),

    nodes: v.array(
      v.object({
        id: v.string(),
        label: v.string(),
        category: flowNodeCategoryValidator,
        ...flowNodeDetailFields,
      }),
    ),

    edges: v.array(v.object(flowEdgeFields)),

    insights: v.object({
      // The analysed opportunities, and the one-line form the Insights tab
      // renders. `automationOpportunitiesSource` says which you are looking at:
      // "derived" means the insights stage failed and these are placeholders
      // pointing at automatable-looking steps, which downstream tooling must
      // not treat as analysed opportunities.
      automationOpportunityDetails: v.optional(
        v.array(automationOpportunityValidator),
      ),
      automationOpportunitiesSource: v.optional(
        v.union(v.literal("ai"), v.literal("derived")),
      ),
      totalEstimatedDuration: v.optional(v.string()),
      criticalPath: v.array(v.string()),
      handoffCount: v.number(),
      toolCount: v.number(),
      automationOpportunities: v.array(v.string()),
      topBottlenecks: v.array(v.string()),
    }),

    // --- Staged-generation metadata (absent on legacy single-call rows) ---
    // `generationVersion` is the discriminator: absent means this flow was
    // produced by one big call and its `nodes` are already fully detailed, so
    // reads treat every node as ready. Rows convert to "v3" only when
    // regenerated — no migration needed.
    generationVersion: v.optional(v.literal("v3")),
    // Stamped fresh on every run and copied onto each child row, so a write
    // from a superseded run can be recognised and dropped instead of
    // corrupting the current one.
    generationId: v.optional(v.string()),
    detailsStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("generating"),
        v.literal("ready"),
        // Graph is usable but some node details never landed. Deliberately
        // distinct from "failed": the flow is still worth showing.
        v.literal("partial"),
        v.literal("failed"),
      ),
    ),
    detailNodeCount: v.optional(v.number()),
    detailCompletedCount: v.optional(v.number()),
    detailFailedCount: v.optional(v.number()),
    detailsGeneratedAt: v.optional(v.number()),
    detailErrorMessage: v.optional(v.string()),
    // Heartbeat for the watchdog. Every pipeline mutation bumps it; the reaper
    // finds rows stuck in `generating` with a stale value. A staged pipeline
    // has N+2 scheduled actions instead of one, so an action killed between
    // "write batch" and "schedule next" is a real failure mode, not a
    // hypothetical.
    lastProgressAt: v.optional(v.number()),
    resumeAttempts: v.optional(v.number()),
    // The contribution count for which an automatic rebuild was already spent
    // because a contribution was cited by no step. One rebuild per set of
    // evidence: a flow that still leaves it out is kept, never rebuilt again,
    // until the count changes.
    uncitedRebuildForCount: v.optional(v.number()),

    clerkOrgId: v.string(),
  })
    .index("by_clerkOrgId_and_processId", ["clerkOrgId", "processId"])
    // Reaper indexes. Not org-scoped: the watchdog is a system cron sweeping
    // every tenant, so scoping by org would force a scan per org.
    .index("by_status_and_lastProgressAt", ["status", "lastProgressAt"])
    .index("by_detailsStatus_and_lastProgressAt", [
      "detailsStatus",
      "lastProgressAt",
    ]),

  // One row per node per generation. A child table rather than a bigger
  // aggregate document because node details are the part that grows without
  // bound — the aggregate row has a 1 MB ceiling, and every batch save would
  // otherwise rewrite the whole document and contend with every read of it.
  processFlowNodeDetails: defineTable({
    clerkOrgId: v.string(),
    processId: v.id("processes"),
    processFlowId: v.id("processFlows"),
    generationId: v.string(),
    nodeId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("generating"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    errorMessage: v.optional(v.string()),
    generatedAt: v.optional(v.number()),
    // Nested and optional as a unit: a row that has not been enriched yet has
    // no detail at all, and there is no such thing as half a detail. Flat
    // optional fields would make "pending" and "enriched but empty"
    // indistinguishable.
    detail: v.optional(v.object(flowNodeDetailFields)),
  })
    // Covers per-node lookups, and by prefix every row of one generation —
    // which is what reads, cleanup of superseded generations, and cascade
    // deletes all need.
    .index("by_clerkOrgId_and_processFlowId_and_generationId_and_nodeId", [
      "clerkOrgId",
      "processFlowId",
      "generationId",
      "nodeId",
    ])
    // Finding the next batch to enrich, and counting what failed.
    .index("by_clerkOrgId_and_processFlowId_and_generationId_and_status", [
      "clerkOrgId",
      "processFlowId",
      "generationId",
      "status",
    ]),

  // One row per recommendation pass over a flow generation. The pass has its
  // own lifecycle so a slow or failed analysis never holds the flow back, and a
  // failed pass can be retried without regenerating the flow.
  recommendationRuns: defineTable({
    clerkOrgId: v.string(),
    processId: v.id("processes"),
    processFlowId: v.id("processFlows"),
    // The flow generation analysed. Legacy single-call flows have none and
    // use "legacy"; a publish is dropped when the flow has moved on.
    flowGenerationId: v.string(),
    runId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("running"),
      // `ready` with `resultCount: 0` is a real answer, not a failure.
      v.literal("ready"),
      v.literal("failed"),
    ),
    trigger: v.union(
      v.literal("flow"),
      v.literal("retry"),
      v.literal("backfill"),
    ),
    attempts: v.number(),
    errorMessage: v.optional(v.string()),
    promptVersion: v.string(),
    resultCount: v.optional(v.number()),
    /**
     * Evidence stage (v11) only: what would matter but nobody described, as
     * questions for the next interview. Kept for review; not shown yet.
     */
    interviewQuestions: v.optional(v.array(v.string())),
    /** The flow's conversation count when the run started. */
    conversationCount: v.number(),
    /**
     * False when the model was not shown the stored recommendations: a fresh
     * backfill after a prompt change, so the new prompt is not anchored to the
     * old one's answers. Absent means shown.
     */
    includeExisting: v.optional(v.boolean()),
    createdAt: v.number(),
    lastProgressAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId_and_processId_and_createdAt", [
      "clerkOrgId",
      "processId",
      "createdAt",
    ])
    .index("by_clerkOrgId_and_runId", ["clerkOrgId", "runId"])
    // Reaper index; a system cron sweeps every tenant.
    .index("by_status_and_lastProgressAt", ["status", "lastProgressAt"]),

  // Durable recommendations, with a stable id that survives regeneration so
  // decisions made about them are kept.
  processRecommendations: defineTable({
    clerkOrgId: v.string(),
    processId: v.id("processes"),
    // `legacy` rows are the automation opportunities stored before this
    // existed, kept read-only for comparison. They never take decisions.
    source: v.union(v.literal("v2"), v.literal("legacy")),
    lifecycle: v.union(
      v.literal("active"),
      // Not returned by the latest run, but someone had decided something
      // about it, so it stays visible.
      v.literal("absent_from_latest"),
      v.literal("superseded"),
    ),
    title: v.string(),
    nodeIds: v.array(v.string()),
    // Nested and optional as a unit: v2 rows carry `content` and `scores`,
    // legacy rows carry `legacy`.
    content: v.optional(recommendationContentValidator),
    scores: v.optional(recommendationScoresValidator),
    legacy: v.optional(automationOpportunityValidator),
    /** A technical follow-on: the recommendation whose change it builds on. */
    buildsOnId: v.optional(v.id("processRecommendations")),
    /** Sorted node ids + intervention; the fallback identity across runs. */
    matchKey: v.string(),
    decisionStatus: recommendationDecisionStatusValidator,
    dismissReason: v.optional(recommendationDismissReasonValidator),
    flowGenerationId: v.optional(v.string()),
    firstRunId: v.optional(v.string()),
    latestRunId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_clerkOrgId_and_processId_and_source_and_lifecycle", [
    "clerkOrgId",
    "processId",
    "source",
    "lifecycle",
  ]),

  // Decision history: who moved a recommendation, from what, to what, and why.
  recommendationDecisions: defineTable({
    clerkOrgId: v.string(),
    processId: v.id("processes"),
    recommendationId: v.id("processRecommendations"),
    from: recommendationDecisionStatusValidator,
    to: recommendationDecisionStatusValidator,
    reason: v.optional(recommendationDismissReasonValidator),
    note: v.optional(v.string()),
    actorUserId: v.id("users"),
    actorName: v.string(),
    createdAt: v.number(),
  }).index("by_clerkOrgId_and_recommendationId_and_createdAt", [
    "clerkOrgId",
    "recommendationId",
    "createdAt",
  ]),

  // "Was this useful?" — one rating per member per recommendation, viewers
  // included.
  recommendationReviews: defineTable({
    clerkOrgId: v.string(),
    recommendationId: v.id("processRecommendations"),
    reviewerUserId: v.id("users"),
    useful: v.boolean(),
    comment: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_clerkOrgId_and_recommendationId_and_reviewerUserId", [
    "clerkOrgId",
    "recommendationId",
    "reviewerUserId",
  ]),

  // A recommendation pass run for comparison only: never published, never shown
  // to the organisation. Each batch runs prompt variants side by side on the
  // same processes. Deleted with the batch, and with the process.
  recommendationPreviews: defineTable({
    clerkOrgId: v.string(),
    processId: v.id("processes"),
    batchId: v.string(),
    variant: v.string(),
    promptVersion: v.string(),
    /** Repeat number within the batch, for run-to-run variation. */
    runIndex: v.number(),
    /** Whether the model saw the stored recommendations, as a live run does. */
    includeExisting: v.boolean(),
    status: v.union(
      v.literal("pending"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    errorMessage: v.optional(v.string()),
    rateLimitAttempts: v.number(),
    /** The normalized recommendations as JSON, as a live run would publish them. */
    output: v.optional(v.string()),
    /** The model's answer per followOn, e.g. "none" or "workflow(3/3 fields)". */
    followOnProposals: v.optional(v.array(v.string())),
    /** Follow-ons the eight-item cap removed. */
    followOnsCapped: v.optional(v.number()),
    /**
     * Evidence stage (v11) only: what the quote gate kept and dropped, and the
     * questions it returned for the next interview. Quotes themselves are in
     * `output`, which never leaves this table.
     */
    evidenceGate: v.optional(
      v.object({
        proposed: v.number(),
        droppedMalformed: v.number(),
        droppedNoEvidence: v.number(),
        withoutStep: v.number(),
        quotesChecked: v.number(),
        quotesVerified: v.number(),
        quotesWeak: v.number(),
        quotesFromInterviewer: v.number(),
        quotesNotFound: v.number(),
        transcriptsLeftOut: v.number(),
      }),
    ),
    interviewQuestions: v.optional(v.array(v.string())),
    durationMs: v.optional(v.number()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_batchId", ["batchId"])
    .index("by_clerkOrgId_and_processId", ["clerkOrgId", "processId"]),

  // Control row for the paced backfill that re-runs recommendations over every
  // existing flow. Platform-level: it walks every tenant, one flow at a time.
  recommendationBackfills: defineTable({
    status: v.union(
      v.literal("running"),
      v.literal("paused"),
      v.literal("done"),
    ),
    cursor: v.union(v.string(), v.null()),
    delayMs: v.number(),
    scheduled: v.number(),
    skipped: v.number(),
    startedAt: v.number(),
    /** When the first step runs, for a backfill started ahead of time. */
    startsAt: v.optional(v.number()),
    /** Runs without showing the model the stored recommendations. */
    fresh: v.optional(v.boolean()),
    updatedAt: v.number(),
  }),

  // Durable orchestration state for Summary V2. `entity` is a strict union, so
  // a run can carry only the ID matching its discriminator. `entityKey` is the
  // normalized, indexable representation produced by getSummaryEntityKey.
  summaryRuns: defineTable({
    clerkOrgId: v.string(),
    entity: summaryEntityRefValidator,
    entityKey: v.string(),
    generationId: v.string(),
    sourceRevision: v.optional(v.number()),
    sourceSnapshot: summaryRunSourceSnapshotValidator,
    state: summaryRunStateValidator,
    progress: summaryRunProgressValidator,
    error: v.optional(summaryRunErrorValidator),
    createdAt: v.number(),
    startedAt: v.optional(v.number()),
    lastProgressAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    attempt: v.number(),
    maxAttempts: v.number(),
    resumeCount: v.number(),
    chunkCount: v.optional(v.number()),
    sourceScan: v.optional(processSummarySourceScanValidator),
    forceRefresh: v.optional(v.boolean()),
    actorUserId: v.optional(v.id("users")),
    rollupPhase: v.optional(hierarchySummaryRollupPhaseValidator),
    rollupScan: v.optional(hierarchySummarySourceScanValidator),
  })
    .index("by_clerkOrgId_and_generationId", [
      "clerkOrgId",
      "generationId",
    ])
    .index("by_clerkOrgId_and_entityKey_and_state_and_createdAt", [
      "clerkOrgId",
      "entityKey",
      "state",
      "createdAt",
    ])
    .index("by_state_and_lastProgressAt", ["state", "lastProgressAt"]),

  // One bounded reduce output per run chunk. Keeping chunks separate avoids
  // repeatedly rewriting a growing hierarchy document near Convex's 1 MB cap.
  summaryChunks: defineTable({
    clerkOrgId: v.string(),
    summaryRunId: v.id("summaryRuns"),
    generationId: v.string(),
    chunkIndex: v.number(),
    sourceCount: v.number(),
    sourceInputs: v.optional(v.array(processSummarySourceInputValidator)),
    rollupInputs: v.optional(v.array(hierarchySummarySourceInputValidator)),
    state: summaryChunkStateValidator,
    output: v.optional(summaryChunkOutputV2Validator),
    error: v.optional(summaryRunErrorValidator),
    attempt: v.number(),
    createdAt: v.number(),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId_and_summaryRunId_and_chunkIndex", [
      "clerkOrgId",
      "summaryRunId",
      "chunkIndex",
    ])
    .index("by_clerkOrgId_and_summaryRunId_and_state_and_chunkIndex", [
      "clerkOrgId",
      "summaryRunId",
      "state",
      "chunkIndex",
    ]),

  // Append-only ledger of every paid AI call: LLM completions (tokens) and
  // ElevenLabs voice work (seconds). One row per call. Nothing mutates a row
  // after insert except `forwardedAt` and the agent-conversation re-fetch path,
  // which upserts on `idempotencyKey`.
  //
  // This exists because per-tenant attribution is impossible downstream: every
  // tenant shares one Foundry deployment, so Azure's own telemetry can only
  // report per-deployment. The tenant dimension has to be stamped at the call
  // site or it does not exist at all. See docs/ai-usage-metering-plan.md.
  aiUsageEvents: defineTable({
    // Which Convex deployment produced the row. Dev rows are forwarded to prod
    // so the platform console can show one merged view.
    deployment: v.union(v.literal("prod"), v.literal("dev")),
    // Dedupe key for cross-deployment forwarding and for re-fetched
    // conversations. Retrying either path must not double-count.
    idempotencyKey: v.string(),
    createdAt: v.number(),

    // The join key is `clerkOrgId`, deliberately NOT an Id<"tenants">: a
    // forwarded dev row references a dev-only document id that resolves to
    // nothing in prod. `tenantName` is denormalized for the same reason — the
    // console must be able to label a tenant it has no local row for.
    clerkOrgId: v.string(),
    tenantName: v.optional(v.string()),

    // The *billing basis*, not an exclusive tag. An ElevenLabs agent row is
    // billed per second but also carries the agent LLM's token counts, so both
    // `seconds` and the token fields are populated on it.
    unit: v.union(v.literal("tokens"), v.literal("seconds"), v.literal("characters")),
    operation: v.string(),
    provider: v.string(),
    model: v.string(),
    providerDeployment: v.optional(v.string()),
    status: v.union(
      v.literal("ok"),
      // Completed and billed, but cut off at the token limit — see
      // AITruncationError. Billed work that produced nothing usable.
      v.literal("truncated"),
      v.literal("failed"),
    ),

    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    cachedReadTokens: v.optional(v.number()),
    cacheWriteTokens: v.optional(v.number()),
    seconds: v.optional(v.number()),
    // Text-to-speech is billed per character of input text.
    characters: v.optional(v.number()),
    // Separates our own synthesis tokens from an ElevenLabs agent's LLM tokens.
    // They are different models on different bills; summing them into one
    // "input tokens" figure produces a number that means nothing.
    tokenClass: v.optional(
      v.union(v.literal("fabric-synthesis"), v.literal("agent-llm")),
    ),

    // Integer micro-USD, and ALWAYS notional list-rate cost — never the
    // marginal amount charged. ElevenLabs plan-included minutes are a
    // workspace-wide pool shared by every tenant, so the marginal cost of an
    // identical call is $0 or $0.08 depending purely on which tenant called
    // first this period. Only a list-rate figure is comparable across tenants.
    costMicroUsd: v.number(),
    priceVersion: v.string(),
    costSource: v.union(v.literal("computed"), v.literal("provider")),
    // What the provider says it actually charged, for invoice reconciliation.
    // No Foundry API reports this, so it comes only from ElevenLabs agents via
    // `metadata.cost_fiat`, which is legitimately 0 for calls absorbed by the
    // plan allowance.
    providerReportedCostMicroUsd: v.optional(v.number()),
    // ElevenLabs agent calls arrive pre-itemised in `metadata.charging`.
    llmCostMicroUsd: v.optional(v.number()),
    callCostMicroUsd: v.optional(v.number()),
    platformCostMicroUsd: v.optional(v.number()),

    // Opaque strings rather than Ids, for the cross-deployment reason above,
    // paired with a denormalized label so the log reads without a join.
    entityType: v.optional(v.string()),
    entityId: v.optional(v.string()),
    entityLabel: v.optional(v.string()),
    actorUserId: v.optional(v.string()),
    actorName: v.optional(v.string()),
    // Groups every call in one pipeline run (reuses processFlows.generationId
    // where it exists) so "what did this flow cost end to end" is one query.
    runId: v.optional(v.string()),

    latencyMs: v.optional(v.number()),
    finishReason: v.optional(v.string()),
    requestId: v.optional(v.string()),
    errorType: v.optional(v.string()),
    // The provider's HTTP status on a failed call (429 throttling, 5xx), so a
    // failure can be read here instead of only in Azure Monitor (1H.8).
    httpStatus: v.optional(v.number()),

    // Set at insert on the sink deployment; unset on dev until forwarded.
    forwardedAt: v.optional(v.number()),
    forwardAttempts: v.optional(v.number()),
  })
    .index("by_idempotencyKey", ["idempotencyKey"])
    .index("by_createdAt", ["createdAt"])
    .index("by_deployment_and_createdAt", ["deployment", "createdAt"])
    .index("by_clerkOrgId_and_createdAt", ["clerkOrgId", "createdAt"])
    .index("by_operation_and_createdAt", ["operation", "createdAt"])
    .index("by_runId", ["runId"])
    // Drives the dev→prod forwarding sweep. Unforwarded rows have
    // `forwardedAt: undefined`, which this index matches on equality.
    .index("by_forwardedAt", ["forwardedAt"]),

  // Pre-aggregated usage, one row per (UTC day, deployment, tenant, operation,
  // model). Built by a daily cron that folds the ledger — NOT incremented on
  // write: the flow pipeline fires many calls in bursts, and a per-write counter
  // would serialise on one document and trip OCC.
  //
  // The ledger stays the source of truth, so a wrong rollup is repairable by
  // re-running the fold. The fold is idempotent (it replaces, never adds).
  aiUsageRollups: defineTable({
    /** UTC day, "YYYY-MM-DD". */
    period: v.string(),
    deployment: v.union(v.literal("prod"), v.literal("dev")),
    clerkOrgId: v.string(),
    tenantName: v.optional(v.string()),
    operation: v.string(),
    provider: v.string(),
    model: v.string(),
    // Stored, not inferred from `operation`: synthesis tokens and an agent's
    // LLM tokens are different bills and must never be summed (§4.3).
    tokenClass: v.optional(
      v.union(v.literal("fabric-synthesis"), v.literal("agent-llm")),
    ),

    callCount: v.number(),
    failedCount: v.number(),
    truncatedCount: v.number(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    cachedReadTokens: v.number(),
    cacheWriteTokens: v.number(),
    seconds: v.number(),
    costMicroUsd: v.number(),
    providerReportedCostMicroUsd: v.number(),
    /** Calls whose model had no rate, so their cost is missing rather than zero. */
    unpricedCount: v.number(),
    updatedAt: v.number(),
  })
    .index("by_period", ["period"])
    .index("by_clerkOrgId_and_period", ["clerkOrgId", "period"])
    .index("by_deployment_and_period", ["deployment", "period"])
    // The upsert key for the fold.
    .index("by_rollupKey", [
      "period",
      "deployment",
      "clerkOrgId",
      "operation",
      "model",
    ]),

  // ---- AskFabric (docs/askfabric-prd.md §4.5) -----------------------------
  // Every table carries `clerkOrgId` and `userId`: a thread belongs to one
  // user in one org, and there is no admin read path to its content (D12).

  askThreads: defineTable({
    clerkOrgId: v.string(),
    userId: v.id("users"),
    title: v.string(),
    status: askThreadStatusValidator,
    // Set while pinned; at most 10 pinned threads per user (FR-3.3).
    pinnedAt: v.optional(v.number()),
    lastMessageAt: v.number(),
    // The page the thread was started from ("Ask about this"); a reference
    // only, re-validated against the viewer on every turn (FR-4.2).
    contextRef: v.optional(askEntityRefValidator),
  })
    // The thread list: one status at a time, newest activity first (FR-3.2).
    // Its (org, user) prefix also drives member-removal deletion (FR-3.6).
    .index("by_clerkOrgId_and_userId_and_status_and_lastMessageAt", [
      "clerkOrgId",
      "userId",
      "status",
      "lastMessageAt",
    ])
    .index("by_clerkOrgId_and_userId_and_pinnedAt", [
      "clerkOrgId",
      "userId",
      "pinnedAt",
    ])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["clerkOrgId", "userId", "status"],
    }),

  askMessages: defineTable({
    threadId: v.id("askThreads"),
    clerkOrgId: v.string(),
    userId: v.id("users"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    // A user message is one text part; an assistant message streams its
    // reasoning, tool and text parts in order (FR-2.3).
    parts: v.array(askMessagePartValidator),
    // User messages only: what the user pointed at, as references.
    contextRef: v.optional(askEntityRefValidator),
    mentions: v.optional(v.array(askEntityRefValidator)),
    // Assistant messages only.
    status: v.optional(askMessageStatusValidator),
    cancelRequested: v.optional(v.boolean()),
    errorReason: v.optional(askErrorReasonValidator),
    // System prompt version, so eval reports and regressions tie to it (Q4).
    promptVersion: v.optional(v.string()),
    // The metered model, e.g. `foundry:claude-sonnet-5-5@2`.
    model: v.optional(v.string()),
    usage: v.optional(askTurnUsageValidator),
    toolTelemetry: v.optional(v.array(askToolTelemetryValidator)),
    quality: v.optional(askTurnQualityValidator),
    completedAt: v.optional(v.number()),
    // Suggested next questions for a complete answer, at most three; empty
    // when the call ran and found none. Unset on answers from before they
    // existed, which get them when their thread is next opened.
    followUps: v.optional(v.array(v.string())),
    // When a missing set was last asked for, so reopening a thread doesn't
    // queue the same call twice.
    followUpsRequestedAt: v.optional(v.number()),
  })
    .index("by_threadId", ["threadId"])
    // The watchdog's scan for turns stuck in `streaming` (FR-2.11).
    .index("by_status", ["status"])
    // The admin page and the org's daily limit: an org's answers over a window (FR-8.3, D51).
    .index("by_clerkOrgId_and_role", ["clerkOrgId", "role"])
    // A member's daily limit and one-answer-at-a-time check (D51).
    .index("by_clerkOrgId_and_userId_and_role", ["clerkOrgId", "userId", "role"]),

  askCitations: defineTable({
    messageId: v.id("askMessages"),
    threadId: v.id("askThreads"),
    clerkOrgId: v.string(),
    userId: v.id("users"),
    // The chip number in the answer; repeated sources share one (FR-5.1).
    ordinal: v.number(),
    // The `search_result` source string, e.g. `fabric:finding/process/…`.
    source: v.string(),
    sourceKind: askSourceKindValidator,
    sourceEntityId: v.string(),
    title: v.string(),
    // Cleared when the source entity is hard-deleted (FR-9.7).
    citedText: v.optional(v.string()),
  })
    .index("by_messageId", ["messageId"])
    // The final citation sweep after a thread is deleted (FR-2.12).
    .index("by_threadId", ["threadId"])
    .index("by_clerkOrgId_and_sourceKind_and_sourceEntityId", [
      "clerkOrgId",
      "sourceKind",
      "sourceEntityId",
    ]),

  // Precomputed starter prompts (FR-6). No model call builds them.
  askSuggestions: defineTable({
    clerkOrgId: v.string(),
    // Unset for the org-level default set shown on a first visit (FR-6.3).
    userId: v.optional(v.id("users")),
    prompts: v.array(
      v.object({
        text: v.string(),
        category: askSuggestionCategoryValidator,
        // Optional only until migrations:backfillAskSuggestionTopics has run.
        topic: v.optional(askSuggestionTopicValidator),
      }),
    ),
    // Org default row only: what answers can draw on, for the new-thread page.
    stats: v.optional(
      v.object({
        contributions: v.number(),
        // True when the count stopped at the scan limit, so it reads "1,000+".
        contributionsCapped: v.boolean(),
        processes: v.number(),
        departments: v.number(),
      }),
    ),
    // Keys of the signals the prompts were built from, so a recompute can tell
    // whether anything changed.
    signals: v.array(v.string()),
    generatedAt: v.number(),
    lastVisitedAt: v.optional(v.number()),
    // The visit before `lastVisitedAt`, for "since your last visit" prompts.
    previousVisitedAt: v.optional(v.number()),
    // Org default row only: a debounced rebuild is queued until then.
    refreshScheduledAt: v.optional(v.number()),
  })
    .index("by_clerkOrgId_and_userId", ["clerkOrgId", "userId"])
    // Recomputes run only for users who visited in the last 30 days.
    .index("by_clerkOrgId_and_lastVisitedAt", ["clerkOrgId", "lastVisitedAt"]),

  askFeedback: defineTable({
    messageId: v.id("askMessages"),
    threadId: v.id("askThreads"),
    clerkOrgId: v.string(),
    userId: v.id("users"),
    rating: v.union(v.literal("up"), v.literal("down")),
  })
    .index("by_messageId", ["messageId"])
    .index("by_threadId", ["threadId"])
    // Thumbs counts for the admin usage card (FR-8.3).
    .index("by_clerkOrgId", ["clerkOrgId"]),

  // An answer read aloud: the ElevenLabs audio, generated on the first press
  // and replayed from storage after that. Goes with its thread.
  askSpeech: defineTable({
    messageId: v.id("askMessages"),
    threadId: v.id("askThreads"),
    clerkOrgId: v.string(),
    userId: v.id("users"),
    storageId: v.id("_storage"),
    voiceId: v.string(),
    model: v.string(),
    characters: v.number(),
  })
    .index("by_messageId", ["messageId"])
    .index("by_threadId", ["threadId"]),

  // One row per interview Fabric authorised (docs/security-hardening-task-list.md
  // Phase 3). The ElevenLabs agent only accepts sessions with a conversation
  // token Fabric fetched for a signed-in contributor; the token's conversation
  // id is recorded here, so an import can be bound to the member it was issued
  // to. Also carries the per-member and per-org daily caps' "one open
  // interview at a time" rule.
  interviewSessions: defineTable({
    clerkOrgId: v.string(),
    userId: v.id("users"),
    processId: v.id("processes"),
    status: v.union(
      v.literal("issued"),
      v.literal("imported"),
      v.literal("expired"),
    ),
    issuedAt: v.number(),
    elevenlabsConversationId: v.optional(v.string()),
  })
    .index("by_clerkOrgId_and_userId_and_issuedAt", [
      "clerkOrgId",
      "userId",
      "issuedAt",
    ])
    .index("by_elevenlabsConversationId", ["elevenlabsConversationId"]),

  // One row while an answer's read-aloud audio is being generated, so parallel
  // requests on the same stream link can't each pay ElevenLabs. Deleted when
  // the audio is saved or generation fails; a row older than the TTS timeout
  // is treated as abandoned and re-taken.
  askSpeechClaims: defineTable({
    messageId: v.id("askMessages"),
    clerkOrgId: v.string(),
    claimedAt: v.number(),
  })
    .index("by_messageId", ["messageId"])
    .index("by_clerkOrgId", ["clerkOrgId"]),

  // A thumbs-down exchange the user chose to share with the Fabric team (D20).
  // A snapshot: no raw tool results, which never outlive the turn (FR-7.2).
  askSharedExchanges: defineTable({
    clerkOrgId: v.string(),
    userId: v.id("users"),
    threadId: v.id("askThreads"),
    messageId: v.id("askMessages"),
    question: v.string(),
    answer: v.string(),
    reasoning: v.array(v.string()),
    citations: v.array(
      v.object({
        source: v.string(),
        title: v.string(),
        citedText: v.optional(v.string()),
      }),
    ),
    toolCalls: v.array(askSharedToolCallValidator),
    // What the answer showed (D56): each component's kind and how many
    // references it held, never what it showed.
    displays: v.optional(v.array(v.object({ display: askDisplayKindValidator, count: v.number() }))),
    note: v.optional(v.string()),
    sharedAt: v.number(),
    // 90 days after sharing (D38).
    expiresAt: v.number(),
  })
    .index("by_threadId", ["threadId"])
    .index("by_messageId", ["messageId"])
    .index("by_clerkOrgId_and_userId", ["clerkOrgId", "userId"])
    .index("by_expiresAt", ["expiresAt"]),
});
