#!/usr/bin/env python3
"""Replace invented items in data/gruener.json with real items from the uploaded course PDFs (R11).
Run AFTER tools/import_r10.py:  python3 -I tools/apply_real_sources.py
Sources (Drive, PDFs): Present Perfect_Vince.pdf (Ex.1, 3, 4, 5), Work.pdf (Ex.4), A good fit.pdf (Ex.2, 7), I'm so confused_vocabulary.pdf (Ex.1).
Answer keys for these PDFs are NOT in the sources; keys come from the NotebookLM match (G1) or were set by us (everything marked keyBy='trainer')."""
import json
d=json.load(open('data/gruener.json')); items=d['items']; by={i['id']:i for i in items}
B='________'
def src(id,sec,prompt,sol,acc,rule,source,pts=0.5,**kw):
    it={'id':id,'sec':sec,'origin':'source','src':source,'pts':pts,'prompt':prompt,'sol':sol,'acc':acc,'rule':rule}; it.update(kw); return it
VP='Present Perfect_Vince.pdf'
G1=[
 ('a',f"So far we {B} (not/notice) anything unusual, but we {B} (not/pay) very close attention.",[["have not noticed"],["have not been paying","have not paid"]],"haven't noticed · haven't been paying","So far = Present Perfect; Dauer der Unaufmerksamkeit → haven't been paying (Progressive)."),
 ('b',f"I'm sorry I {B} (not/come) to class lately.",[["have not been coming","have not come"]],"haven't been coming","lately = bis jetzt andauernd → Present Perfect Progressive."),
 ('c',f"I {B} (work) late in the evenings for the past fortnight.",[["have been working"]],"have been working","for the past fortnight = Dauer bis jetzt → Present Perfect Progressive."),
 ('d',f"I wonder if Mary {B} (reach) home yet? She {B} (leave) too late to catch the bus.",[["has reached"],["left","has left"]],"has reached · left","yet = Present Perfect; she left too late = abgeschlossenes Ereignis → Past Simple."),
 ('f',f"{B} (you/make up) your minds? What {B} (you/decide) to do?",[["did you make up","have you made up"],["have you decided"]],"Did you make up · have you decided","Frage nach Entscheidung → Did you make up; Ergebnis bis jetzt → have you decided."),
 ('g',f"Harry {B} (leave) home rather suddenly and we {B} (not/hear) from him since.",[["left"],["have not heard"]],"left · haven't heard","Abgeschlossenes Ereignis → Past Simple; since + Zustand → haven't heard (never progressive)."),
 ('h',f"Recent research {B} (show) that Columbus {B} (not/discover) America, but that Vikings {B} (land) there five hundred years before him.",[["has shown"],["did not discover"],["landed"]],"has shown · did not discover · landed","Recent research = Present Perfect; historische Ereignisse → Past Simple."),
 ('j',f"{B} (something/happen) to the phone lines? I {B} (try) to get through to Glasgow for the past hour.",[["has something happened"],["have been trying"]],"Has something happened · have been trying","Folge jetzt → Present Perfect; for the past hour (Dauer) → Progressive."),
 ('k',f"Bill {B} (get) that new job, but he {B} (complain) about it ever since.",[["got"],["has been complaining"]],"got · has been complaining","Abgeschlossenes Ereignis → Past Simple; ever since + Tätigkeit → Present Perfect Progressive."),
]
g1=[by['FG-G1-01']]
for k,p,gaps,sol,rule in G1:
    g1.append(src(f'SRC-G1-{k}','G1',p,sol,[sol],rule,f'{VP} Ex.3 {k})',gaps=gaps,keyBy='notebooklm'))
