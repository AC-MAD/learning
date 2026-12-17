# Builds data/r2.json from the parsed Gemini R2 packs B (contextual vocab) and D (3 mocks), after key validation.
import json,re,sys
G='/tmp/claude-0/s/435368162346/scratchpad/gem/'
B=json.load(open(G+'b_parsed.json')); M=json.load(open(G+'mocks_parsed.json'))
def tag(t):
    return 'so_far' if re.search(r'so far|up to now|this year|this month|this quarter|how many|times|time this',t,re.I) else 'pp_prog' if re.search(r'\b(since|for)\b|how long|all morning|all afternoon|straight hours',t,re.I) else 'pp_simple' if re.search(r'\bago\b|last |yesterday|in 20\d\d|when',t,re.I) else 'tenses'
def optag(o,topic=''):
    return 'discreet' if 'discreet' in o else 'spelling' if topic and re.search(r'principal|stationary|practice|economic|complement|ensure|personnel|affect',topic+' '.join(o),re.I) else 'vocab'
spc=lambda s: re.sub(r'___(?=[A-Za-z€])','___ ',s)
out={'gap':[],'mc':[],'trans':[],'transform':[],'wordbank':[],'opt3':[],'opt2':[],'missing':[],'verbbank':[],'vocab':[],'mocks':[]}
# ---- pack B ----
for s in B['wb']:
    t=re.sub(r'\s*-\s*$','',s['items'][0]['s']).strip(); s['items'][0]['s']=t; out['wordbank'].append(s)
for i in B['o3']: out['opt3'].append({'id':i['id'],'s':i['s'].replace('\\_\\_\\_','___'),'o':i['o'],'a':i['a'],'why':i['why'],'tag':optag(i['o'])})
for i in B['o2']:
    if i['id']=='cv-2o-010': continue   # raise/rise: both acceptable (AmE raise / BrE rise) -> ambiguous, dropped
    a=i['a']; why=i['why']
    if i['id']=='cv-2o-013': a='personnel'; why='Personnel files = HR records on employees. (Gemini key said "personal"; corrected.) Personal = private.'
    out['opt2'].append({'id':i['id'],'s':i['s'].replace('\\_\\_\\_','___'),'o':i['o'],'a':a,'why':why,'tag':optag(i['o'],i['topic'])})
for i in B['ml']:
    mask=i['mask']; w=i['w']
    out['missing'].append({'s':i['s_raw'].replace('\\_','_'),'w':w,'h':i['def'][:90]})
for v in B['vb']:
    for it in v['items']: it['s']=spc(it['s'])
    out['verbbank'].append(v)
# ---- pack D mocks ----
def fixmask(m,w):
    ch=m['mask'].split(' ')
    if len(ch)!=len(w) or any(c!='_' and c!=w[i] for i,c in enumerate(ch)): return w[0]+' _'*(len(w)-2)+' '+w[-1]
    return m['mask']
FIX={('mock2',1):None}
for m in M:
    mid=m['id']; mk={'id':mid,'title':'Probeklausur '+mid[-1]}
    mk['gap']=[{'id':f'{mid}-gap{i}','s':g['s'],'a':g['a'],'tag':tag(g['s'])} for i,g in enumerate(m['gap'],1)]
    mk['mc']=[{'id':f'{mid}-mc{i}','s':g['s'],'o':g['o'],'a':g['a'],'tag':tag(g['s'])} for i,g in enumerate(m['mc'],1)]
    tr=[]
    for i,g in enumerate(m['trans'],1):
        en=g['en']; alt=g['alt']
        if mid=='mock2' and i==5: en='When the sales director went to the trade fair last Monday, he brought one hundred printed product catalogs with him.'; alt='went = drove / travelled'
        if mid=='mock3' and i==4: en='The assistant had already sent out the minutes this morning before the department heads came into the office.'; alt='Past Perfect for the earlier action before the past clause'
        if mid=='mock2' and i==1: alt='…and they have not finished yet'
        en=en.replace(' (with him)',' with him')
        tr.append({'id':f'{mid}-tr{i}','de':g['de'],'en':en,'alt':alt,'hint':g['hint'],'tag':tag(en)})
    mk['trans']=tr
    mk['transform']=[{'id':f'{mid}-tf{i}','s':g['s'],'kw':g['kw'],'pre':g['pre'],'post':g['post'],'fill':g['fill'],'tag':'transform','why':'Schlüsselwort im Lückentext benutzen, Zeitform bestimmen.'} for i,g in enumerate(m['transform'],1)]
    w=m['wordbank']; mk['wordbank']={'id':f'{mid}-wb','title':'Mock '+mid[-1],'bank':w['bank'],'items':[{'s':w['s'],'a':w['a']}]}
    mk['opt3']=[{'id':f'{mid}-o3-{i}','s':g['s'],'o':g['o'],'a':g['a'],'tag':'vocab'} for i,g in enumerate(m['opt3'],1)]
    mk['opt2']=[{'id':f'{mid}-o2-{i}','s':g['s'],'o':g['o'],'a':g['a'],'tag':optag(g['o'])} for i,g in enumerate(m['opt2'],1)]
    mk['missing']=[{'s':fixmask(x,x['w'])+' — '+x['def'],'w':x['w'],'h':''} for x in m['missing']]
    v=m['verbbank']; mk['verbbank']={'id':f'{mid}-vb','title':'Mock '+mid[-1],'bank':v['bank'],'items':[{'s':spc(it['s']),'a':it['a']} for it in v['items']]}
    mk['vocab']=[{'id':f'{mid}-v{i}','de':x['de'],'en':x['en'],'set':20+int(mid[-1])} for i,x in enumerate(m['vocab'],1)]
    out['mocks'].append(mk)
    out['gap']+=mk['gap']; out['mc']+=mk['mc']; out['trans']+=mk['trans']; out['transform']+=mk['transform']; out['wordbank'].append(mk['wordbank']); out['opt3']+=mk['opt3']; out['opt2']+=mk['opt2']; out['missing']+=mk['missing']; out['verbbank'].append(mk['verbbank']); out['vocab']+=mk['vocab']
json.dump(out,open('data/r2.json','w'),ensure_ascii=False)
print({k:len(v) for k,v in out.items()})
