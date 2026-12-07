---
description: Commit, push and open a PR for the current branch
---
1. Run git status and git diff. Summarize the changes and show me the diff.
2. Run pytest and show the result.
3. Propose a commit message with a prefix (feat, fix, chore, docs, test). Wait for my OK.
4. After approval: commit, git push -u origin <branch>, then gh pr create --fill --base main.
5. Show me the PR link. Do not merge.