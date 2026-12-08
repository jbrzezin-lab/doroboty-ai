import { ResponsivePanel } from "@/components/responsive-panel";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSelect } from "@/components/ui/form-select";
import { BackLink } from "@/components/back-link";
import { ProcessTimeline } from "@/components/process-timeline";
import { formatSalary, remoteLabels } from "@/features/jobs/presentation";
import { currentPerson, type Application } from "./model";
import { overdue, OWN_DECISION_QUESTION, type AssistantContact } from "./assistant-model";
import { usePrototype } from "./store";
import { Empty, Notice, PageTitle } from "./shell";

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("pl-PL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Warsaw",
      }).format(new Date(value))
    : "Nie ustalono";
function waitingSince(value: string | null, now: string) {
  if (!value) return "—";
  const hours = Math.max(0, Math.floor((Date.parse(now) - Date.parse(value)) / 3600000));
  return hours >= 24
    ? `${Math.floor(hours / 24)} ${Math.floor(hours / 24) === 1 ? "dzień" : "dni"} ${hours % 24} godz.`
    : `${hours} godz.`;
}
const statuses = [
  { value: "decision", label: "Wymaga decyzji" },
  { value: "overdue", label: "Po terminie" },
  { value: "waiting", label: "Czekamy na kandydata" },
  { value: "scheduled", label: "Termin umówiony" },
  { value: "all", label: "Wszystkie" },
];
const stateLabel = {
  decision: "Decyzja firmy",
  waiting: "Czekamy na kandydata",
  scheduled: "Termin uzgodniony w symulacji",
  closed: "Obsługa zakończona",
};
const owner = (contact: AssistantContact) =>
  contact.status === "closed"
    ? "Proces zakończony"
    : contact.status === "decision"
      ? "Rekruter / firma"
      : contact.status === "waiting"
        ? "Kandydat; asystent oczekuje"
        : "Asystent; dalsza koordynacja";
const nextAction = (contact: AssistantContact) =>
  contact.status === "closed"
    ? "Brak kolejnych działań asystenta."
    : contact.status === "decision"
      ? "Otwórz odpowiedź i odblokuj dalszy kontakt."
      : contact.status === "waiting"
        ? "Czekamy na odpowiedź, bez automatycznego odrzucenia."
        : "Brak obowiązkowej decyzji. Termin nie oznacza odbytej rozmowy.";

