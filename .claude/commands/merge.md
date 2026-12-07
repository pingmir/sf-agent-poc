---
description: Review PR status and squash merge after approval
---
1. Run gh pr view and gh pr checks for the current branch. Report status and review comments.
2. Wait for my OK.
3. After approval: gh pr merge --squash --delete-branch, then git checkout main and git pull.