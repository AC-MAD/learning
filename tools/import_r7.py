#!/usr/bin/env python3
"""R7 ranked tiers (Gemini doc as text) -> rank/tier flags on existing decks + new entries in data/inbox.json.
python3 -I tools/import_r7.py r7.md [--apply]"""
import json,re,sys
md=open(sys.argv[1],encoding='utf-8').read()
def nz(s):
    s=re.sub(r'\((ae|be)[^)]*\)','',s.lower()); s=re.sub(r'^(to|a|an|the) ','',s.strip()); return re.sub(r'[^a-z0-9 ]','',s).strip()
rows=[]
for l in md.split('\n'):
    m=re.match(r'^\|\s*(\d+)\s*\|(.+)$',l)
    if m:
        c=[x.strip() for x in l.strip().strip('|').split('|')]
        if len(c)>=6 and c[0].isdigit(): rows.append((int(c[0]),c[1],c[2],c[3]))
assert len(rows)==230 and [r[0] for r in rows]==list(range(1,231)),len(rows)
t3=md[md.index('# **4. TIER 3'):md.index('# **5.')]
block=set()
for l in t3.split('\n'):
    if l.startswith('  - ') and ':**' in l: block|={nz(x) for x in l.split(':**',1)[1].split(',') if x.strip()}
    elif l and not l.startswith(('#','All ','  -')): block|={nz(x.replace('\\','')) for x in l.split(',') if x.strip()}
block.discard('')
files={'data/vocab.json':None,'data/c1.json':None,'data/r2.json':None}
for f in files: files[f]=json.load(open(f))
def items(f):
    d=files[f]; return d['vocab'] if isinstance(d,dict) else d
bank={}
for f in files:
    for v in items(f): bank.setdefault(nz(v['en'][0]),[]).append(v)
before=sum(len(items(f)) for f in files)
try: inbox=json.load(open('data/inbox.json'))
except Exception: inbox=[]
before+=len(inbox); have={nz(v['en'][0]):v for v in inbox}
matched=added=0
for rank,de,en,topic in rows:
    k=nz(en.split(',')[0].split('/')[0])
    tier=1 if rank<=110 else 2
    if k in bank:
        for v in bank[k]: v.update(rank=rank,tier=tier,exam_eligible=True); v.pop('prov',None)
        matched+=1
    elif k in have: have[k].update(rank=rank,tier=tier)
    else:
        e={'id':'r7_%03d'%rank,'de':de,'en':[x.strip() for x in en.split('|')],'set':95,'rank':rank,'tier':tier,'exam_eligible':True,'topic':topic}
        inbox.append(e); have[k]=e; added+=1
blocked=0
for k,vs in bank.items():
    if k in block:
        for v in vs:
            if v.get('rank') is None: v['exam_eligible']=False; v['tier']=3; blocked+=1
for v in inbox:
    if nz(v['en'][0]) in block and v.get('tier') not in (1,2): v['exam_eligible']=False
allv=[v for f in files for v in items(f)]+inbox
elig=[v for v in allv if v.get('exam_eligible')!=False and not v.get('prov')]
print(dict(before=before,matched_existing=matched,added_new=added,tier3_blocked_existing=blocked,after=len(allv),
  tier1=sum(1 for v in allv if v.get('tier')==1),tier2=sum(1 for v in allv if v.get('tier')==2),active_exam_eligible=len(elig),default_visible_ranked=sum(1 for v in elig if v.get('tier') in(1,2)),block_terms=len(block)))
if '--apply' in sys.argv:
    for f,d in files.items(): json.dump(d,open(f,'w'),ensure_ascii=False,indent=1)
    json.dump(inbox,open('data/inbox.json','w'),ensure_ascii=False,indent=1)
