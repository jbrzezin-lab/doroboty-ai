import { z } from "zod";
import type { State } from "./model";

const key = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/);
const text = z.string().trim().min(1).max(12000);
export const OWN_DECISION_QUESTION =
  "Opisz jedną decyzję, którą podjąłeś osobiście w tym projekcie: co wybrałeś, dlaczego i po czym poznaliście rezultat?";
export const assistantRulesSchema = z.object({
  jobId: key,
  criteria: text,
  terms: text,
  slots: z.string().trim().max(2000),
  autoInvite: z.boolean(),
  approvedAt: z.iso.datetime(),
  revision: z.number().int().positive(),
});
export const assistantContactSchema = z.object({
  applicationId: key,
  rulesRevision: z.number().int().positive(),
  status: z.enum(["decision", "waiting", "scheduled", "closed"]),
  reason: text,
  question: text,
  reply: text,
  uncertainty: text,
  lastContactAt: z.iso.datetime(),
  raisedAt: z.iso.datetime().nullable(),
  dueAt: z.iso.datetime().nullable(),
  history: z
    .array(z.object({ at: z.iso.datetime(), note: text }))
    .min(1)
    .max(50),
  approvedContext: z.object({ criteria: text, terms: text, slots: z.string().max(2000) }),
});
export type AssistantContact = z.infer<typeof assistantContactSchema>;
export type AssistantRules = z.infer<typeof assistantRulesSchema>;
export type AssistantAction =
  | {
      type: "assistant_rules";
      jobId: string;
      criteria: string;
      terms: string;
      slots: string;
      autoInvite: boolean;
    }
  | { type: "assistant_demo"; jobId: string }
  | { type: "assistant_clock" }
  | {
      type: "assistant_resolve";
      applicationId: string;
      decision: "invite" | "reply";
      reply: string;
    };