export function AssistantRules({ jobId }: { jobId: string }) {
  const { state, run } = usePrototype();
  const job = state.jobs.find((j) => j.id === jobId)!;
  const previous = state.assistantRules.find((r) => r.jobId === jobId);
  const [criteria, setCriteria] = useState(previous?.criteria ?? job.summary);
  const [terms, setTerms] = useState(
    previous?.terms ??
      `${formatSalary(job)}. ${remoteLabels[job.remoteStatus]}. ${job.locations.join(", ")}.`,
  );
  const [slots, setSlots] = useState(previous?.slots ?? "");
  const [autoInvite, setAutoInvite] = useState(previous?.autoInvite ?? false);
  const [message, setMessage] = useState("");
  function save(e: FormEvent) {
    e.preventDefault();
    if (run({ type: "assistant_rules", jobId, criteria, terms, slots, autoInvite }))
      setMessage(
        "Zatwierdzono nową wersję zasad. Istniejące kontakty zachowują kontekst, na którym oparto ich obsługę.",
      );
  }
  return (
    <section className="assistant-section" aria-labelledby="assistant-rules-title">
      <h2 id="assistant-rules-title">Asystent rekrutacji</h2>
      <p>
        Raz zatwierdzasz zasady dla tej oferty. Asystent zbiera informacje i koordynuje kontakt;
        decyzje niejasne wracają do firmy. To lokalna symulacja, bez modelu AI i wysyłki.
      </p>
      {previous && (
        <p className="assistant-meta">
          Wersja {previous.revision} · zatwierdzona {date(previous.approvedAt)}
        </p>
      )}
      <form onSubmit={save} className="assistant-form">
        <label className="field">
          <span>Wymagany zakres doświadczenia</span>
          <Textarea
            required
            maxLength={12000}
            value={criteria}
            onChange={(e) => setCriteria(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Zatwierdzone warunki do przekazania</span>
          <Textarea
            required
            maxLength={12000}
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Dostępne terminy firmy</span>
          <Textarea
            maxLength={2000}
            value={slots}
            onChange={(e) => setSlots(e.target.value)}
            placeholder="W prototypie wpisz przykładowe terminy. Nie ma integracji kalendarza."
          />
        </label>
        <label className="assistant-check">
          <Checkbox
            checked={autoInvite}
            onCheckedChange={(checked) => setAutoInvite(checked === true)}
          />
          <span>
            Pozwalam zapraszać i umawiać bez kolejnej zgody, gdy opis odpowiada kryteriom, kandydat
            potwierdzi zainteresowanie i warunki, a firma ma termin.
          </span>
        </label>
        <p>
          Niejasne doświadczenie, zmiana warunków i brak terminów wymagają decyzji. Brak odpowiedzi
          nie jest odmową. Opis doświadczenia nie potwierdza umiejętności.
        </p>
        <Button type="submit">Zatwierdź zasady asystenta</Button>
      </form>
      <p role="status">{message}</p>
      {previous && (
        <div className="assistant-demo">
          <p>
            Możesz dodać cztery jawne przykłady do tej oferty: standardowy kontakt, niejasne
            doświadczenie, zmianę warunków i brak odpowiedzi. To nowe dane demonstracyjne, nie
            historia case’u. Nie są ponownie dodawane do tej samej oferty.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              if (run({ type: "assistant_demo", jobId }))
                setMessage("Dodano brakujące przykłady. Otwórz kolejkę decyzji.");
            }}
          >
            Dodaj przykładowe kontakty
          </Button>{" "}
          <Link
            to={`/app/kandydaci?job=${encodeURIComponent(jobId)}`}
            className={buttonVariants({ variant: "outline" })}
          >
            Otwórz kolejkę tej oferty
          </Link>
        </div>
      )}
    </section>
  );
}

