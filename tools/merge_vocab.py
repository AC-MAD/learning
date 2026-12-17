#!/usr/bin/env python3
"""Merge an external vocab list into data/inbox.json (deduplicated against ALL existing decks).
Usage: python3 -I tools/merge_vocab.py incoming.json [--apply]
incoming: list of {de, en (str or list), rank?, source?, exam_eligible?}  (rank 1 = most important)
Dedup key: normalised first English form. Existing entries keep their id/flags; new ones are added
as prov:true (hidden from mocks, shown only if 'Provisorische Karten' is on) unless exam_eligible is explicit.
Prints before / added / skipped / after counts."""
import json,re,sys
def nz(s): return re.sub(r'\s+',' ',re.sub(r"[^a-z0-9 ]",'',re.sub(r'^(to|a|an|the) ','',s.lower().strip()))).strip()
def load(p):
    d=json.load(open(p)); return d if isinstance(d,list) else d.get('vocab',[])
files=['data/vocab.json','data/c1.json']; r2=json.load(open('data/r2.json'))
have={}
for f in files:
    for v in load(f): have[nz(v['en'][0] if isinstance(v['en'],list) else v['en'])]=v
for v in r2['vocab']: have[nz(v['en'][0] if isinstance(v['en'],list) else v['en'])]=v
try: inbox=json.load(open('data/inbox.json'))
except Exception: inbox=[]
for v in inbox: have[nz(v['en'][0])]=v
before=len(have); inc=json.load(open(sys.argv[1])); add=skip=0
for i,v in enumerate(inc):
    en=v['en'] if isinstance(v['en'],list) else [x.strip() for x in v['en'].split('|')]
    k=nz(en[0])
    if not k or not v.get('de'): skip+=1; continue
    if k in have:
        skip+=1; ex=have[k]
        if v.get('rank') and 'rank' not in ex: ex['rank']=v['rank']
        continue
    e={'id':'nb_%04d'%(len(inbox)+1),'de':v['de'],'en':en,'prov':v.get('exam_eligible') is not True,'exam_eligible':v.get('exam_eligible',True),'rank':v.get('rank',9999),'src':v.get('source','notebooklm')}
    inbox.append(e); have[k]=e; add+=1
print(f'before={before} added={add} skipped_dupes={skip} after={len(have)}')
if '--apply' in sys.argv: json.dump(inbox,open('data/inbox.json','w'),ensure_ascii=False,indent=1)
