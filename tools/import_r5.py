#!/usr/bin/env python3
"""Round 5 import: Gemini Pack A1+A2 (210 grammar items) and cover-letter drills 1-12.
Usage: python3 tools/import_r5.py <A1.md> <A2.md> data/r5.json"""
import re,json,sys
def clean(s):
    s=s.replace('\\','')
    s=re.sub(r'\*\*','',s)
    s=re.sub(r'\*([^*]+)\*',r'\1',s)
    return s.strip()
def rows(fn,prefix):
    out=[]
    for ln in open(fn,encoding='utf-8'):
        if re.match(r'\|\s*'+prefix+r'-\d+',ln):
            c=[x.strip() for x in ln.strip().strip('|').split('|')]
            if len(c)>=7: out.append(c)
    return out
def under(s):
    s=clean(s).replace('&#10;','\u0001')
    s=re.sub(r'\s*(?:_\s*){3,}\s*',' ___ ',s)
    s=re.sub(r'\s+',' ',s).replace(' \u0001','\u0001').replace('\u0001 ','\u0001').replace(' .','.').replace(' ,',',').replace(' ?','?').replace(' !','!')
    return s.strip()
def tag(tg):
    t=tg.lower()
    if 'pp_prog' in t or 'stative' in t: return 'pp_prog'
    if 'so_far' in t: return 'so_far'
    if 'transform' in t: return 'transform'
    if 'spelling' in t: return 'spelling'
    if 'discreet' in t: return 'discreet'
    if 'pp_simple' in t or 'past_simple' in t or 'de_interference' in t: return 'pp_simple'
    return 'tenses'
def answers(a):
    a=clean(a)
    m=re.match(r'^(.*?)\s*\((.*)\)\s*$',a)
    a=re.sub(r'[\]`\[]','',a) if '`' in a else a
    main=a; alts=[]
    if m:
        main=m.group(1).strip(); inner=m.group(2)
        q=re.findall(r'"([^"]+)"',inner); alts=q if q else [x.strip(' []') for x in inner.split(',') if x.strip(' []')]
    alts=[x.strip() for x in alts if x.strip() and not re.match(r"^['’]|^(s|ve|re|d|ll|m) ",x.strip())]
    return [main]+[x for x in alts if x!=main]
