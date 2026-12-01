import { describe, expect, test } from "vitest";
import { isWithinTimeBudget } from "./aiProvider";
import {
  buildEvidenceAIRequest,
  buildEvidenceUserContent,
  changeText,
  checkQuote,
  composeProposedChange,
  EVIDENCE_MAX_RETRIES,
  EVIDENCE_MAX_TOKENS,
  EVIDENCE_PROMPT_VERSION,
  isEvidencePromptVersion,
  EVIDENCE_RESPONSE_SCHEMA,
  EVIDENCE_TIMEOUT_MS,
  normalizeEvidenceRecommendations,
  prepareEvidenceTranscripts,
  quoteSourceFor,
  type RawEvidenceConversation,
} from "./recommendationEvidenceStage";
import { RECOMMENDATIONS_MAX_ASKS } from "./recommendationStage";

const interview: RawEvidenceConversation = {
  inputMode: "agent",
  contributorName: "Michael Lee",
  transcript: [
    { role: "ai", content: "Hi Michael Lee. So offers interrupt your day — is that fair?" },
    { role: "user", content: "Yep, sounds good." },
    {
      role: "user",
      content:
        "I think the issue I'm trying to solve is that, um, it interrupts my day. Sometimes they forget to add the CV.",
    },
    { role: "ai", content: "That's really helpful, Michael." },
    { role: "user", content: "  " },
  ],
};

const recording: RawEvidenceConversation = {
  inputMode: "voiceRecord",
  contributorName: "Sara Khan",
  transcript: [
    { role: "user", content: "We re-key every invoice into Oracle by hand.", speakerId: "s0", speakerName: "Sara Khan" },
    { role: "user", content: "Sara, it takes us a whole morning each week.", speakerId: "s1", speakerName: "Speaker 2" },
  ],
  speakerLabels: [{ speakerId: "s0", displayName: "Sara Khan" }],
};

describe("prepareEvidenceTranscripts", () => {
  test("labels speakers by role, numbers them in a recording, and removes names", () => {
    const [first, second] = prepareEvidenceTranscripts([interview, recording]);
    expect(first.position).toBe(1);
    expect(first.lines.map((line) => line.label)).toEqual([
      "Interviewer",
      "Contributor",
      "Contributor",
      "Interviewer",
    ]);
    expect(first.lines[0].text).toBe("Hi [name]. So offers interrupt your day — is that fair?");
    expect(first.lines[3].text).toBe("That's really helpful, [name].");
    expect(second.position).toBe(2);
    expect(second.lines.map((line) => line.label)).toEqual(["Speaker 1", "Speaker 2"]);
    expect(second.lines[1].text).toBe("[name], it takes us a whole morning each week.");
  });

  test("does not treat a diarisation placeholder as a name", () => {
    const [contribution] = prepareEvidenceTranscripts([
      {
        inputMode: "audioUpload",
        contributorName: "Ana",
        transcript: [
          { role: "user", content: "The Speaker list is wrong.", speakerName: "Speaker 1" },
        ],
      },
    ]);
    expect(contribution.lines[0].text).toBe("The Speaker list is wrong.");
  });

  test("leaves whole transcripts out once the budget is spent", () => {
    const long = (name: string): RawEvidenceConversation => ({
      contributorName: name,
      transcript: [{ role: "user", content: "x".repeat(600) }],
    });
    const out = prepareEvidenceTranscripts([long("A1"), long("B1"), long("C1")], 1_300);
    expect(out.map((c) => c.leftOut)).toEqual([false, false, true]);
    expect(out[2].lines).toEqual([]);
  });
});

describe("checkQuote", () => {
  const source = quoteSourceFor(prepareEvidenceTranscripts([interview, recording]));

  test("accepts a contributor's exact words, whatever contribution is cited", () => {
    expect(checkQuote("it interrupts my day", source)).toBe("verified");
    expect(checkQuote("We re-key every invoice into Oracle by hand.", source)).toBe("verified");
  });

  test("tolerates case, spacing, curly quotes and skipped words", () => {
    expect(checkQuote("I think the issue I’m trying to solve is  that", source)).toBe("verified");
    expect(checkQuote("the issue I'm trying to solve ... forget to add the CV", source)).toBe(
      "verified",
    );
  });

  test("checks against the text with names removed", () => {
    expect(checkQuote("[name], it takes us a whole morning each week.", source)).toBe("verified");
  });

  test("rejects the interviewer's words and words nobody said", () => {
    expect(checkQuote("So offers interrupt your day", source)).toBe("interviewer");
    expect(checkQuote("Approvals take three weeks", source)).toBe("not_found");
    expect(checkQuote("it interrupts my day and costs hours", source)).toBe("not_found");
    expect(checkQuote("", source)).toBe("not_found");
  });

  test("marks a short affirmation as weak", () => {
    expect(checkQuote("Yep, sounds good.", source)).toBe("weak");
  });
});

