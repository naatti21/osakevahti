# AGENTS.md: Osakevahti

Portfolio tracker PWA (stock and fund values, OCR import, Cloudflare worker).

Shared rules for every coding agent in this repository (Claude Code, ChatGPT Codex and others). They follow the same workflow as Teemu's FCC and Palkka repositories.

## How we work together

The owner is Teemu (`naatti21`). Agents collaborate through GitHub pull requests so that he does not have to relay messages.

1. **Author** (usually Claude; Codex for delegated work and graphics) works on a branch (`claude/...`, `codex/...`), opens a pull request against `main` and describes what changed, why, how it was tested and which widths were checked.
2. **Reviewer** (usually Codex; Claude reviews Codex's pull requests) reviews the pull request using the guidelines below and the `pr-review` skill.
3. The author answers every review comment: fixes it and pushes, or replies once with the reason it should stay as it is. If no review starts within a few minutes, comment `@codex review` on the pull request.
4. **Claude merges** (squash) once Codex's latest review on the current head has no open findings, every review thread is answered and CI is green. Teemu can stop any merge by saying so in the pull request or thread.

No agent pushes straight to `main`, force-pushes shared branches or deletes others' branches. Codex does not merge Claude's pull requests; Claude merges Codex's only after reviewing them. If the author and reviewer disagree after one round, leave the thread open and let Teemu decide.

Teemu writes Finnish. Write pull request descriptions, issues and review comments in Finnish.

## Who does what

- **Claude: lead and implementation.** Plans the work, writes code and tests, opens pull requests, fixes review comments and checks each change with screenshots. Claude decides which subtasks to hand to Codex.
- **Codex: assistant.** Reviews every pull request; makes images and graphics (icons, illustrations, UI mockups); turns Teemu's screen recordings into bug reports; takes subtasks Claude or Teemu delegates to it. Codex opens its own pull request only for delegated work or graphics, and Claude reviews those.

Mockups that are not shipped go in `docs/design/`. Keep images small (icons under 50 KB, illustrations under 300 KB).

## Codex skills

Repository skills for Codex are in `.agents/skills/`:

- `pr-review`: how to review a pull request here (P1/P2, suggestion blocks).
- `ui-mockup`: sketch or screenshot to a clickable HTML mockup at phone and desktop widths, before Claude implements it.
- `video-bug-report`: Teemu's screen recording to a GitHub issue with steps to reproduce.

## Tests

Run what your change touches before asking for review, and list the results in the pull request:

```
npm install --no-audit --no-fund   # no lockfile in the repo, same as CI
npx playwright test --grep-invert @ocr-stress   # npm test, same as quality.yml
```

## UI rule

The phone is the main surface: check 360 and 390 px, and that the desktop browser (1280 px) still looks sensible. Attach screenshots to UI pull requests.

## Review guidelines

Reviewers: flag these as P1 (must fix before merge):

- Wrong money: portfolio values, NAV, currency conversion or returns that change without a test.
- A price or NAV source that is guessed, or a fetch that breaks the offline app when the source is down.
- Real portfolio data (holdings, account numbers, screenshots of a bank) in the repo, tests or images.
- Secrets (API keys, tokens, passwords) in the repo, or personal data in code, tests, logs or screenshots.
- A test that was removed, skipped or weakened to get green.
- A UI change that breaks the 360–390 px phone layout (overflow, overlapping text, unreachable controls) or was not checked there.
- A pull request into `main` from an agent that changes deploy or publish workflows without saying so.

Flag as P2 (worth fixing, not blocking): unclear UI text, missing tests for new logic, dead code, docs that no longer match behaviour.

Do not comment on formatting or style that the surrounding code already uses.