out={'gap':[],'mc':[],'trans':[],'transform':[]}; warn=[]
for f in (sys.argv[1], sys.argv[2]):
    for c in rows(f,'G-GAP'):
        s=under(c[2]); a=answers(c[3]); n=s.count('___')
        if n!=1: warn.append((c[0],'gaps',n))
        out['gap'].append({'id':c[0],'s':s,'a':['|'.join(a)],'tag':tag(c[5]),'why':clean(c[6]),'src':'gemini-A'})
    for c in rows(f,'G-MC'):
        raw=under(c[2]); parts=re.split(r'(?:^|(?<=[\s\w.,?!_]))\(?([A-D])\)\s*',raw)
        # raw = sentence + A) ... B) ... : split at first "A)"
        i=re.search(r'A\)',raw)
        if not i: warn.append((c[0],'noA')); continue
        stem=raw[:i.start()].strip(); rest=raw[i.start():]
        opts=re.split(r'\s*([A-D])\)\s*',rest)  # ['', 'A','text','B','text',...]
        o=dict(zip(opts[1::2],[x.strip() for x in opts[2::2]]))
        ans=clean(c[3]).strip()[:1]
        if len(o)!=4 or ans not in o: warn.append((c[0],'opts',o,ans)); continue
        out['mc'].append({'id':c[0],'s':stem,'o':[o[k] for k in 'ABCD'],'a':o[ans],'tag':tag(c[5]),'why':clean(c[6]),'src':'gemini-A'})
    for c in rows(f,'G-TR'):
        # A1: id|step|de|hint|en|tags|why ; A2: id|diff|de|hint|en|tags|why
        de=clean(c[2]); hint=clean(c[3]); en=clean(c[4])
        m=re.match(r'^(.*?)\s*\((.*)\)\s*$',en); alt=''
        if m: en=m.group(1).strip(); alt=re.sub(r'^\[|\]$','',m.group(2)).strip().strip('"')
        hint=re.sub(r'^\[|\]$','',hint).strip().strip('"')
        out['trans'].append({'id':c[0],'de':de,'en':en,'alt':alt,'hint':hint,'tag':tag(c[5]),'src':'gemini-A'})
    for c in rows(f,'G-TF'):
        a1 = f==sys.argv[1]
        raw=under(c[2]); kwm=re.search(r'Bold Word:\s*([A-Za-z]+)',raw)
        if kwm: kw=kwm.group(1).upper(); raw=raw[:kwm.start()].strip('\u0001 ')
        else: kw=clean(c[3]).strip('* ').upper()
        if '\u0001' in raw: s1,fr=[x.strip() for x in raw.split('\u0001',1)]
        else:
            mm=re.match(r'^(.*?[.?!])\s*(?=[A-Z])(.*)$',raw)
            if not mm or '___' not in mm.group(2): warn.append((c[0],'frame',raw)); continue
            s1,fr=mm.group(1),mm.group(2)
        pre,post=[x.strip() for x in fr.split('___')]
        if a1: ans=clean(c[4]); why=clean(c[6])
        else: ans=clean(c[5]); why=clean(c[7])
        ans=ans.replace('&#10;',' ')
        m2=re.match(r'^(.*?)\s*\((?!that\))(.*)\)\s*$',ans)
        main=(m2.group(1) if m2 else ans).strip()
        alt=[x.strip().strip('"[]\\ ') for x in re.split(r'",\s*"',m2.group(2))] if m2 else []
        alt=[x for x in alt if x and not re.search(r"'|^(s|ve|re|d|ll|m) ",x)]
        variants=[main]+alt
        n=lambda x: re.sub(r'[^a-z0-9 ]','',x.lower().replace('that ','')).split()
        fills=[]; ok=True
        for v in variants:
            v=re.sub(r'\(that\)','',v); v=re.sub(r'\s+',' ',v).strip()
            if not a1:   # full sentence -> fill
                x=v.rstrip('.')
                if pre and x.lower().startswith(pre.lower()): x=x[len(pre):].strip()
                pp=post.rstrip('.')
                if pp and x.lower().endswith(pp.lower()): x=x[:len(x)-len(pp)].strip()
                recon=(pre+' '+x+' '+post)
                if n(recon)!=n(v): ok=False
                fills.append(x)
            else:
                recon=(pre+' '+v+' '+post)
                fills.append(v)
        if a1:   # fill must not repeat the frame text
            if post and any(n(post)[:3]==n(f)[-3:] or (len(n(post))>0 and ' '.join(n(post)) in ' '.join(n(f))) for f in fills): ok=False
        it={'id':c[0],'s':s1,'kw':kw,'tag':'transform','why':why,'src':'gemini-A'}
        if ok: it.update(pre=pre,post=post,fill=list(dict.fromkeys(fills)))
        else:
            full=[]
            for v in variants:
                v=re.sub(r'\(that\)','',v).strip()
                full.append(v if not a1 else (pre+' '+v+' '+post).strip())
            it.update(a=[re.sub(r'\s+',' ',x) for x in full]); warn.append((c[0],'freeform',full[0]))
        out['transform'].append(it)
for it in out['gap']:
    if it['id']=='G-GAP-016': it['s']='How many technical interviews ___ you ___ (conduct) so far this week?'; it['a']=['have','conducted']
out['transform']=[t for t in out['transform'] if t['id']!='G-TF-008']
for t in out['transform']:
    if t['id']=='G-TF-006': t['a']=['Our Munich office has been using the new ERP platform for six months.','Our Munich office has used the new ERP platform for six months.']
for k,v in out.items(): print(k,len(v))
print('WARN',len(warn)); [print(w) for w in warn[:20]]
# ---------- audit decisions (Gemini keys checked item by item) ----------
DROP = {'G-MC-012': 'has generated is also correct', 'G-TF-008': 'frame contradicts key', 'G-TF-010': 'question vs statement, meaning changes',
        'G-TF-020': 'key (three years) wrong for since 2022 and keyword SINCE already in source', 'G-TF-038': 'key invents "this week", source says Tuesday morning (finished)'}
for k in ('gap', 'mc', 'trans', 'transform'): out[k] = [x for x in out[k] if x['id'] not in DROP]
for it in out['gap']: it['a'] = [re.sub(r'[\]`\[]', '', x).strip() for x in it['a']]
for it in out['trans']: it['hint'] = it['hint'].replace('", "', ' · ').replace('"', '')
ALT = {'G-GAP-029': 'paid', 'G-GAP-059': 'exceeded', 'G-GAP-063': 'brought'}   # no/finished time marker: both tenses defensible
for it in out['gap']:
    if it['id'] in ALT: it['a'][0] += '|' + ALT[it['id']]
