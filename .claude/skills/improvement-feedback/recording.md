# Recording Owner feedback

Shared by `/improvement-feedback` and `/improvement-proposal` (harvest, revise). Policy: ADR 0025. Records reach `main` only this way.

## 1. Write the entry

From a fresh branch `improvement-feedback/<proposal-pr>-<YYYYMMDDHHMM>` on `origin/main`:

- `docs/improvements/log.md`: insert below `<!-- entries below -->` (newest first), in the format at the top of that file. **Owner** is the owner's words verbatim (trimmed, quoted); for a merge without words write `merged without comment`.
- `docs/improvements/lessons.md`: distill the Lesson.
  - Ask: what would the owner say again about a *different* proposal? That is a Lesson. Taste about this one PR only ("button a bit smaller") is not: write `none`.
  - Wanted or Avoid, one line, bold rule first, then the reason in the owner's terms and `(#<pr>)`.
  - Merge with an overlapping Lesson instead of adding one; a Lesson the owner now contradicts is rewritten or removed. Keep it under ~25 lines of rules.
- Nothing else. The gate refuses any file outside `docs/improvements/`.

## 2. Land it

```sh
git add docs/improvements && devbox run -- git commit -m "docs: record owner feedback on #<pr>"
devbox run -- git push -u origin <branch>
gh label create improvement-feedback --color ededed 2>/dev/null || true
gh pr create --label improvement-feedback --title "docs: record owner feedback on #<pr>" --body "<entry and lesson, verbatim>. Record per ADR 0025; merged by the gate."
timeout 900 gh pr checks <record-pr> --watch --interval 20
devbox run -- pnpm renovate:merge-gate <record-pr>   # exit 0 merged, 1 refused, 2 gh failed
```

- `mergeable` not computed yet: wait a minute, retry once.
- Refused for any other reason, or checks red: leave the record PR open, say so (it is the owner's to merge). Never work around the gate; never `gh pr merge`.
- Two records at once conflict on `log.md`: rebase the later branch on `origin/main`, re-insert the entry, push, re-run the gate.
