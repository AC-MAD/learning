# Runbook: new subject in 1:1 the same pipeline

## Checklist
- [ ] Protocol + source documents uploaded; exam spec confirmed by the student (minutes, points, aids, date/time)
- [ ] NotebookLM passes A/B/C done and diffed; counts equal the exam total
- [ ] Matching table complete; unresolved references listed
- [ ] Items labelled with origin/src/keyBy; counts per origin and section reported
- [ ] Memorize mode + drill; mock with EXACT protocol structure; Zusatz separated
- [ ] Repo created, PWA scaffold copied from AC-MAD/learning, sw cache named, ASSETS complete
- [ ] Local tests pass; push; live curl proof; SW version bumped
- [ ] Subdomain: ask Hamza to add the DNS record (never touch Namecheap/DNS ourselves); then set CNAME and enforce HTTPS
- [ ] Final report: commit hash, live proof, honest residuals

## Section plan for the site
Lernen (today card, countdown, entry cards) / Üben (drills by type) / Memorize-all / Probeklausur / Schwächen / Karten or concept cards / Spickzettel.

## Deployment / subdomain pattern
Repo `AC-MAD/<name>`, Pages main/root, `CNAME` = `<name>.chouifi.com`. DNS: CNAME `<name>` -> `ac-mad.github.io`, added by Hamza only.

## Report format
DONE / DOING / HAMZA-ONLY, with commit SHA, live proof and per-origin counts.