export function AssistantQueue() {
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const [params, setParams] = useSearchParams();
  const filter = statuses.some((x) => x.value === params.get("status"))
    ? params.get("status")!
    : "decision";
  const query = params.get("q") ?? "";
  const jobId = params.get("job") ?? "all";
  const sort = params.get("sort") ?? "oldest";
  const now = state.assistantNow ?? new Date().toISOString();
  const jobs = state.jobs.filter((j) => j.companyId === person.companyId);
  const applications = state.applications.filter((a) => a.companyId === person.companyId);
  const contacts = state.assistantContacts.filter((c) =>
    applications.some((a) => a.id === c.applicationId),
  );
  const late = contacts.filter((c) => overdue(c, now));
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next);
  };
  const filtered = applications
    .filter((a) => {
      const c = contacts.find((c) => c.applicationId === a.id);
      return (
        (jobId === "all" || a.jobId === jobId) &&
        `${a.candidateName} ${a.jobTitle} ${c?.reason ?? ""}`
          .toLocaleLowerCase("pl")
          .includes(query.toLocaleLowerCase("pl")) &&
        (filter === "all" || (c && (filter === "overdue" ? overdue(c, now) : c.status === filter)))
      );
    })
    .sort((a, b) => {
      const ca = contacts.find((c) => c.applicationId === a.id),
        cb = contacts.find((c) => c.applicationId === b.id);
      if (sort === "newest") return Date.parse(b.events[0].at) - Date.parse(a.events[0].at);
      const ta = sort === "due" ? ca?.dueAt : (ca?.raisedAt ?? ca?.lastContactAt);
      const tb = sort === "due" ? cb?.dueAt : (cb?.raisedAt ?? cb?.lastContactAt);
      return (ta ? Date.parse(ta) : Infinity) - (tb ? Date.parse(tb) : Infinity);
    });
  const returnTo = `/app/kandydaci${params.toString() ? `?${params}` : ""}`;
  return (
    <>
      <PageTitle
        action={
          <Link className={buttonVariants({ variant: "outline" })} to="/app/oferty">
            Zasady przy ofertach
          </Link>
        }
      >
        Kandydaci
      </PageTitle>
      <p>Kolejka decyzji: reaguj na blokady. Standardowe kontakty prowadzi asystent.</p>
      {state.assistantNow && (
        <div className="assistant-clock">
          <span>
            Zegar demonstracji: {date(now)}. Przykłady i odpowiedzi są przygotowane, nie ocenione
            przez AI.
          </span>
          <Button variant="outline" size="sm" onClick={() => run({ type: "assistant_clock" })}>
            Symuluj upływ 24 godzin
          </Button>
        </div>
      )}
      {late.length > 0 && (
        <div className="assistant-delay" role="status">
          <strong>
            {late.length} {late.length === 1 ? "sprawa" : "sprawy"} po ustalonym terminie firmy.
          </strong>
          <p>
            {late
              .map((c) => applications.find((a) => a.id === c.applicationId)?.candidateName)
              .join(", ")}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              const next = new URLSearchParams();
              next.set("status", "overdue");
              setParams(next);
            }}
          >
            Pokaż wszystkie opóźnione
          </Button>
        </div>
      )}
      <div className="assistant-filters" aria-label="Status kontaktu">
        {statuses.map((x) => (
          <Button
            key={x.value}
            variant={filter === x.value ? "default" : "outline"}
            aria-pressed={filter === x.value}
            onClick={() => set("status", x.value)}
          >
            {x.label}
          </Button>
        ))}
      </div>
      <div className="assistant-toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            set("q", String(new FormData(e.currentTarget).get("query") ?? "").trim());
          }}
        >
          <label className="field">
            <span>Osoba, oferta lub powód blokady</span>
            <Input key={query} name="query" defaultValue={query} />
          </label>
          <Button type="submit" variant="outline">
            Szukaj
          </Button>
        </form>
        <ResponsivePanel
          title="Oferta i kolejność"
          description="Wybierz rekrutację i kolejność kontaktów. Zmiany stosują się od razu."
          resultCount={filtered.length}
          resultLabel="kontaktów"
        >
          <div className="assistant-facets">
            <label className="field">
              <span>Oferta</span>
              <FormSelect
                value={jobId}
                onValueChange={(v) => set("job", v)}
                options={[
                  { value: "all", label: "Wszystkie oferty" },
                  ...jobs.map((j) => ({ value: j.id, label: j.title })),
                ]}
                ariaLabel="Filtr oferty"
              />
            </label>
            <label className="field">
              <span>Kolejność</span>
              <FormSelect
                value={sort}
                onValueChange={(v) => set("sort", v)}
                options={[
                  { value: "oldest", label: "Najdłużej czeka na działanie" },
                  { value: "due", label: "Najbliższy termin" },
                  { value: "newest", label: "Najnowsza aplikacja" },
                ]}
                ariaLabel="Sortowanie kontaktów"
              />
            </label>
          </div>
        </ResponsivePanel>
      </div>
      <div className="assistant-summary">
        <p>
          Widoczne: {filtered.length} z {applications.length} aplikacji. Nie wszystkie aplikacje
          mają uruchomioną obsługę asystenta.
        </p>
        <Button variant="ghost" onClick={() => setParams({ status: "all" })}>
          Wyczyść filtry i pokaż wszystkie
        </Button>
      </div>
      {!filtered.length && (
        <Empty>
          <h2>Brak spraw w tym widoku</h2>
          <p>
            Zmień filtry lub otwórz ofertę i skonfiguruj asystenta. Dotychczasowe aplikacje są
            dostępne w „Wszystkie”.
          </p>
        </Empty>
      )}
      <div className="assistant-list">
        {filtered.map((a) => {
          const c = contacts.find((c) => c.applicationId === a.id);
          return (
            <article
              className={`assistant-row ${c && overdue(c, now) ? "is-overdue" : ""}`}
              key={a.id}
            >
              <div>
                <span className="assistant-label">
                  {c ? stateLabel[c.status] : "Bez obsługi asystenta"}
                </span>
                <h2>
                  <Link to={`/app/kandydaci/${a.id}?return=${encodeURIComponent(returnTo)}`}>
                    {a.candidateName}
                  </Link>
                </h2>
                <p>{a.jobTitle}</p>
                <strong>{c?.reason ?? "Przejrzyj aplikację w dotychczasowym procesie."}</strong>
                <p>{c ? nextAction(c) : "Otwórz CV, odpowiedź i historię."}</p>
                <small>Po czyjej stronie: {c ? owner(c) : "Rekruter"}</small>
              </div>
              <div className="assistant-dates">
                <p>Aplikacja: {date(a.events[0].at)}</p>
                {c && (
                  <>
                    <p>Ostatni kontakt: {date(c.lastContactAt)}</p>
                    {c.raisedAt && (
                      <p>
                        Do decyzji od: {date(c.raisedAt)} · czeka {waitingSince(c.raisedAt, now)}
                      </p>
                    )}
                    <p>Ustalony termin firmy: {date(c.dueAt)}</p>
                    {overdue(c, now) && (
                      <strong className="assistant-late">
                        Po terminie: {waitingSince(c.dueAt, now)}
                      </strong>
                    )}
                  </>
                )}
              </div>
              <Link
                className={buttonVariants({
                  variant: c?.status === "decision" ? "default" : "outline",
                })}
                to={`/app/kandydaci/${a.id}?return=${encodeURIComponent(returnTo)}`}
              >
                {c?.status === "decision" ? "Podejmij decyzję" : "Zobacz aplikację"}
              </Link>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function AssistantCasePanel({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const [reply, setReply] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const c = state.assistantContacts.find((c) => c.applicationId === application.id);
  const raw = params.get("return") ?? "";
  const back =
    raw === "/app/kandydaci" || raw.startsWith("/app/kandydaci?") ? raw : "/app/kandydaci";
  if (!c) return null;
  const now = state.assistantNow ?? new Date().toISOString();
  // Present older demo saves with an explicit explanation without rewriting their sources.
  const explanation =
    c.uncertainty === "Nie wiadomo, czy zakres odpowiada wymaganiom tej roli. Asystent nie odrzuca."
      ? "Jan opisuje pomoc przy promptach, ale nie wskazuje własnej decyzji dotyczącej prowadzenia pilotażu ani sposobu oceny jego wyników. Te informacje nie zostały podane; nie oznacza to braku kompetencji."
      : c.uncertainty;
  const scopeExample = application.id.startsWith("assistant-") && application.id.endsWith("-scope");
  const topic = scopeExample
    ? "własną decyzję i odpowiedzialność w projekcie"
    : c.reason.toLocaleLowerCase("pl").includes("warunk")
      ? "warunki dalszej rozmowy"
      : "zainteresowanie rolą i dostępność";
  function decide(decision: "invite" | "reply") {
    if (run({ type: "assistant_resolve", applicationId: application.id, decision, reply }))
      navigate(back);
  }
  return (
    <section className="assistant-section" aria-labelledby="assistant-case-title">
      <BackLink to={back}>Wróć do kolejki z filtrami</BackLink>
      <h2 id="assistant-case-title">{c.reason}</h2>
      <p>
        {stateLabel[c.status]} · {owner(c)} · zasady v{c.rulesRevision}
      </p>
      {overdue(c, now) && <p className="assistant-late">Po terminie firmy: {date(c.dueAt)}</p>}
      <div className="assistant-case-grid">
        <div>
          <h3>1. Zadanie i zasady dla tego kontaktu</h3>
          <p>
            Asystent ma zebrać brakujące informacje, ustalić zainteresowanie rolą i warunki do
            rozmowy. Sprawy niejasne przekazuje firmie.
          </p>
          <p>
            <strong>Zatwierdzony zakres doświadczenia · wersja {c.rulesRevision}</strong>
            <br />
            {c.approvedContext.criteria}
          </p>
          <p>
            <strong>Warunki do przekazania</strong>
            <br />
            {c.approvedContext.terms}
          </p>
          <h3>2. Asystent dopytał o {topic}</h3>
          <p className="assistant-meta">
            {c.question.trim().endsWith("?")
              ? "Zapisane pytanie"
              : "Zapisany zakres kontaktu — starszy scenariusz"}
          </p>
          <blockquote>{c.question}</blockquote>
          {!c.question.trim().endsWith("?") && (
            <p className="assistant-meta">
              Nie zapisano dosłownej wiadomości. Pokazujemy zachowany zakres pytań, bez odtwarzania
              fikcyjnego cytatu.
            </p>
          )}
          <h3>3. Kandydat odpowiedział</h3>
          <blockquote>{c.reply}</blockquote>
          <div className="assistant-uncertainty">
            <h3>4. Dlaczego sprawa trafiła do firmy?</h3>
            <p>{explanation}</p>
            <p>
              <small>
                Przygotowane wyjaśnienie scenariusza, nie analiza AI zmienionych kryteriów. Brak
                informacji nie oznacza braku kompetencji.
              </small>
            </p>
          </div>
          {scopeExample && c.question !== OWN_DECISION_QUESTION && c.status === "decision" && (
            <div className="assistant-uncertainty">
              <h3>Proponowane kolejne dopytanie</h3>
              <p>{OWN_DECISION_QUESTION}</p>
              <p className="assistant-meta">
                Nie zostało zadane w zapisanym kontakcie. Może pomóc wyjaśnić własną
                odpowiedzialność; nie weryfikuje samodzielnie kompetencji.
              </p>
              <Button variant="outline" onClick={() => setReply(OWN_DECISION_QUESTION)}>
                Użyj pytania w dalszym kontakcie
              </Button>
            </div>
          )}
          <details>
            <summary>Porównaj z pierwotną aplikacją</summary>
            <blockquote>{application.answer}</blockquote>
          </details>
        </div>
        <div>
          <h3>5. Twoja decyzja i dalsze działanie</h3>
          <p>{nextAction(c)}</p>
          <p>
            Przekazano do decyzji: {date(c.raisedAt)}
            <br />
            Termin odpowiedzi firmy: {date(c.dueAt)}
          </p>
          {c.status === "decision" && (
            <>
              <label className="field">
                <span>Odpowiedź firmy do przekazania przez asystenta</span>
                <Textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  maxLength={12000}
                />
              </label>
              <div className="assistant-actions">
                <Button disabled={!reply.trim()} onClick={() => decide("reply")}>
                  Zatwierdź odpowiedź i oddaj kontakt
                </Button>
                <Button
                  variant="outline"
                  disabled={!c.approvedContext.slots}
                  onClick={() => decide("invite")}
                >
                  Dopuść rozmowę na zatwierdzonych warunkach
                </Button>
              </div>
              <p>
                <small>
                  Zmianę warunków przekaż w odpowiedzi. Dopuszczenie rozmowy nie zmienia warunków
                  ani nie potwierdza kompetencji.
                </small>
              </p>
            </>
          )}
        </div>
      </div>
      <details>
        <summary>Podstawy i historia kontaktu asystenta</summary>
        <h3>Źródło — przesłana odpowiedź</h3>
        <blockquote>{application.answer}</blockquote>
        <p>Pytanie: {c.question}</p>
        <ProcessTimeline
          items={c.history.map((e, i) => ({
            id: `assistant-${i}`,
            title: "Zdarzenie demonstracyjne",
            dateTime: e.at,
            content: e.note,
          }))}
        />
      </details>
      <Notice>
        Przygotowane dane i odpowiedzi. Brak wysyłki, autonomicznej oceny AI i wyników badania.
      </Notice>
    </section>
  );
}