export function overdue(c: AssistantContact, now: string) {
  return c.status === "decision" && c.dueAt !== null && Date.parse(c.dueAt) < Date.parse(now);
}
export function assistantTransition(s: State, action: AssistantAction, now: string) {
  const actor = s.people.find((p) => p.id === s.activePersonId);
  if (actor?.role !== "employer") throw new Error("Wybierz profil pracodawcy.");
  const ownJob = (id: string) => {
    const job = s.jobs.find((j) => j.id === id && j.companyId === actor.companyId);
    if (!job) throw new Error("Wybierz ofertę własnej firmy.");
    return job;
  };
  if (action.type === "assistant_rules") {
    ownJob(action.jobId);
    const before = s.assistantRules.find((r) => r.jobId === action.jobId);
    const rules = assistantRulesSchema.parse({
      ...action,
      approvedAt: now,
      revision: (before?.revision ?? 0) + 1,
    });
    s.assistantRules = s.assistantRules.filter((r) => r.jobId !== action.jobId);
    s.assistantRules.push(rules);
  } else if (action.type === "assistant_demo") {
    const job = ownJob(action.jobId);
    const rules = s.assistantRules.find((r) => r.jobId === job.id);
    if (!rules) throw new Error("Najpierw zatwierdź zasady asystenta przy ofercie.");
    const clock = s.assistantNow ?? "2026-11-15T11:00:00.000Z";
    s.assistantNow = clock;
    const at = (hours: number) => new Date(Date.parse(clock) + hours * 3600000).toISOString();
    const examples = [
      {
        key: "standard",
        name: "Marta Nowak",
        status: "scheduled",
        basis:
          "Samodzielnie przygotowałam kryteria oceny odpowiedzi i porównanie z obsługą ręczną; integrację wykonał inny zespół.",
        reply:
          "Interesuje mnie rola. Akceptuję przedstawione warunki i jeden z terminów. Mogę zacząć za miesiąc.",
        reason: "Termin uzgodniony przez asystenta",
        gap: "Jakość pracy niepotwierdzona; opis nie jest testem kompetencji.",
        offset: -3,
        due: null,
      },
      {
        key: "scope",
        name: "Jan Lis",
        status: "decision",
        basis:
          "Wdrożyliśmy asystenta i usprawniliśmy obsługę. Brałem udział w testowaniu promptów.",
        reply: "Projekt prowadził inny zespół. Pomagałem przy promptach. Warunki mi odpowiadają.",
        reason: "Niejasny własny zakres doświadczenia",
        gap: "Jan opisuje pomoc przy promptach, ale nie wskazuje własnej decyzji dotyczącej prowadzenia pilotażu ani sposobu oceny jego wyników. Te informacje nie zostały podane; nie oznacza to braku kompetencji.",
        offset: -50,
        due: -24,
      },
      {
        key: "terms",
        name: "Alicja Wójcik",
        status: "decision",
        basis:
          "Prowadziłam pilotaż i ocenę wyników. Dokumenty klienta są poufne, mogę omówić decyzje.",
        reply:
          "Chcę porozmawiać, ale proponuję inne warunki niż w ogłoszeniu. Czy firma może je zmienić?",
        reason: "Kandydatka proponuje zmianę warunków",
        gap: "Asystent nie negocjuje i nie obiecuje zmiany warunków.",
        offset: -4,
        due: 4,
      },
      {
        key: "waiting",
        name: "Ola Maj",
        status: "waiting",
        basis: "Odpowiadałam za sposób oceny odpowiedzi w pilotażu AI.",
        reply: "Brak odpowiedzi w przygotowanym scenariuszu.",
        reason: "Czekamy na odpowiedź kandydata",
        gap: "Brak odpowiedzi nie oznacza odmowy. Nie ustalono terminu odpowiedzi firmy.",
        offset: -72,
        due: null,
      },
    ] as const;
    for (const example of examples) {
      const id = `assistant-${job.id}-${example.key}`;
      if (s.applications.some((a) => a.id === id)) continue;
      const candidateId = `demo-${job.id}-${example.key}`;
      s.people.push({
        id: candidateId,
        role: "candidate",
        name: example.name,
        headline: "Profil demonstracyjny asystenta",
        bio: "Syntetyczna osoba do sprawdzenia flow.",
        location: "Polska",
        cv: `${example.name} — profil demonstracyjny. ${example.basis}`,
        exampleScore: 0,
        exampleSummary: "Dane demonstracyjne; bez oceny modelu.",
      });
      s.applications.push({
        id,
        candidateId,
        jobId: job.id,
        companyId: job.companyId,
        jobTitle: job.title,
        candidateName: example.name,
        cv: `${example.name} — profil demonstracyjny. ${example.basis}`,
        answer: example.basis,
        sourceNotes: "",
        generatedAnswer: "",
        score: 0,
        summary: "Przygotowany scenariusz; nie wynik modelu AI.",
        stage: "submitted",
        events: [
          {
            stage: "submitted",
            at: at(example.offset - 24),
            note: "Dodano jawny przykład asystenta.",
          },
        ],
      });
      const standardBlocked = example.status === "scheduled" && (!rules.autoInvite || !rules.slots);
      s.assistantContacts.push(
        assistantContactSchema.parse({
          applicationId: id,
          rulesRevision: rules.revision,
          status: standardBlocked ? "decision" : example.status,
          reason: standardBlocked
            ? "Brak upoważnienia lub terminów do automatycznej rozmowy"
            : example.reason,
          question:
            example.key === "scope"
              ? OWN_DECISION_QUESTION
              : example.key === "terms"
                ? "Czy interesuje Cię przedstawiona rola i akceptujesz jej warunki? Czy możesz bez poufnych danych opisać własną decyzję w projekcie i rezultat?"
                : "Czy interesuje Cię przedstawiona rola, akceptujesz podane warunki i kiedy możesz zacząć? Który z zatwierdzonych terminów rozmowy Ci odpowiada?",
          reply: example.reply,
          uncertainty: example.gap,
          lastContactAt: at(example.offset),
          raisedAt: example.status === "decision" || standardBlocked ? at(example.offset) : null,
          dueAt: example.due === null ? null : at(example.due),
          approvedContext: { criteria: rules.criteria, terms: rules.terms, slots: rules.slots },
          history: [
            {
              at: at(example.offset),
              note: "Odtworzono przygotowany przykład kontaktu. Nie wysłano wiadomości ani nie oceniano aplikacji przez AI.",
            },
          ],
        }),
      );
    }
  } else if (action.type === "assistant_clock") {
    if (!s.assistantNow) throw new Error("Najpierw dodaj scenariusz demonstracyjny.");
    s.assistantNow = new Date(Date.parse(s.assistantNow) + 86400000).toISOString();
  } else {
    const app = s.applications.find((a) => a.id === action.applicationId);
    if (!app) throw new Error("Nie znaleziono aplikacji.");
    ownJob(app.jobId);
    if (["rejected", "withdrawn", "hired"].includes(app.stage))
      throw new Error("Proces tej aplikacji jest zakończony.");
    const contact = s.assistantContacts.find((c) => c.applicationId === app.id);
    if (!contact || contact.status !== "decision") throw new Error("Ta sprawa nie wymaga decyzji.");
    if (contact.history.length >= 50) throw new Error("Historia kontaktu jest pełna.");
    const clock = s.assistantNow ?? now;
    const reply =
      action.decision === "invite"
        ? "Firma dopuszcza rozmowę. Asystent uzgadnia termin w symulacji; rozmowa nie została odbyta."
        : text.parse(action.reply);
    if (action.decision === "invite" && !contact.approvedContext.slots)
      throw new Error("Brak zatwierdzonych terminów dla tego kontaktu.");
    contact.status = action.decision === "invite" ? "scheduled" : "waiting";
    contact.history.push({ at: clock, note: reply });
    contact.lastContactAt = clock;
    contact.raisedAt = null;
    contact.dueAt = null;
    contact.reason =
      action.decision === "invite"
        ? "Termin uzgodniony w symulacji"
        : "Czekamy na odpowiedź kandydata";
  }
}
