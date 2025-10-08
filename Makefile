# Simple publishing helpers for robowars

.PHONY: setup-remote publish status

# One-time: set SSH remote to your repo and ensure branch name is main
setup-remote:
	@git remote remove origin 2>/dev/null || true
	@git remote add origin git@github.com:tonyjoyk/robowars.git
	@git branch -M main
	@echo "Remote set to git@github.com:tonyjoyk/robowars.git and branch is main"

# Commit all changes and push to GitHub
publish:
	@git add -A
	@commit_msg="chore: update $$(date -u +'%Y-%m-%d %H:%M:%S UTC')"; \
	git commit -m "$$commit_msg" || echo "Nothing to commit"; \
	git push -u origin main

# Quick status
status:
	@git status -sb


