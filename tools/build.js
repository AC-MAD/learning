// Builds data/grammar.json from the course data + tools/supplement.json
global.window={};require("/mnt/user-data/outputs/artifacts/712f980f-94fa-4f9e-9f07-73973dc26b6d/kurs.js");
const K=window.KURS, sup=require("./supplement.json"), fs=require("fs");
const tagOf=t=>/so far|up to now|this year|this month|how many|times/i.test(t)?"so_far":/\b(since|for)\b|been \w+ing|how long/i.test(t)?"pp_prog":/ago|last |yesterday|in 20\d\d|when/i.test(t)?"pp_simple":"tenses";
const gap=[],mc=[],trans=[];let n=0;
K.tage.forEach((d,di)=>(d.ex||[]).forEach(e=>{
 if(e.art==="luecke"&&e.items)e.items.forEach(it=>{const t=String(it[0]);if(!t.includes("___"))return;gap.push({id:"g"+(n++),s:t,a:it[1],why:it[2]||"",tag:tagOf(t)})});
 if(e.art==="wahl"&&e.items)e.items.forEach(it=>{const t=String(it[0]);mc.push({id:"m"+(n++),s:t,o:it[1],a:it[1][it[2]],why:it[3]||"",tag:tagOf(t)})});
 if(e.art==="saetze"&&e.modus==="uebersetzen"&&e.items)e.items.forEach(it=>{trans.push({id:"s"+(n++),de:it[0],en:it[1],tag:tagOf(it[1])})});
}));
const out={gap,mc,trans,...sup};
fs.writeFileSync(__dirname+"/../data/grammar.json",JSON.stringify(out));
console.log({gap:gap.length,mc:mc.length,trans:trans.length,transform:sup.transform.length});
