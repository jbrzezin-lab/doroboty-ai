import { describe, it, expect } from "vitest";
import { initialState, transition, stateSchema } from "./model";
import { overdue } from "./assistant-model";
const now = "2026-11-15T11:00:00.000Z";
function configured(autoInvite = true, slots = "Wtorek 10:00 — przykładowy termin") {
  let s = transition(initialState(), { type: "select_person", id: "employer-brightlabs" });
  s = transition(
    s,
    {
      type: "assistant_rules",
      jobId: s.jobs[0].id,
      criteria: "Samodzielna ocena pilotażu",
      terms: "Warunki oferty zatwierdzone",
      slots,
      autoInvite,
    },
    now,
  );
  return s;
}
function demo() {
  const s = configured();
  return transition(s, { type: "assistant_demo", jobId: s.jobs[0].id }, now);
}
describe("assistant boundaries and persistent state", () => {
  it("reads legacy saves and preserves unknown prior sources as application snapshots", () => {
    const raw = JSON.parse(JSON.stringify(initialState()));
    delete raw.assistantRules;
    delete raw.assistantContacts;
    delete raw.assistantNow;
    expect(stateSchema.parse(raw).assistantContacts).toEqual([]);
    const original = initialState().applications[0];
    expect(demo().applications[0]).toEqual(original);
  });
  it("requires employer ownership, approved rules and does not duplicate demo applications", () => {
    const s = initialState();
    expect(() => transition(s, { type: "assistant_demo", jobId: s.jobs[0].id }, now)).toThrow(
      "pracodawcy",
    );
    const owned = transition(s, { type: "select_person", id: "employer-brightlabs" });
    expect(() => transition(owned, { type: "assistant_demo", jobId: s.jobs[0].id }, now)).toThrow(
      "zasady",
    );
    const d = demo();
    expect(transition(d, { type: "assistant_demo", jobId: d.jobs[0].id }, now)).toEqual(d);
    const other = transition(d, { type: "select_person", id: "employer-northstar" });
    expect(() =>
      transition(
        other,
        {
          type: "assistant_resolve",
          applicationId: d.assistantContacts[1].applicationId,
          decision: "invite",
          reply: "",
        },
        now,
      ),
    ).toThrow("własnej firmy");
    expect(() =>
      transition(
        other,
        {
          type: "assistant_rules",
          jobId: d.jobs[0].id,
          criteria: "Test",
          terms: "Test",
          slots: "",
          autoInvite: true,
        },
        now,
      ),
    ).toThrow("własnej firmy");
  });
  it("does not treat no response as late and separates deadlines from elapsed contact time", () => {
    const d = demo();
    expect(d.assistantContacts.filter((c) => overdue(c, d.assistantNow!))).toHaveLength(1);
    const next = transition(d, { type: "assistant_clock" }, now);
    expect(next.assistantContacts.filter((c) => overdue(c, next.assistantNow!))).toHaveLength(2);
    expect(next.assistantContacts.find((c) => c.status === "waiting")?.dueAt).toBeNull();
  });
  it("resolves a block without changing application stage/CV and persists approved context", () => {
    let d = demo();
    const c = d.assistantContacts.find((c) => c.status === "decision")!;
    const before = structuredClone(d.applications.find((a) => a.id === c.applicationId));
    d = transition(
      d,
      {
        type: "assistant_rules",
        jobId: d.jobs[0].id,
        criteria: "Zmienione wymagania",
        terms: "Nowe warunki",
        slots: "Inny termin",
        autoInvite: false,
      },
      now,
    );
    expect(d.assistantContacts[0].approvedContext.terms).toBe("Warunki oferty zatwierdzone");
    d = transition(
      d,
      {
        type: "assistant_resolve",
        applicationId: c.applicationId,
        decision: "reply",
        reply: "Potrzebujemy doprecyzowania zakresu.",
      },
      now,
    );
    expect(d.applications.find((a) => a.id === c.applicationId)).toEqual(before);
    expect(d.assistantContacts.find((x) => x.applicationId === c.applicationId)?.dueAt).toBeNull();
    expect(stateSchema.parse(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it("does not schedule without permission or slots, rejects broken imports and clears terminal blocks", () => {
    for (const s of [configured(false), configured(true, "")]) {
      const d = transition(s, { type: "assistant_demo", jobId: s.jobs[0].id }, now);
      expect(d.assistantContacts[0].status).toBe("decision");
    }
    let d = demo();
    const c = d.assistantContacts.find((c) => c.status === "decision")!;
    expect(() =>
      transition(
        d,
        {
          type: "assistant_resolve",
          applicationId: c.applicationId,
          decision: "reply",
          reply: " ",
        },
        now,
      ),
    ).toThrow();
    const broken = structuredClone(d);
    broken.assistantContacts[0].applicationId = "absent";
    expect(() => stateSchema.parse(broken)).toThrow();
    d = transition(
      d,
      {
        type: "stage",
        applicationId: c.applicationId,
        stage: "rejected",
        note: "Decyzja człowieka",
      },
      now,
    );
    expect(d.assistantContacts.find((x) => x.applicationId === c.applicationId)?.status).toBe(
      "closed",
    );
  });
});