const contributions = prepareEvidenceTranscripts([interview, recording]);

const wellFormed = {
  title: "Agree fixed review windows for offers",
  problem: "Offers arrive at unpredictable times and interrupt the reviewer.",
  evidence: [{ contribution: 1, quote: "it interrupts my day" }],
  cause: "There is no agreed turnaround that would allow batching.",
  causeBasis: "reported",
  peopleChange: "Compensation and Talent Acquisition agree a turnaround.",
  systemChange: "none",
  aiChange: "None.",
  intervention: "role_or_policy",
  supportingInterventions: ["standardise", "role_or_policy", "made_up"],
  nodeIds: ["review", "unknown-step"],
  firstStep: "The two leads meet once and agree the slots.",
  successMeasure: "Offers answered inside the turnaround.",
  frequency: "daily",
  openQuestions: ["What turnaround does Talent Acquisition need?"],
  risks: ["Candidates wait longer"],
  previousRecommendationId: "",
};

describe("normalizeEvidenceRecommendations", () => {
  test("keeps a grounded recommendation in the stored shape", () => {
    const result = normalizeEvidenceRecommendations(
      { recommendations: [wellFormed], questionsForNextInterview: ["How many offers a week?", ""] },
      ["review"],
      contributions,
    );
    expect(result.recommendations).toHaveLength(1);
    const [rec] = result.recommendations;
    expect(rec.proposedChange).toBe(
      "People: Compensation and Talent Acquisition agree a turnaround.",
    );
    expect(rec.changes).toEqual({
      people: "Compensation and Talent Acquisition agree a turnaround.",
      system: "",
      ai: "",
    });
    expect(rec.nodeIds).toEqual(["review"]);
    expect(rec.supportingInterventions).toEqual(["standardise"]);
    expect(rec.pilot).toEqual({
      what: "The two leads meet once and agree the slots.",
      measure: "Offers answered inside the turnaround.",
    });
    expect(rec.previousRecommendationId).toBeUndefined();
    expect(rec.evidence[0].verdict).toBe("verified");
    expect(result.questionsForNextInterview).toEqual(["How many offers a week?"]);
    expect(result.gate).toMatchObject({ proposed: 1, quotesChecked: 1, quotesVerified: 1 });
  });

  test("drops a recommendation with no quote that checks out", () => {
    const result = normalizeEvidenceRecommendations(
      {
        recommendations: [
          { ...wellFormed, evidence: [] },
          { ...wellFormed, evidence: [{ contribution: 1, quote: "So offers interrupt your day" }] },
          { ...wellFormed, evidence: [{ contribution: 1, quote: "Yep, sounds good." }] },
          { ...wellFormed, evidence: [{ contribution: 1, quote: "Approvals take three weeks" }] },
        ],
        questionsForNextInterview: [],
      },
      ["review"],
      contributions,
    );
    expect(result.recommendations).toHaveLength(0);
    expect(result.gate).toMatchObject({
      proposed: 4,
      droppedNoEvidence: 4,
      quotesChecked: 3,
      quotesFromInterviewer: 1,
      quotesWeak: 1,
      quotesNotFound: 1,
    });
  });

  test("keeps one weak quote beside a verified one", () => {
    const result = normalizeEvidenceRecommendations(
      {
        recommendations: [
          {
            ...wellFormed,
            evidence: [
              { contribution: 1, quote: "Yep, sounds good." },
              { contribution: 1, quote: "Sometimes they forget to add the CV." },
            ],
          },
        ],
        questionsForNextInterview: [],
      },
      ["review"],
      contributions,
    );
    expect(result.recommendations[0].evidence.map((q) => q.verdict)).toEqual(["weak", "verified"]);
  });

  test("keeps a grounded recommendation no step fits, and counts it", () => {
    const result = normalizeEvidenceRecommendations(
      { recommendations: [{ ...wellFormed, nodeIds: ["nope"] }], questionsForNextInterview: [] },
      ["review"],
      contributions,
    );
    expect(result.recommendations[0].nodeIds).toEqual([]);
    expect(result.gate.withoutStep).toBe(1);
  });

  test("drops a recommendation with no change or an unknown kind", () => {
    const result = normalizeEvidenceRecommendations(
      {
        recommendations: [
          { ...wellFormed, peopleChange: "none", systemChange: "", aiChange: "N/A" },
          { ...wellFormed, intervention: "magic" },
          { ...wellFormed, title: "" },
        ],
        questionsForNextInterview: [],
      },
      ["review"],
      contributions,
    );
    expect(result.recommendations).toHaveLength(0);
    expect(result.gate.droppedMalformed).toBe(3);
  });

  test("reads lists sent as JSON strings and caps the list at five", () => {
    const result = normalizeEvidenceRecommendations(
      {
        recommendations: JSON.stringify(Array.from({ length: 7 }, () => wellFormed)),
        questionsForNextInterview: JSON.stringify(["Who signs off?"]),
      },
      ["review"],
      contributions,
    );
    expect(result.recommendations).toHaveLength(5);
    expect(result.questionsForNextInterview).toEqual(["Who signs off?"]);
  });

  test("keeps a technical tag only when a systems or AI part makes it", () => {
    const tagged = { ...wellFormed, supportingInterventions: ["integration", "workflow", "training"] };
    const [peopleOnly] = normalizeEvidenceRecommendations(
      { recommendations: [tagged], questionsForNextInterview: [] },
      ["review"],
      contributions,
    ).recommendations;
    expect(peopleOnly.supportingInterventions).toEqual(["training"]);

    const [withSystem] = normalizeEvidenceRecommendations(
      {
        recommendations: [{ ...tagged, systemChange: "Route offers through a Power Automate flow." }],
        questionsForNextInterview: [],
      },
      ["review"],
      contributions,
    ).recommendations;
    expect(withSystem.supportingInterventions).toEqual(["integration", "workflow", "training"]);
  });

  test("zero recommendations is an answer, not a failure", () => {
    const result = normalizeEvidenceRecommendations(
      { recommendations: [], questionsForNextInterview: ["What happens when the CV is missing?"] },
      ["review"],
      contributions,
    );
    expect(result.recommendations).toEqual([]);
    expect(result.gate.proposed).toBe(0);
  });
});

