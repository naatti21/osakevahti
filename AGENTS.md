# AGENTS.md: Osakevahti

Portfolio tracker PWA (stock and fund values, OCR import, Cloudflare worker).

Shared rules for every coding agent in this repository (Claude Code, ChatGPT Codex, Kimi Code and others). They follow the same workflow as Teemu's FCC and Palkka repositories.

## How we work together

The owner is Teemu (`naatti21`). Agents collaborate through GitHub pull requests so that he does not have to relay messages.

1. **Author** (usually Claude; Codex or Kimi for delegated work and graphics) works on a branch (`claude/...`, `codex/...`, `kimi/...`), opens a pull request against `main` and describes what changed, why, how it was tested and which widths were checked.
2. **Reviewer** (usually Codex; Claude reviews Codex's pull requests) reviews the pull request using the guidelines below and the `pr-review` skill.
3. The author answers every review comment: fixes it and pushes, or replies once with the reason it should stay as it is. If no review starts within a few minutes, comment `@codex review` on the pull request.
4. **Claude merges** (squash) once Codex's latest review on the current head has no open findings, every review thread is answered and CI is green. Teemu can stop any merge by saying so in the pull request or thread.

No agent pushes straight to `main`, force-pushes shared branches or deletes others' branches. Codex and Kimi do not merge Claude's pull requests; Claude merges theirs only after reviewing them. If the author and reviewer disagree after one round, leave the thread open and let Teemu decide.

Teemu writes Finnish. Write pull request descriptions, issues and review comments in Finnish.

## Who does what

Claude is the lead and planner. Codex and Kimi are Claude's assistants, and each gets the kind of work it is best at. Teemu owns the project, can reassign any task and has the final word.

| Agent | Role | Gets this kind of work | Branch |
| --- | --- | --- | --- |
| **Claude** (Claude Code) | Lead, planner, main implementer | Plans and splits the work, writes the issues for others, implements core features and tests, reviews the assistants' pull requests, merges, checks every surface with screenshots | `claude/...` |
| **Codex** (ChatGPT Codex, GPT-6.3 Astra) | Reviewer and visual assistant | Reviews every pull request (Review guidelines below); images and graphics (icons, illustrations, empty-state art); UI and chart mockups before a UI change; Teemu's screen recordings to bug reports; small fixes found in review | `codex/...` |
| **Kimi** (Kimi Code CLI, Moonshot) | Bulk and long-context assistant | Well-defined, mechanical work over many files: test coverage for existing code, repetitive refactors, translations and UI text passes, data and research tables with a source for every value, documentation; a second-opinion review when Claude asks for one | `kimi/...` |

The author never reviews its own pull request. Codex and Kimi do not merge; Claude merges their pull requests only after reviewing them against this file.

### How Claude delegates

Claude hands work over in writing on GitHub, so nobody has to relay messages and every task has a record:

1. **Issue first.** Claude opens an issue with the goal, the files to touch, what not to touch, acceptance criteria and the checks to run, and labels it `agent:codex` or `agent:kimi`.
2. **Codex** is started by a comment that mentions `@codex` with the task (for example `@codex make the empty-state illustration described in this issue`), on the issue or on a pull request. `@codex review` asks for a review. Codex answers on GitHub and opens a `codex/...` pull request.
3. **Kimi** has no GitHub bot. Teemu starts Kimi Code on his PC with the prompt Claude gives him (below); Kimi reads this file, works on a `kimi/...` branch and opens a pull request that says `Closes #12`.
4. The assistant's pull request goes through the normal loop: review, answer every comment, CI green, Claude merges.

What Claude can and cannot do: Claude can write issues, labels and `@codex` comments, review and merge. Claude cannot start a Kimi session, see the assistants' own chats or order another service directly.

### Ready-to-copy prompt for Teemu

Whenever a task needs an agent Claude cannot start itself (Kimi always; Codex when an `@codex` comment gets no answer within a few minutes, or the task needs the Codex app, such as image generation from Teemu's own sketch), Claude gives Teemu, in the same reply:

- **who** gets it, in one line (for example "Anna tämä Kimi Codelle Majakka-reposta" or "Anna tämä Codexille, repo osakevahti"), and
- **one copyable block** that works on its own: the repository and base branch, the issue link, the goal, the files to touch and not to touch, the acceptance criteria, the checks to run and "open a pull request against <base> that says Closes #N, and follow AGENTS.md".

Teemu only pastes the block. When the pull request appears, Claude reviews it as usual.

### Images and mockups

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
