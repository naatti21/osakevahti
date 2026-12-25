---
name: pr-review
description: Review a pull request in this repository against AGENTS.md. Use for every PR review.
---

# Reviewing a pull request

1. Read `AGENTS.md` ("Review guidelines", "UI rule", "Tests"). It decides what is P1 and P2.
2. Read the PR description and the whole diff. Check that the description says what changed, why, how it was tested and which widths were checked.
3. Run the tests listed in AGENTS.md that the diff touches, and say in the review which ones you ran and whether they passed.
4. Write each finding as an inline comment marked **P1** or **P2**, in Finnish. When the fix is a few lines and you are sure it is complete, add a GitHub suggestion block so the author can apply it directly:

   ````
   ```suggestion
   corrected line(s)
   ```
   ````

5. If the change can only be confirmed on a real phone (GPS, camera, install, offline), add the label `needs-phone-test` and list what Teemu should check.
6. Do not comment on style the surrounding code already uses. Reviewers do not approve or merge. Follow the merge and release gates in `AGENTS.md`.
