@echo off
rem JellyReel: one-time setup for this repository folder.
rem  - uses the hooks in .githooks (automatic release tags)
rem  - makes "git push" also send new release tags
git config core.hooksPath .githooks
git config push.followTags true
echo JellyReel git setup done. From now on: update CHANGELOG.md, commit, push.
