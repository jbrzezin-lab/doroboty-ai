# Recruiting assistant integration

## Intent

Integrate the accepted week-3 interaction flow into the employer workspace using the immutable Poster People reference and existing React/Base UI components. The standalone HTML remains a sketch, not the application's theme.

## Acceptance

- Employer candidates route starts with decision cases; query, status, job and sort survive return navigation.
- Cases show owner, reason, next action, submitted/contact/raised/due timestamps. Missing deadlines are not overdue.
- Application detail provides candidate reply, approved role context, evidence and decision together; original application snapshots and stage history stay intact.
- Job editor provides versioned assistant rules. Only the owning employer can configure, simulate or resolve cases. Synthetic demo setup is explicit and repeat-safe.
- Rules and contact state participate in validated export/import/reset and browser-local persistence; old version-1 saves remain readable.
- No network messages, AI assessment or automatic rejection. Invitation/booking is separate from an actually held interview.
- Reuse host primitives/tokens, record layout and local typography. Keep kit files unchanged. Verify keyboard, narrow/wide, empty/recovery and long text states.

## Validation record

Implemented in the existing React workspace. Technical tests do not validate recruiter effectiveness or repeat purchase.

### Executed

- TypeScript typecheck and production build passed.
- Unit suite: 6 files, 32 tests passed, including assistant ownership, rule snapshots, legacy imports, idempotent demo, deadline and terminal-stage behavior.
- Browser suite: all 36 tests passed using the already installed Microsoft Edge executable through a temporary Playwright config; no browser installation. The default configured Chromium headless binary is not provisioned here.
- New desktop/mobile journeys cover approval, synthetic setup, scoped queue, overdue transition, reply resolution, preserved URL filters, reload persistence, overflow and axe scan.
- Manual in-app verification at 1280 and 390 CSS px: configured rules, generated explicit demo, resolved Jan's case, returned with the offer filter, reloaded, checked mobile filter Escape/focus restoration and visible deadline transition. Queue and case fit the measured mobile viewport. Evidence: recruiting-assistant/queue-desktop.png and queue-mobile.png.
- Separate review pass: checked company scoping, no free-text logging, immutable applications, no real outbound request, old-save defaults, snapshot retention on rule edits and terminal-case closure. No commit, merge or deployment.

### Gate limitations

- Attempted ./scripts/verify: Git Bash could not initialize its Windows namespace inside the sandbox. Its equivalent npm run check was executed directly.
- Repository-wide format:check stopped on 141 untouched pre-existing files (Windows line endings). Changed files were formatted separately.
- design-system:check failed byte hashes on CRLF differences; independent read-only hash comparison found 31 raw matches, 36 CRLF-only differences and zero other differences across all 67 reference files. The immutable kit was not modified or rehashed.
- verify:packet failed its existing CRLF/LF byte comparison in the baseline CSV. Source baseline files were not edited.
- Reference catalog server was started on 8952, but the browser could not reach it in this environment. Visual review used local documentation/reference anatomy and the running app; no claim that live side-by-side reference verification passed.

### Scope and host adaptations

The queue is a host composition using current controls, local Geist Serif, paper/white/ink/pink roles and responsive filters. ResponsivePanel gains an optional resultLabel (existing default remains unchanged) so the new dialog says contacts rather than offers. Workspace mobile navigation and account header now use named semantic landmarks; the new axe journey exposed the previous unlandmarked header.

Synthetic setup is opt-in at an approved own-company offer. It never changes existing applications. Rule changes affect future contacts; old contacts retain their approved context. The demo clock is shared across this local scenario and is explicitly labelled. No competency assessment or future case-release dataset is generated.

## Review feedback — explicit reasoning (2026-11-20)

The project owner could not understand the generic uncertainty label while walking through Jan's example. This is owner review feedback, not an independent recruiter study. The panel now presents the actual approved criterion, immutable application fragment, candidate reply and missing information together. The prepared example explanation is marked as such and does not pretend to dynamically assess edited criteria. Legacy demo saves show the clarified explanation without modifying submitted material. Added browser assertions for visible explanation; execution status recorded separately after checks.

### Context continuity review (2026-11-20)

The owner reported losing context of the delegated task. Reordered the case around its approved context, recorded question and reply, escalation explanation and decision. Original application moved to an optional comparison. Old records preserve their recorded scope; no invented transcript or claim of AI execution. New synthetic records include exact prepared questions.

### Question/answer wording (2026-11-20)

Use explicit assistant-topic → recorded question → candidate reply wording. New scope demos ask about an individual decision, reasoning and result. Existing replies remain tied to their original recorded question; the stronger question is proposed as an unsent follow-up with an explicit human action to copy it into the draft. No retrospective transcript rewrite or competency guarantee.
