# AGENTS.md: Osakevahti

Portfolio tracker PWA (stock and fund values, OCR import, Cloudflare worker).

Shared rules for every coding agent in this repository (Claude Code, ChatGPT Codex, Kimi Code and others). They follow the same workflow as Teemu's FCC and Palkka repositories.

## Claude-led coordination and GitHub collaboration

Owner: Teemu (`naatti21`). **Claude** (Claude Code) leads planning, task routing, progress checks, merges and final reporting (Teemu 2026-12-23). **Codi**, the Codex role, reviews independently when its usage limit allows and takes tasks Claude or Teemu gives it. Teemu has final authority and can pause, redirect or cancel any task.

**GitHub is the durable, shared message board.** Issues hold assignments and decisions, pull requests hold code changes, reviews and CI results. Do not require Teemu to relay agent messages that can be recorded in the relevant issue/PR. Do not presume that a GitHub mention, an instruction file or a comment automatically wakes Claude, Codex or Kimi: start and connect those agents only through a supported integration or an explicit session.

### Roles and independence

| Participant | Responsibility | Branch |
| --- | --- | --- |
| **Claude Code** | Lead: owns scope, task routing, implementation, acceptance evidence and gated merges under step 6 | `claude/...` |
| **Codi / Codex** | Independent reviewer when its limit allows; graphics, mockups, video bug reports and delegated coding or tests. No merge or release authority. | `codex/...` |
| **Kimi Code** (optional) | Large bounded mechanical changes, migrations, tests, translations and source-backed tables; may require Teemu to start a local session | `kimi/...` |
| **Teemu** | Product decisions, sensitive approvals, stopping work and final say | — |

The change author cannot be the only reviewer of the same change. Claude's changes are reviewed by Codex; Codex and Kimi changes are reviewed by Claude. If no independent reviewer is available, for example because the Codex limit is full, mark review PENDING and ask Teemu whether to merge without it or wait. Never claim independent review when it did not occur. Keep the existing repository-specific tests, security and quality gates below.

### Saving usage limits

- Do the work in one session by default, because every subagent spends the same usage limit. Codex starts subagents only when the work is large and splits into clearly independent parts, and then with the smallest useful team. Claude starts them only when Teemu asks. Agents never edit the same files or share a writable branch.
- Gather review findings and push the fixes once per round, so that fewer reviews and CI runs are needed.
- Record who did what, the exact commit, tests actually run or skipped, and unresolved findings in the issue or PR. Never report a simulated role as an agent run.

### Issue-to-PR handoff protocol

1. **Claude scopes an issue** before work that another agent will do: desired outcome, links to project context, intended base branch, in-scope/out-of-scope paths, acceptance criteria, risk, verification commands, responsible agent, and current status (`BACKLOG / READY / IN PROGRESS / REVIEW / BLOCKED / DONE`). Claude's own work for Teemu needs only a PR.
2. **Claim ownership publicly** in an issue comment before editing a delegated task; other agents check the issue and open PRs first to avoid duplicate work. Independent agents use separate branches/worktrees. No simultaneous edits on one shared branch.
3. **Implementer opens a PR** against the correct base branch. PR body links `Closes #N` when appropriate and states scope, tests actually run, screenshots if UI, risks, and work left undone.
4. **Review and discussion stay on GitHub** in PR reviews/comments. Respond to findings with a fix or one reasoned response; if there is a dispute after one round, involve Teemu rather than looping. If a mention such as `@codex review` is used, verify that an actual review arrived.
5. **Claude tracks the outcome**: PR link, latest verified CI/test state, accepted or unresolved findings, and next owner/action. It never describes an unrun test as passing. Use `PROJECT_STATE.md` where present for durable project state, not as a chat log.
6. **Claude owns merge decisions and is the only agent authorized to perform a gated squash merge.** Teemu authorizes Claude to squash merge routine changes, including Claude's own work, after an agent who did not author the change has reviewed the final commit. Self-review never qualifies. Escalate major decisions, material risks and any separately required approvals to Teemu. Use the repository's authorized target branch. Before merging, verify an independent review of the exact current head (or Teemu's explicit yes for that PR to merge without one), no unresolved findings, all review threads addressed, required CI green, and project-specific tests, security, and approval gates satisfied. Any new push invalidates the previous review. If no CI applies to the change, passing documented local checks suffice; record the commands, results and tested commit in the PR. Never substitute local checks for a required CI job that is missing, pending or failing. If a required check or approval is missing, or Teemu says stop, do not merge. No direct pushes to protected/default/release branches, force-pushes to shared branches, deletion of others' branches, or unauthorized deployments. An instruction file does not grant GitHub permissions or production approval.

PRs, issues and review conversation are written in Finnish for Teemu. Preserve the project's existing code/UI language and local validation rules.

### Handoff when an agent cannot be started directly

Claude posts a complete issue comment and gives Teemu one copyable prompt with repository, base, issue URL, assigned agent, allowed files, acceptance checks and instruction to return a PR. GitHub comments are the shared record, **not** a guarantee that another agent has read them.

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