for it in out['transform']:
    if it['id'] == 'G-TF-021': it['fill'] = [x for x in it['fill'] if not x.endswith('before')]
    it.pop('full', None)
for k in out:
    for it in out[k]: it.pop('src', None)
# kw must appear in every accepted answer
for it in out['transform']:
    for a in (it.get('fill') or it.get('a')): assert it['kw'].lower() in a.lower(), (it['id'], a)
LD = [
 {'id': 'CLD-001', 'type': 'text', 'p': 'You are writing to Dr. Markus Vogel, Director of Procurement. Write the exact salutation line and the exact complimentary close line.', 'a': 'Dear Dr. Vogel, … Yours sincerely, (named recipient → sincerely)'},
 {'id': 'CLD-002', 'type': 'text', 'p': 'The job advertisement states only: "Send your application to HR Recruiting Team, NovaTech GmbH." Write the exact salutation line and the exact complimentary close line.', 'a': 'Dear Sir or Madam, … Yours faithfully, (unknown recipient → faithfully)'},
 {'id': 'CLD-003', 'type': 'text', 'p': 'Rewrite as a formal 2-sentence opening: "Hi, I saw your ad for a Finance Intern on LinkedIn yesterday and I\'m really interested because I study business."', 'a': 'I am writing to apply for the position of Finance Intern, as advertised on LinkedIn yesterday. As a Business Administration student, I am eager to contribute strong analytical skills to your finance team.'},
 {'id': 'CLD-004', 'type': 'text', 'p': 'Correct the two errors: "Dear Mrs. Elena Fischer, I am writing to apply to the Supply Chain Assistant job which I found on your website." (marital status unknown)', 'a': 'Mrs. → Ms. · apply to the … job → apply for the position of Supply Chain Assistant'},
 {'id': 'CLD-005', 'type': 'gap', 'p': "So far in my Master's programme, I ___ (complete) four seminars in international taxation.", 'a': ['have completed'], 'why': 'So far + Anzahl → Present Perfect Simple.', 'tag': 'pp_simple'},
 {'id': 'CLD-006', 'type': 'gap', 'p': 'During my internship in 2025, I ___ (lead) a client survey, ___ (bring) new software tools into the workflow, and ___ (pay) close attention to data accuracy.', 'a': ['led', 'brought', 'paid'], 'why': 'Abgeschlossenes Praktikum 2025 → Past Simple: led, brought, paid.', 'tag': 'spelling'},
 {'id': 'CLD-007', 'type': 'text', 'p': 'Fix the tense error: "Last summer, I have worked for three months in the sales department of Siemens AG."', 'a': 'I worked … (Last summer = abgeschlossener Zeitpunkt → Past Simple)'},
 {'id': 'CLD-008', 'type': 'choice', 'p': 'Over the past eighteen months, I ___ as a working student in controlling, where I currently manage monthly variance reports.', 'o': ['worked', 'have worked'], 'a': 'have worked', 'why': 'Begann vor 18 Monaten und dauert an (currently) → Present Perfect.', 'tag': 'pp_prog'},
 {'id': 'CLD-009', 'type': 'text', 'p': 'Remove contractions and upgrade the register: "I\'m a fast learner and I\'ve got great team skills, so I won\'t let your team down."', 'a': 'I am a fast learner with strong interpersonal skills, and I am confident that I will be a reliable addition to your team.'},
 {'id': 'CLD-010', 'type': 'text', 'p': 'Fix the two false friends: "In my actual position, I manage key accounts, and I could eventually relocate to your London subsidiary next year."', 'a': 'actual → current · eventually → possibly / potentially'},
 {'id': 'CLD-011', 'type': 'text', 'p': 'Fix spelling and homophone errors: "As an assistant to the board, I always handled confidential contracts in a discrete way. Yours sincerly, Anna Beck."', 'a': 'discrete → discreet · sincerly → sincerely'},
 {'id': 'CLD-012', 'type': 'text', 'p': 'Fix the closing formula and attachment vocabulary: "Please see my CV in the appendix. I look forward to hear from you soon."', 'a': 'in the appendix → attached / enclosed · to hear → to hearing'}]
out['letterDrills'] = LD
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in out.items()}, 'dropped', len(DROP))
