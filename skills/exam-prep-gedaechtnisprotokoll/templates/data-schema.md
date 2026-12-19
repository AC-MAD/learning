# Data schema (data/<mode>.json)
item: { id, section, kind: "mc|gap|text|code|match|translate", q, answer | accept[] | gaps[[...]], rule, pts,
        origin: "protocol|source|vocablist|derived|invented|extra", src, keyBy, tags[] }
file: { title, minutes, total_pts, sections:[{id,name,pts}], items:[...], extras:[...], counts:{protocol,source,vocablist,derived,total} }
Invariant: sum(pts of sections) == total_pts == confirmed exam total. extras have pts 0 and never enter the mock.
State keys (localStorage): one per mode, e.g. `<name>_memorize_v1`, `<name>_tenses_v1`; settings key separate.
Service worker: cache `lx-vN`, network-first, bump N every deploy.
