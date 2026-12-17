#!/usr/bin/env python3
"""Round 4 import: (1) exam_eligible gate for all vocab, (2) Gemini pack C1 (provisional deck + CI sentinels),
(3) audited R4 mock (MOCK-AUTH-90-001) as fixed mock 4 with the cover letter as a separate 15-point track.
Usage: python3 tools/import_r4.py <C1.md> <R4.md>   (inputs are the Drive docs exported as text)"""
import json, re, sys, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p: json.load(open(os.path.join(root, p), encoding='utf-8'))
def W(p, o): json.dump(o, open(os.path.join(root, p), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ABBR = re.compile(r'^[A-Z]{2,6}s?$')

# ---------- (1) gate existing vocab ----------
EXCLUDED = {'v7_27': 'excluded: undercut (crossed out in syllabus)', 'v7_14': 'excluded: wind up (crossed out in syllabus)',
            'v7_21': 'abbreviation in the German prompt (ROI)'}
def gate(items):
    stats = {'kept': 0, 'off': 0, 'abbr_stripped': 0}
    for x in items:
        en = [e for e in x['en'] if not ABBR.match(e)]
        if len(en) != len(x['en']): stats['abbr_stripped'] += 1
        x['en'] = en
        why = EXCLUDED.get(x['id']) or ('no non-abbreviation answer' if not en else None)
        x['exam_eligible'] = why is None
        if why: x['gate'] = why; stats['off'] += 1
        else: stats['kept'] += 1
    return stats
v = J('data/vocab.json'); r2 = J('data/r2.json')
print('gate vocab.json', gate(v)); print('gate r2 vocab', gate(r2['vocab']))
W('data/vocab.json', v)

# ---------- (2) C1 deck ----------
def clean(s): return re.sub(r'\*+', '', s.replace('\\', '')).strip()
c1 = []
for ln in open(sys.argv[1], encoding='utf-8'):
    if not re.match(r'\|\s*DV-\d+', ln): continue
    c = [clean(x) for x in ln.strip().strip('|').split('|')]
    id_, de, en, pos, topic, flags, el = c[:7]
    fl = [f.strip() == 'true' for f in flags.split('/')]
    m = re.match(r'^(.*?)\s*\((.*)\)\s*$', en)
    ens = [m.group(1), m.group(2)] if m else [en]
    ens = [e.strip() for e in ens if e.strip() and not ABBR.match(e.strip())]
    flagged = any(fl) or el.strip() != 'true' or '/' in en
    c1.append({'id': id_.lower(), 'de': de, 'en': ens or [en], 'set': 90, 'prov': True, 'exam_eligible': not flagged,
               **({'gate': 'sentinel: ' + ', '.join(n for n, f in zip(['excluded', 'abbreviation', 'multi-translation', 'disputed transport'], fl) if f)} if flagged else {})})
print('C1', len(c1), 'eligible', sum(x['exam_eligible'] for x in c1))
W('data/c1.json', c1)

# ---------- (3) R4 mock ----------
t = open(sys.argv[2], encoding='utf-8').read()
t = re.sub(r'\\\\\\\[(\d+)\\\\\\\]|\\\[(\d+)\\\]', lambda m: '[' + (m.group(1) or m.group(2)) + ']', t)
def para(startmark, n_paras):
    i = t.index(startmark); out = []
    for ln in t[i:].split('\n')[1:]:
        s = ln.strip()
        if not s or s.startswith(('|', '*', '#', '-')) or s.startswith('Word Bank'): continue
        if '[1]' in s or '[2]' in s or '[4]' in s or '[5]' in s or '[7]' in s: out.append(clean(s))
        if len(out) == n_paras: break
    return out
def blank(s, upto=None):
    return re.sub(r'\[(\d)\]', '___', s)
def passage(mark, keys, bank, wt=0.5, open_=False, title=''):
    ps = para(mark, 2); items = []; k = 0
    for p in ps:
        n = len(re.findall(r'\[\d\]', p)); items.append({'s': blank(p), 'a': [x[0] for x in keys[k:k + n]]}); k += n
    assert k == len(keys), (mark, k)
    return {'id': 'mock4-' + title, 'title': title, 'bank': bank, 'items': items, 'open': open_, 'w': wt}
mk = {'id': 'mock4', 'title': 'Klausur 4 (Gemini R4, 90 Min.)', 'min': 90}
S = []
S.append({'k': 'gap', 'title': 'Section 1A · Verb forms', 'items': [
 {'id': 'm4-g1', 's': 'Since the beginning of the fiscal year, our unit production cost ___ (fall) by 12% due to automated assembly.', 'a': ['has fallen'], 'tag': 'pp_simple', 'why': 'Zahl/Betrag (12 %) + since → Present Perfect Simple.'},
 {'id': 'm4-g2', 's': 'The external auditor ___ (audit) our quarterly VAT invoices since 8:00 a.m. and looks visibly exhausted.', 'a': ['has been auditing'], 'tag': 'pp_prog', 'why': 'Tätigkeit seit 8 Uhr, Folge sichtbar → Progressive.'},
 {'id': 'm4-g3', 's': 'Our regional account managers ___ (already / submit) three revised pricing proposals today.', 'a': ['have already submitted|have submitted already'], 'tag': 'pp_simple', 'why': 'Anzahl + heute (noch nicht vorbei) → Present Perfect Simple.'},
 {'id': 'm4-g4', 's': 'So far this quarter, the enterprise sales team ___ (close) 19 multi-year software contracts.', 'a': ['has closed'], 'tag': 'so_far', 'why': 'so far + Anzahl → Present Perfect Simple.'},
 {'id': 'm4-g5', 's': 'Last Friday, the Chief Financial Officer ___ (pay) all outstanding supplier invoices ahead of the deadline.', 'a': ['paid'], 'tag': 'spelling', 'why': 'last Friday → Past Simple. paid, nie payed.'},
 {'id': 'm4-g6', 's': 'We ___ (know) our primary logistics partner in Rotterdam for over ten years.', 'a': ['have known'], 'tag': 'pp_prog', 'why': 'know = Zustandsverb, kein -ing.'},
 {'id': 'm4-g7', 's': "During yesterday's board briefing, the head of research ___ (bring) three working prototypes into the conference room.", 'a': ['brought'], 'tag': 'spelling', 'why': 'yesterday → Past Simple. brought, nie brang.'},
 {'id': 'm4-g8', 's': 'Our software engineers ___ (test) the new payment gateway all afternoon, which is why the staging server is running slowly.', 'a': ['have been testing'], 'tag': 'pp_prog', 'why': 'all afternoon + Auswirkung jetzt → Progressive.'},
 {'id': 'm4-g9', 's': 'Between 2021 and 2024, Ms. Lindqvist ___ (lead) the Nordic restructuring task force before transferring to Zurich.', 'a': ['led'], 'tag': 'spelling', 'why': 'abgeschlossener Zeitraum → Past Simple. led, nie lead.'},
 {'id': 'm4-g10', 's': 'In the previous financial year, our customer service division ___ (deal) with more than 4,500 warranty claims.', 'a': ['dealt'], 'tag': 'spelling', 'why': 'previous financial year → Past Simple. dealt, nie dealed.'}]})
mcs = [
 ('Over the past six months, subscription revenue in the DACH region ___ by 18%.', ['has been rising', 'has risen', 'rose', 'was rising'], 'has risen', 'pp_simple', 'Betrag (18 %) → Simple.'),
 ('Three days ago, our accounting department ___ the final instalment to the component vendor in Stuttgart.', ['has paid', 'payed', 'paid', 'has been paying'], 'paid', 'spelling', 'three days ago → Past Simple; payed gibt es nicht.'),
 ('So far this month, the human resources department ___ only two candidates for the senior controller role.', ['interviewed', 'has interviewed', 'has been interviewing', 'had interviewed'], 'has interviewed', 'so_far', 'so far + Anzahl → Present Perfect Simple.'),
 ("At last Tuesday's press conference, the Managing Director ___ the entire executive board onto the stage.", ['brang', 'has brought', 'brought', 'bringed'], 'brought', 'spelling', 'last Tuesday → Past Simple; brang/bringed gibt es nicht.'),
 ('Our analysts ___ competitor pricing across twelve European markets since Monday morning, and they still have four countries left.', ['have been tracking', 'tracked', 'have tracked', 'track'], 'have been tracking', 'pp_prog', 'since Monday, noch nicht fertig → Progressive.'),
 # AUDIT FIX: option A originally "has your subsidiary been holding", which is also correct English -> replaced by an agreement error
 ('How long ___ the exclusive distribution rights for Northern Europe?', ['have your subsidiary held', 'did your subsidiary held', 'has your subsidiary held', 'does your subsidiary hold'], 'has your subsidiary held', 'pp_prog', 'How long + Zustand/Besitz → Present Perfect Simple.')]
S.append({'k': 'mc', 'title': 'Section 1B · Multiple choice', 'items': [{'id': f'm4-mc{i+1}', 's': s, 'o': o, 'a': a, 'tag': tg, 'why': w} for i, (s, o, a, tg, w) in enumerate(mcs)]})
trs = [
 ('Unser Einkaufsleiter hat die offenen Rechnungen gestern Nachmittag vollständig bezahlt.', 'Our head of purchasing paid the outstanding invoices in full yesterday afternoon.', 'purchasing manager · open invoices', 'pp_simple'),
 ('Die Wirtschaftsprüfer prüfen unsere Jahresabschlüsse schon seit heute Morgen um sieben Uhr.', 'The auditors have been examining our annual financial statements since seven o\'clock this morning.', 'auditors · annual financial statements', 'pp_prog'),
 ('Bisher hat unsere Vertriebsabteilung in diesem Quartal vierzehn neue Großkunden gewonnen.', 'So far this quarter, our sales department has won fourteen new major clients.', 'major clients / key accounts', 'so_far'),
 ('Die neue Projektleiterin hat heute schon zwei ausführliche Statusberichte an den Vorstand geschickt.', 'The new project manager has already sent two detailed status reports to the board of directors today.', 'status report · board of directors', 'pp_simple'),
 ('Letzte Woche brachte der Außendienstmitarbeiter wichtige Kundenrückmeldungen von der Fachmesse mit.', 'Last week, the field sales representative brought important customer feedback from the trade fair.', 'field sales representative · trade fair', 'spelling')]
S.append({'k': 'trans', 'title': 'Section 1C · Translation DE → EN', 'items': [{'id': f'm4-tr{i+1}', 'de': d, 'en': e, 'alt': '', 'hint': h, 'tag': tg} for i, (d, e, h, tg) in enumerate(trs)]})
S.append({'k': 'transform', 'title': 'Section 1D · Transformation', 'items': [
 {'id': 'm4-tf1', 's': 'Our legal counsel has reviewed this licensing agreement once before today.', 'kw': 'SECOND', 'pre': 'This is', 'post': 'our legal counsel has reviewed this licensing agreement.', 'fill': ['the second time', 'the second time that'], 'tag': 'transform', 'why': 'first/second time: This is the second time (that) + Present Perfect. Nomen time behalten.'},
 {'id': 'm4-tf2', 's': 'The board of directors last approved a major capital expenditure two years ago.', 'kw': 'SINCE', 'pre': 'It has', 'post': 'approved a major capital expenditure.', 'fill': ['been two years since the board'], 'tag': 'transform', 'why': 'ago → It has been … since + Past Simple. years und board behalten.'}]})
bank2a = ['branch', 'board of directors', 'dividend', 'headquarters', 'human resources', 'procurement', 'reporting lines', 'subsidiary', 'supervisory board', 'tariff', 'wholesaler']
S.append({'k': 'orgcloze', 'title': 'Section 2A · Company organisation (word bank)', 'set': passage('2A. Word-Bank', [['headquarters'], ['branch'], ['subsidiary'], ['reporting lines'], ['board of directors'], ['supervisory board'], ['procurement'], ['human resources']], bank2a, 0.5, False, 'org2a')})
# audit: 2B gap2 'structure' and gap8 'responsibility' are correct English too
open_keys = ['in', 'hierarchy|structure|organisation|organization', 'to', 'charge', 'for', 'by', 'to', 'accountability|authority|command|responsibility']
S.append({'k': 'orgcloze', 'title': 'Section 2B · Open cloze (no word bank)', 'set': passage('2B. Open Cloze', [[k] for k in open_keys], None, 1.0, True, 'org2b')})
def defset(mark, id_, terms_letters, keys, expected_title):
    i = t.index(mark); seg = t[i:t.index('## **', i + 10)].replace('\\', ''); rows = []
    for ln in seg.split('\n'):
        m = re.match(r'\|\s*\*\*(\d+)\*\*\s*\|\s*(.+?)\s*\|', ln)
        if m: rows.append(clean(m.group(2)))
    terms = {}
    for ln in seg.split('\n'):
        for mm in re.finditer(r'\*\*([A-L])\.\*\*\s*([^|]+?)\s*(?:\||$)', ln): terms[mm.group(1)] = mm.group(2).strip()
    assert len(rows) == 10 and len(terms) == 12, (mark, len(rows), len(terms))
    return {'id': id_, 'title': expected_title, 'terms': sorted(terms.values()), 'items': [{'d': rows[n], 't': terms[keys[n]]} for n in range(10)]}
S.append({'k': 'defmatch', 'title': 'Section 3A · Definitions (Strategy, Products, Marketing)', 'set': defset('3A. Set A', 'm4-def-a', None, list('DBEGJAKHLC'), 'Set A')})
S.append({'k': 'defmatch', 'title': 'Section 3B · Definitions (Sales, Jobs, Confusables)', 'set': defset('3B. Set B', 'm4-def-b', None, list('FLDAKCHJIE'), 'Set B')})
bank4a = ['absenteeism', 'appraisal', 'attrition', 'autonomy', 'burnout', 'commute', 'incentive', 'invoice', 'onboarding', 'productivity', 'remuneration']
# audit: gap 7 "chronic burnout / chronic absenteeism" both collocate -> both accepted
S.append({'k': 'wordbank', 'title': 'Section 4A · Remote work (word bank)', 'set': passage('4A. Word-Bank', [['attrition'], ['commute'], ['productivity'], ['autonomy'], ['appraisal'], ['onboarding'], ['burnout|absenteeism'], ['incentive']], bank4a, 0.5, False, 'wb4a')})
o2 = [('Because merger negotiations are strictly confidential, all external advisors must remain completely ___ when traveling to client offices.', ['discreet', 'discrete'], 'discreet', 'discreet'),
      ('Our software rollout is divided into four ___ phases, each with its own independent budget and milestone review.', ['discreet', 'discrete'], 'discrete', 'discreet'),
      ('Switching the entire delivery fleet to electric vans proved highly ___, cutting fuel expenditure by 34% in the first year.', ['economic', 'economical'], 'economical', 'vocab'),
      ('Rising energy prices and tighter monetary policy will inevitably ___ consumer spending in the fourth quarter.', ['affect', 'effect'], 'affect', 'vocab'),
      ('Although the project timeline looked ambitious on paper, the ___ implementation took six weeks longer than scheduled.', ['actual', 'current'], 'actual', 'vocab'),
      ('After twelve months of rigorous compliance audits, the fintech startup ___ received its full European banking license last week.', ['eventually', 'possibly'], 'eventually', 'vocab')]
S.append({'k': 'opt2', 'title': 'Section 4B · Confusables', 'items': [{'id': f'm4-o2-{i+1}', 's': s, 'o': o, 'a': a, 'tag': tg} for i, (s, o, a, tg) in enumerate(o2)]})
vb = [('Following the retirement of the Chief Operating Officer, Ms. Vance ___ full operational responsibility for all European plants last month.', 'assumed'),
      ('Before ___ a new regional market, firms must evaluate regulatory barriers and local competitor pricing.', 'entering'),
      ('Despite supply chain volatility, our manufacturing division has ___ strict quality standards across every production batch.', 'maintained'),
      ('During the press briefing, the spokesperson ___ that minor software glitches had delayed customer onboarding.', 'admitted'),
      ('All publicly traded companies must ___ with international financial reporting standards when publishing annual accounts.', 'comply'),
      ('The supervisory board agreed to ___ an additional €2.5 million to cybersecurity infrastructure for the upcoming fiscal year.', 'allocate'),
      ('Because our current office lease ___ at the end of November, the facilities team is evaluating three new downtown locations.', 'expires'),
      ('Candidates wishing to ___ for the graduate trainee scheme must submit their transcripts before 31 January.', 'apply')]
S.append({'k': 'verbbank', 'title': 'Section 4C · Verb bank', 'set': {'id': 'm4-vb', 'title': 'verb bank', 'bank': ['admit', 'allocate', 'apply', 'assume', 'comply', 'conduct', 'enter', 'expire', 'maintain', 'postpone', 'withdraw'], 'items': [{'s': s, 'a': [a]} for s, a in vb], 'w': 0.5}})
ms = [('After six hours of negotiation, the union representatives and management finally reached a c _ n _ e _ s _ s on the new shift allowance.', 'consensus'),
      ('A shortage of specialized microchips created a severe b _ t _ l _ n _ c k on the final assembly line in Stuttgart.', 'bottleneck'),
      ('Transparent quarterly reporting builds trust with every key s _ a _ e _ o _ d _ r, including employees, customers, and institutional investors.', 'stakeholder'),
      ('Many mid-sized manufacturers o _ t _ o _ r _ e routine payroll administration to specialized accounting firms to save internal capacity.', 'outsource')]
for s, w in ms:  # the mask must fit the answer: each "_" is one missing letter
    tok = [x.strip(',.') for x in s.split(' ')]
    ok = any(len(tok[i:i + len(w)]) == len(w) and '_' in tok[i:i + len(w)] and all(len(x) == 1 and (x == '_' or x == w[j]) for j, x in enumerate(tok[i:i + len(w)])) for i in range(len(tok)))
    assert ok, (s, w)
S.append({'k': 'missing', 'title': 'Section 4D · Missing letters', 'items': [{'s': s, 'w': w, 'h': ''} for s, w in ms]})
dv = [('der Jahresabschluss', ['annual financial statements', 'annual accounts']), ('die Verbindlichkeit (Bilanz)', ['liability']), ('der Umsatz', ['revenue', 'turnover']),
      ('die Gemeinkosten', ['overhead', 'overheads']), ('der Vorstandsvorsitzende', ['chief executive officer']), ('die Tochtergesellschaft', ['subsidiary']),
      ('der Aufsichtsrat', ['supervisory board']), ('die Beschaffung / der Einkauf', ['procurement', 'purchasing']), ('die Übernahme (Unternehmen)', ['acquisition', 'takeover']),
      ('die Fusion', ['merger']), ('die Marktforschung', ['market research']), ('der Wettbewerbsvorteil', ['competitive advantage']), ('die Markenbekanntheit', ['brand awareness']),
      ('die Zielgruppe', ['target audience', 'target group']), ('der Großhändler', ['wholesaler']), ('der Einzelhändler', ['retailer']), ('die Gewinnschwelle', ['break-even point', 'breakeven point']),
      ('die Probezeit', ['probationary period', 'probation period']), ('die Kündigungsfrist', ['notice period']), ('die Abfindung', ['severance pay', 'severance package'])]
S.append({'k': 'vocab', 'title': 'Section 5 · Direct vocabulary DE → EN', 'items': [{'id': f'm4-v{i+1}', 'de': d, 'en': e, 'exam_eligible': True} for i, (d, e) in enumerate(dv)]})
mk['sections'] = S
mk['letter'] = {'id': 'm4-letter', 'title': 'Working Student, Corporate Strategy (Ms. Richter)', 'pos': 'working student', 'min': 180, 'max': 240, 'named': True, 'close': 'sincerely',
  'terms': ['corporate strategy', 'market analysis', 'competitive', 'cross-functional', 'enclosed', 'analytical'],
  'ad': 'On 14 December 2026 you saw an advertisement on LinkedIn for a part-time position (20 hours/week) as a Working Student in Corporate Strategy & Market Analysis at AlpenTech Mobility AG in Munich. Write a formal application letter to Ms. Hannah Richter, Head of Talent Acquisition, AlpenTech Mobility AG, Arnulfstraße 52, 80335 München. Four paragraphs: (1) position, where and when you saw the ad, your studies; (2) academic fit in Past Simple; (3) ongoing experience in Present Perfect and why AlpenTech appeals; (4) enclosed CV, interview, formal close. 180–240 words, no contractions. Use at least 3 of: corporate strategy, market analysis, competitive, cross-functional, enclosed, analytical.',
  'scaffold': ['Opening: position, LinkedIn, 14 December 2026, your studies', 'Academic fit (Past Simple: completed, conducted, presented)', 'Ongoing experience (Present Perfect: have worked … since …) and motivation', 'Closing: enclosed CV, interview, I look forward to hearing from you, Yours sincerely']}
mk['letter_model'] = {'title': 'R4 Musterbrief: Working Student, Corporate Strategy (Ms. Richter)', 'paras': ['Dear Ms. Richter,',
  'I am writing to apply for the position of Working Student in Corporate Strategy and Market Analysis at AlpenTech Mobility AG in Munich, as advertised on LinkedIn on 14 December 2026. I am currently a fifth-semester Bachelor\'s student in International Business Administration at Ludwig-Maximilians-Universität München and am available to work twenty hours per week immediately.',
  'During my previous semesters, I completed specialized modules in corporate finance, competitive strategy, and quantitative market research. Last summer, I conducted a comprehensive competitor benchmarking study for a university consulting project, where I analyzed European electric mobility trends and presented strategic recommendations to an executive panel. This experience strengthened my financial modeling skills and taught me how to translate complex market data into actionable insights.',
  'Furthermore, I have worked as a student research assistant at our Chair of Strategic Management since October 2025, where I have evaluated numerous market entry cases across the DACH region. AlpenTech Mobility AG\'s recent expansion into connected fleet solutions strongly aligns with my academic focus, and I am eager to support your strategy team with rigorous competitor intelligence and structured reporting.',
  'Please find my curriculum vitae and academic transcripts enclosed. I would welcome the opportunity to discuss my application in an interview and look forward to hearing from you.', 'Yours sincerely,'], 'notes': ['Past Simple für abgeschlossene Meilensteine, Present Perfect für laufende Erfahrung', 'Keine Kurzformen, hearing (nicht hear)']}
W('data/r2.json', r2)
W('data/r4.json', {'mock': mk})
print('R4 sections', [(s['k'], len(s.get('items', [])) or len(s['set']['items'])) for s in S])