describe("changeText", () => {
  test("reads an explained 'none' as no change, and keeps a real change", () => {
    for (const none of [
      "none",
      "None.",
      "N/A",
      "not applicable",
      "None required beyond the existing Zendesk reseller assist status.",
      "None needed",
      "None — Zendesk already does this.",
      "None: the team already has a template",
      "  ",
    ]) {
      expect(changeText(none)).toBe("");
    }
    expect(changeText("None of the forms are digital; move them into SharePoint.")).toBe(
      "None of the forms are digital; move them into SharePoint.",
    );
    expect(changeText("Save a Zendesk macro.")).toBe("Save a Zendesk macro.");
  });
});

describe("isEvidencePromptVersion", () => {
  test("matches every revision of the evidence stage, and nothing else", () => {
    expect(isEvidencePromptVersion(EVIDENCE_PROMPT_VERSION)).toBe(true);
    expect(isEvidencePromptVersion("recommendations-v11-evidence-2026-11-30")).toBe(true);
    expect(isEvidencePromptVersion("recommendations-v10-2026-10-26")).toBe(false);
  });
});

describe("composeProposedChange", () => {
  test("labels each part that changes", () => {
    expect(composeProposedChange({ people: "Agree slots.", system: "", ai: "Draft replies." })).toBe(
      "People: Agree slots.\nAI: Draft replies.",
    );
  });
});

describe("evidence request", () => {
  test("fits its time budget, and its retries fit one action", () => {
    expect(isWithinTimeBudget(EVIDENCE_MAX_TOKENS, EVIDENCE_TIMEOUT_MS)).toBe(true);
    expect(
      RECOMMENDATIONS_MAX_ASKS * (1 + EVIDENCE_MAX_RETRIES) * EVIDENCE_TIMEOUT_MS,
    ).toBeLessThanOrEqual(600_000);
  });

  test("the schema is strict: every object closed, every field required", () => {
    const visit = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const schema = node as Record<string, unknown>;
      if (schema.type === "object") {
        expect(schema.additionalProperties).toBe(false);
        expect([...(schema.required as string[])].sort()).toEqual(
          Object.keys(schema.properties as object).sort(),
        );
        for (const child of Object.values(schema.properties as object)) visit(child);
      }
      if (schema.type === "array") visit(schema.items);
    };
    visit(EVIDENCE_RESPONSE_SCHEMA);
    expect(buildEvidenceAIRequest("{}").tool.strict).toBe(true);
  });

  test("sends transcripts inside the untrusted-evidence boundary, without names", () => {
    const user = buildEvidenceUserContent({
      processName: "Offer Approval",
      contributions,
      flow: { nodes: [], edges: [], contexts: [], current: [], dismissed: [] },
    });
    const parsed = JSON.parse(user) as { untrustedEvidence: Record<string, string> };
    expect(parsed.untrustedEvidence.process).toBe("Offer Approval");
    expect(parsed.untrustedEvidence.transcripts).toContain("### Contribution 2 (Conv. 2), recording");
    expect(parsed.untrustedEvidence.transcripts).toContain("Contributor: Yep, sounds good.");
    expect(user).not.toMatch(/Michael|Sara Khan/);
  });
});
