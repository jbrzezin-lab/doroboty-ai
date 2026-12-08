# Local readiness repairs

Slug: `local-readiness-repairs`
Created: 2026-11-20

## Goal

Restore the local quality gate and verify the synthetic-data demonstrator without changing product behavior.

## Context

The user approved formatting repairs, complete local checks and browser journeys, followed by an updated readiness report. Preserve pre-existing assistant changes. Hosting and acceptable data loss remain unconfirmed.

## Plan

- [x] Review repository instructions, scripts and known failures.
- [x] Normalize line endings and enforce stable checkout bytes.
- [x] Run formatting, reference integrity, lint, types, unit, packet, build and browser checks.
- [x] Review changes and refresh the readiness report.

## Acceptance Criteria

- Existing application behavior and source data remain unchanged.
- Immutable design kit matches its existing manifest without changing expected hashes.
- Full quality gate is executed; any environment limitation is stated.
- Browser coverage includes recruitment, assistant, persistence/recovery, narrow screens and keyboard use.
- FEATURES.md is reviewed; no behavior change is intended.

## Files / Areas

Formatting, checkout attributes, generated-report formatting exclusion, docs/production-readiness.html.

## Risks

Windows autocrlf changes reference/CSV bytes. Restore canonical LF only when independently validated; never weaken integrity checks.

## Handoff Notes

Local verification completed. No deployment, dependency installation or changes to authentication are authorized by this package.

## Verification result

- `PLAYWRIGHT_CHANNEL=msedge npm run check` (PowerShell environment variable): exit 0 on 2026-11-20, Node 24.22.3.
- Formatting, all 67 design reference hashes, six reference renderer tests, lint, types, 32 application unit tests, 120-row baseline packet and production build passed.
- All 36 existing browser tests passed against `http://127.0.0.1:3106` using installed Microsoft Edge: recruitment flow, assistant at 1280/390 px, reload, validated imports, reset, corrupt/denied storage, keyboard, axe scans and narrow layouts.
- Initial sandbox attempt could not launch Edge. The completed gate ran with explicit permission outside the sandbox. No browser or dependency was installed. Default CI still uses Playwright Chromium; optional `PLAYWRIGHT_CHANNEL` selects an installed browser locally.
- Canonical LF bytes restored only after matching the existing kit manifest; no expected hash was changed. `.gitattributes` prevents checkout conversion. The report is excluded from Prettier because its renderer owns serialization.
- Separate review: `git diff --check` passed; source differences beyond the pre-existing assistant work are restricted to verification configuration/documentation and line endings. FEATURES.md reviewed; no product behavior changes, no register update needed.
- Build retains its existing bundle-size and upstream annotation warnings. They do not fail the gate; this work does not establish performance under real traffic.
- Hosting, acceptable loss of browser-local data, ownership and release/rollback decisions remain open. No commit, merge, publication or production verification.
