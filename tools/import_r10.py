#!/usr/bin/env python3
"""R10 Frau Gruener pack (Gemini doc as text, tables in section B) -> data/gruener.json. python3 -I tools/import_r10.py r10.md"""
import re,json,sys
md=open(sys.argv[1],encoding='utf-8').read().split('\n')
def cl(s):
    s=s.replace('\\*','*').replace('\\_','_').replace('\\&','&').replace('\\[','[').replace('\\]',']').replace('\\#','#').replace('\\>','>').replace('\\<','<').replace('\\-','-')
    s=s.replace('\\','').replace('**','').replace('\u200b','')
    s=re.sub(r'_(?:\s*_)+','________',s)
    return re.sub(r'\s+',' ',s.replace('*','')).strip()
SEC={'G1':('Grammar · Put the verb in the correct form',5.0,0.5),'G2':('Grammar · Choose the right tense',2.5,0.5),'G3':('Grammar · Translate DE → EN (PP simple / progressive / past simple)',10.0,2.0),'G4':('Grammar · Complete the second sentence (bold word unchanged)',2.0,1.0),
 'V1':('Vocabulary · Fill the gaps with the words',4.5,0.5),'V2':('Vocabulary · Three options',2.5,0.5),'V3':('Vocabulary · Two alternatives',2.0,0.5),'V4':('Vocabulary · Missing letters',2.5,0.5),'V5':('Vocabulary · Fill the gaps with the verbs',5.0,1.0),'T1':('Direct vocabulary · DE → EN',14.0,0.5)}
banks={}
for l in md:
    m=re.match(r'^\*\*Word Bank.*?:\*\*\s*(.*)',l) or re.match(r'^\*\*Verbatim Protocol Word Bank:\*\*\s*(.*)',l)
    if m: pass
items=[]; cur=None
for i,l in enumerate(md):
    m=re.match(r'^### \*\*(G\d|V\d|T\d) ',l)
    if m: cur=m.group(1)
    if cur=='V1' and l.startswith('**Word Bank'): banks['V1']=[re.sub(r'\*|\(.*?\)','',x).replace('\\','').strip() for x in cl(l.split(':**',1)[1] if ':**' in l else l.split(':',1)[1]).split('·')]
    if cur=='V5' and l.startswith('**Verbatim Protocol Word Bank'): banks['V5']=[x.strip() for x in cl(l.split(':**',1)[1]).split(',')]
    if not re.match(r'^\|\s*\\\*\\\*FG-',l): continue
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    assert len(c)==5,(l[:80],len(c))
    iid=cl(c[0]); sec=iid.split('-')[1]; org='protocol' if 'PROTOCOL' in c[1] else 'derived'; raw_sol=c[3]; prompt=c[2]
    it={'id':iid,'sec':sec,'origin':org,'rule':cl(c[4]),'pts':SEC[sec][2]}
    if 'bank' in c[1].lower(): it['bankcue']=True
    sol_m=re.match(r'^\s*\\\*\\\*(.+?)\\\*\\\*\s*(?:\((.*)\))?\s*$',raw_sol); assert sol_m,raw_sol
    sol=cl(sol_m.group(1)); var=[cl(v) for v in re.split(r' / ',sol_m.group(2))] if sol_m.group(2) else []
    var=[v for v in var if v and not v.startswith("'")]
    if sec=='G2':
        mm=re.match(r'^(.*?_{3,}.*?)\s*a\.\s*(.+)$',cl(prompt)) or re.match(r'^(.*?)(a\. .+)$',cl(prompt))
        txt=cl(prompt); k=txt.index('a. '); it['prompt']=txt[:k].strip(); opts=[x.strip() for x in re.split(r' / (?=[abc]\. )',txt[k:])]
        it['opts']=[re.sub(r'^[abc]\. ','',o) for o in opts]; it['sol']=re.sub(r'^[abc]\. ','',sol); it['acc']=[it['sol']]
    elif sec in('V2','V3'):
        txt=cl(prompt); mo=re.search(r'\*\*(.+?)\*\*',prompt.replace('\\*','*'))
        raw=prompt.replace('\\*','*'); mo=re.search(r'\*\*(.+?)\*\*',raw); opts=[x.strip() for x in mo.group(1).split(' / ')]
        it['prompt']=cl(raw.replace(mo.group(0),'_____')); it['opts']=opts; it['sol']=sol; it['acc']=[sol]
    elif sec=='G4':
        r0=prompt.replace('\\*','*').replace('\\','').replace('\u200b',''); b=re.search(r'Bold word:\s*\*\*(\w+)\*\*',r0); it['bold']=b.group(1)
        it['prompt']=cl(r0.replace(b.group(0),'\n[Schlüsselwort: '+b.group(1)+']\n').replace('\n','  ⏎  ')).replace(' ⏎ ',' | ').replace('⏎','|'); it['sol']=sol; it['acc']=[sol]+var
    elif sec=='T1':
        it['de']=cl(prompt); it['prompt']=it['de']; mm=re.match(r'^(.*?)\s*\((.+)\)$',sol)
        it['sol']=mm.group(1) if mm else sol; it['acc']=[it['sol']]+([mm.group(2)] if mm else [])+var
    elif sec=='V4':
        r0=prompt.replace('\\','').replace('*','')
        it['prompt']=re.sub(r'(?:_\s*)+',lambda m:' '+' '.join('_'*m.group(0).count('_'))+' ',r0).replace('  ',' ').strip(); it['prompt']=re.sub(r'\s+',' ',it['prompt']); it['sol']=sol; it['acc']=[sol]+var
    else:
        it['prompt']=cl(prompt); it['sol']=sol; it['acc']=[sol]+var
    items.append(it)
tot=sum(i['pts'] for i in items)
cnt={s:sum(1 for i in items if i['sec']==s) for s in SEC}
print(len(items),tot,cnt,sum(1 for i in items if i['origin']=='protocol'))
assert len(items)==78 and abs(tot-50)<1e-9
sections=[{'id':k,'title':v[0],'pts':v[1],'n':cnt[k],'each':v[2],'bank':banks.get(k)} for k,v in SEC.items()]
json.dump({'schema':'1.1.1','mode':'frau_gruener_klausur','source':'R10_Frau_Gruener_Memorize_All_Solutions_Pack (Gemini)','sections':sections,'items':items},open('data/gruener.json','w'),ensure_ascii=False,indent=1)
