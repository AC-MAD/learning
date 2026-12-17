# learning.chouifi.com – Business English Klausurtrainer

Installable PWA (no build step). Modes: Lernen, Üben (12 formats), Karten (SM-2), Brief (extra, not part of the exam), Probeklausur (60 min, 50 P.; definitions/cloze/letter are extras outside the exam), Frau Grüner Klausur (78 items, 50 P.), Schwächen.

## Deploy (GitHub Pages)
1. Create a repo, e.g. `AC-MAD/learning` (public). Do NOT use `klausurdrill` (different live product).
2. Upload everything in this folder to the repo root (`index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest`, `CNAME`, `.nojekyll`, `data/`, `icons/`).
3. Settings → Pages → Source: *Deploy from a branch* → `main` / root. Custom domain: `learning.chouifi.com` (the `CNAME` file already says so). Tick *Enforce HTTPS* once the certificate is ready.
4. DNS at the registrar for chouifi.com: `CNAME  learning  ->  ac-mad.github.io.`
5. Open https://learning.chouifi.com on the iPad → Share → Add to Home Screen.

## Content packs (drop-in JSON)
- `data/vocab.json`: `[{id,de,en:[...],set}]`
- `data/grammar.json`: `gap{id,s,a[],why,tag}`, `mc{id,s,o[],a,why,tag}`, `trans{id,de,en,tag}`, `transform{id,s,kw,a[],why,tag}`, `wordbank/verbbank{id,title,bank[],items[{s,a[]}]}`, `opt3/opt2{s,o[],a,why,tag}`, `missing{s,w,h}`
- `data/extra.json`: `defmatch{id,title,items[{t,d}]}`, `orgcloze{...}`, `letters{id,title,ad,pos,min,max,scaffold[]}`, `phrases{category:[...]}`
- `tools/build.js` regenerates `grammar.json` from `tools/supplement.json` plus the course data.
- Bump the cache name in `sw.js` (`lx-v2`) after changing data so devices refresh.