G2=[
 ('Ex.1 a',"I can't believe it, Inspector. You mean that Smith ________ money from the till all this time!",["stole","has stolen","has been stealing"],"has been stealing","all this time = Dauer bis jetzt → Present Perfect Progressive."),
 ('Ex.5 a',"The price of petrol ________ by 15% over the past year.",["has risen","has been rising"],"has risen","Zahl (by 15 %) = Ergebnis → Present Perfect Simple."),
 ('Ex.5 b',"No wonder you are overweight! ________ chocolates all day long!",["You have eaten","You have been eating"],"You have been eating","all day long = Dauer → Present Perfect Progressive."),
 ('Ex.5 i',"Jack ________ for a pay-rise three times this year.",["has asked","has been asking"],"has asked","three times = Anzahl → Present Perfect Simple."),
]
g2=[by['FG-G2-01']]
for n,(ex,p,o,s,r) in enumerate(G2,1):
    g2.append(src(f'SRC-G2-{n}','G2',p,s,[s],r,f'{VP} {ex}',opts=o,keyBy='trainer'))
def g4f(k,p,kw,sol,acc,rule,pts=1.0,**x): return src(f'SRC-G4-{k}','G4',p,sol,[sol]+acc,rule,f'{VP} Ex.4 {k})',pts=pts,bold=kw,keyBy='trainer',**x)
g4c=g4f('c',f"Tony hasn't been to Paris before. | [Schlüsselwort: first] | It's {B} to Paris.",'first','the first time Tony has been',['the first time that Tony has been',"the first time Tony's been"],"It's the first time + Present Perfect; Schlüsselwort first unverändert.")
g4=[by['FG-G4-01'],g4c]
EXTRA=[
 g4f('a',f"This has been my home for thirty years. | [Schlüsselwort: lived] | I {B} for thirty years.",'lived','have lived here',[],"Zustand bis jetzt, for thirty years → Present Perfect Simple (lived).",pts=0),
 g4f('b',f"Eating Chinese food is new to me. | [Schlüsselwort: never] | I {B} before.",'never','have never eaten Chinese food',[],"new to me = nie zuvor → have never eaten.",pts=0),
 g4f('d',f"We haven't been swimming for ages. | [Schlüsselwort: since] | It's {B} swimming.",'since','ages since we went',['a long time since we went','ages since we last went','ages since we have been'],"It's ages since + Past Simple.",pts=0),
 g4f('e',f"Mary started learning French five years ago. | [Schlüsselwort: has] | Mary {B} five years.",'has','has been learning French for',['has learnt French for','has learned French for'],"five years ago → has been learning ... for five years.",pts=0),
 g4f('f',f"I am on the tenth page of this letter I am writing. | [Schlüsselwort: ten] | So far I {B} of this letter.",'ten','have written ten pages',[],"So far + Anzahl → Present Perfect Simple.",pts=0),
 g4f('g',f"It's over twenty years since they got married. | [Schlüsselwort: for] | They have {B} than twenty years.",'for','been married for more',[],"for + Dauer → have been married for more than twenty years.",pts=0),
 g4f('h',f"The last time I saw Dick was in 1995. | [Schlüsselwort: seen] | I haven't {B} 1995.",'seen','seen Dick since',[],"haven't seen ... since 1995.",pts=0),
 g4f('i',f"There is a definite improvement in your work. | [Schlüsselwort: has] | Lately {B} improved.",'has','your work has',[],"Lately + Present Perfect: your work has improved.",pts=0),
 g4f('j',f"This is my second visit to Hungary. | [Schlüsselwort: visited] | This is the {B} Hungary.",'visited','second time I have visited',["second time I've visited"],"This is the second time + Present Perfect.",pts=0),
]
WK='Work.pdf Ex.4'
V1=[('b',"If you have any problems with your work, talk to the ________.",'foreman'),('c',"'Happy Chips' is the number one ________ of potato crisps in the country.",'producer'),('d',"I'm starting next week as a ________ chef in a large hotel.",'trainee'),('e',"Our company is the ________ for several large insurance companies.",'agent'),('f',"David was not content until he had become a rich ________.",'industrialist'),('g',"Our firm is quite a long way ahead of our nearest ________.",'competitor')]
v1=[by['FG-V1-01'],by['FG-V1-02'],by['FG-V1-03']]
for k,p,s in V1: v1.append(src(f'SRC-V1-{k}','V1',p,s,[s],f"Wortschatz Work: {s}.",f'{WK} {k})',keyBy='trainer'))
v3=[by['FG-V3-01'],
 src('SRC-V3-1','V3',"What sets me apart is my technical ________.",'knowledge',['knowledge'],"knowledge = Wissen (Nomen); knowing ist kein Nomen.",'A good fit.pdf Ex.7 A',opts=['knowing','knowledge'],keyBy='trainer'),
 src('SRC-V3-2','V3',"This is a ________ bracelet. No one will ever notice that you are wearing a medical device.",'discreet',['discreet'],"discreet (-eet) = unauffällig, diskret; discrete = getrennt.","I'm so confused_vocabulary.pdf Ex.1 A",opts=['discreet','discrete'],keyBy='trainer'),
 src('SRC-V3-3','V3',"While our bracelet is not a replacement for regular medical checkups, it can serve as an important ________ to them.",'complement',['complement'],"complement = Ergänzung; compliment = Lob.","I'm so confused_vocabulary.pdf Ex.1 E",opts=['complement','compliment'],keyBy='trainer')]
