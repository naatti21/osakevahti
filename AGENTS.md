# AGENTS.md: Osakevahti

Portfolio tracker PWA (stock and fund values, OCR import, Cloudflare worker).

Shared rules for every coding agent in this repository (Claude Code, ChatGPT Codex, Kimi Code and others). They follow the same workflow as Teemu's FCC and Palkka repositories.

## Codi-led coordination and GitHub collaboration

Owner: Teemu (`naatti21`). **Codi** is the designated Codex coordination role: it leads planning, task routing, progress checks and final reporting. Codi is a role in a specifically started Codex session, **not** a separate always-on bot or GitHub identity. Teemu has final authority and can pause, redirect or cancel any task.

**GitHub is the durable, shared message board.** Issues hold assignments and decisions, pull requests hold code changes, reviews and CI results. Do not require Teemu to relay agent messages that can be recorded in the relevant issue/PR. Do not presume that a GitHub mention, an instruction file or a comment automatically wakes Claude, Codex or Kimi: start and connect those agents only through a supported integration or an explicit session.

### Roles and independence

| Participant | Responsibility | Branch |
| --- | --- | --- |
| **Codi** (designated Codex coordinator) | Owns scope, task routing, acceptance evidence and gated merge decisions; may implement and merge its own work after independent review under step 6 | `codex/codi-...` |
| **Codex implementer / tester** (separate task session when possible) | Targeted coding, tests, bug fixes, UI prototypes and repeatable verification | `codex/...` |
| **Claude Code** | Invited only: scoped implementer or independent reviewer. No standing assignment, leadership, merge, or release authority. | `claude/...` |
| **Kimi Code** (optional) | Large bounded mechanical changes, migrations, tests, translations and source-backed tables; may require Teemu to start a local session | `kimi/...` |
| **Teemu** | Product decisions, sensitive approvals, stopping work and final say | — |

The change author cannot be the only reviewer of the same change. A Codi/Codex implementation requires an independent reviewer in a separate session (Claude only by explicit invitation); if none is available, mark review PENDING and request Teemu's decision. Never claim independent review when it did not occur. Keep the existing repository-specific tests, security and quality gates below.

### Native Codex teamwork by default

- Codi leads as soon as the task starts. For substantive work with independent parts, Codi starts real native Codex subagents without waiting for Teemu to ask again. Start with the smallest useful team, typically two or three agents. Handle small, clearly contained tasks directly unless a required review or test gate calls for another agent.
- Split responsibilities deliberately: an implementer owns the change, a tester prepares checks and tests the resulting change, and an independent reviewer examines the final diff at the exact PR head. Run independent work in parallel (for example implementation and test design); run checks that depend on the diff after it exists. Do not assign multiple agents to edit the same files or share a writable branch.
- Use the named project roles where the current client actually loads them. Otherwise, use built-in native agents with explicit, separate tasks. If delegation is unavailable, state that plainly and leave required independent review pending. Never report a simulated role as an agent run. Claude joins only when explicitly invited and has no merge or release authority.
- Codi checks the evidence and records in the existing GitHub issue or PR who did what, the exact commit, tests actually run or skipped, and unresolved findings. This default does not expand permissions or replace any existing review, CI, merge, or release approval.

### Issue-to-PR handoff protocol

1. **Codi scopes an issue** before nontrivial work: desired outcome, links to project context, intended base branch, in-scope/out-of-scope paths, acceptance criteria, risk, verification commands, responsible agent, and current status (`BACKLOG / READY / IN PROGRESS / REVIEW / BLOCKED / DONE`).
2. **Claim ownership publicly** in an issue comment before editing; other agents check the issue and open PRs first to avoid duplicate work. Independent agents use separate branches/worktrees. No simultaneous edits on one shared branch.
3. **Implementer opens a PR** against the issue's correct base branch. PR body links `Closes #N` when appropriate and states scope, tests actually run, screenshots if UI, risks, and work left undone.
4. **Review and discussion stay on GitHub** in PR reviews/comments. Respond to findings with a fix or one reasoned response; if there is a dispute after one round, involve Teemu rather than looping. If a mention such as `@codex review` is used, verify that an actual review arrived.
5. **Codi tracks the outcome** in the issue: PR link, latest verified CI/test state, accepted or unresolved findings, and next owner/action. It never describes an unrun test as passing. Use `PROJECT_STATE.md` where present for durable project state, not as a chat log.
6. **Codi owns merge decisions and is the only agent authorized to perform a gated squash merge.** Teemu authorizes Codi to implement and squash merge routine changes, including Codi’s own work, after a separate agent who did not author the change approves the final commit. Self-review never qualifies. Escalate major decisions, material risks and any separately required approvals to Teemu. Use the repository's authorized target branch. Before merging, verify a genuinely independent review of the exact current head, no unresolved findings, all review threads addressed, required CI green, and project-specific tests, security, and approval gates satisfied. Any new push invalidates the previous review. If no CI applies to the change, passing documented local checks suffice without another exception from Teemu. Record the commands, results and tested commit in the PR. Never substitute local checks for a required CI job that is missing, pending or failing. If a distinct review, required check, or approval is missing, or Teemu says stop, do not merge. No direct pushes to protected/default/release branches, force-pushes to shared branches, deletion of others' branches, or unauthorized deployments. An instruction file does not grant GitHub permissions or production approval.

PRs, issues and review conversation are written in Finnish for Teemu. Preserve the project's existing code/UI language and local validation rules.

### Handoff when an agent cannot be started directly

Codi posts a complete issue comment and gives Teemu one copyable prompt with repository, base, issue URL, assigned agent, allowed files, acceptance checks and instruction to return a PR. Claude participates only when Teemu or Codi explicitly requests a scoped visit; starting it still requires a supported connection or session. GitHub comments are the shared record, **not** a guarantee that another agent has read them.

### Images and mockups

Mockups that are not shipped go in `docs/design/`. Keep images small (icons under 50 KB, illustrations under 300 KB).

## Codex skills

Repository skills for Codex are in `.agents/skills/`:

- `pr-review`: how to review a pull request here (P1/P2, suggestion blocks).
- `ui-mockup`: sketch or screenshot to a clickable HTML mockup at phone and desktop widths, before implementation.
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