GF='A good fit.pdf Ex.2'
v4=[by['FG-V4-01'],
 src('SRC-V4-A','V4',"The company wanted a video pi _ _ _ , even though the job has nothing to do with making videos.",'pitch',['pitch'],"pitch = Präsentation/Vorstellung.",f'{GF} A',keyBy='trainer',note='Quelle gibt die ersten zwei Buchstaben vor; Buchstabenzahl von uns ergänzt.'),
 src('SRC-V4-B','V4',"I had to fill in an online qu _ _ _ _ _ _ _ _ _ _ _ that had five different sections.",'questionnaire',['questionnaire'],"questionnaire = Fragebogen (doppeltes n).",f'{GF} B',keyBy='trainer',note='Quelle gibt die ersten zwei Buchstaben vor; Buchstabenzahl von uns ergänzt.'),
 src('SRC-V4-D','V4',"I had to prepare an original co _ _ _ _ _ _ letter.",'covering',['covering'],"covering letter = Anschreiben.",f'{GF} D',keyBy='trainer',note='Quelle gibt die ersten zwei Buchstaben vor; Buchstabenzahl von uns ergänzt.'),
 src('SRC-V4-I','V4',"They might ask you to take part in a phone sc _ _ _ _ _ _ _ at first.",'screening',['screening'],"phone screening = telefonische Vorauswahl.",f'{GF} I',keyBy='trainer',note='Quelle gibt die ersten zwei Buchstaben vor; Buchstabenzahl von uns ergänzt.')]
new=g1+g2+[x for x in items if x['sec']=='G3']+g4+v1+[x for x in items if x['sec']=='V2']+v3+v4+[x for x in items if x['sec']=='V5']+[x for x in items if x['sec']=='T1']
for x in new:
    if x['origin']=='derived' and x['sec']=='T1': x['origin']='vocablist'; x['src']='Vokabelliste Business Vocab bis S. 265 (die 28 Wörter selbst stehen nicht im Protokoll)'
assert len(new)==78 and abs(sum(i['pts'] for i in new)-50)<1e-9
d['items']=new; d['extras']=EXTRA
for s in d['sections']:
    if s['id']=='V1': s['bank']=['for a living','sale','employ','foreman','producer','trainee','agent','industrialist','competitor','labourer','dealer','executive']
cnt={}
for i in new: cnt.setdefault(i['sec'],{}).setdefault(i['origin'],0); cnt[i['sec']][i['origin']]+=1
d['counts']=cnt; d['source_note']='R11: real items from uploaded PDFs where matched; keys for non-NotebookLM items set by us (keyBy=trainer).'
json.dump(d,open('data/gruener.json','w'),ensure_ascii=False,indent=1)
tot={}
for i in new: tot[i['origin']]=tot.get(i['origin'],0)+1
print(cnt); print(tot,len(new),len(EXTRA))
