import {cases} from './cases.mjs';
const $=id=>document.getElementById(id);
const palette=['#27c8af','#6196ff','#fa9971','#be91fe'];
let latest={},selectCase,remaining=12*60,deadline=0;
const format=n=>String(n).padStart(2,'0');
function clock(){if(deadline)remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));$('clock').textContent=format(Math.floor(remaining/60))+':'+format(remaining%60);if(deadline&&!remaining){deadline=0;$('timer').textContent='다시 시작';$('timer').setAttribute('aria-label','타이머 다시 시작')}}
export function mountStudio(onSelect,day){
 selectCase=onSelect;
 $('matrix').hidden=day<4;
 $('theme').onclick=()=>{const dark=document.body.classList.toggle('night');$('theme').textContent=dark?'☀ 밝게':'☾ 어둡게';localStorage.setItem('nicu-theme',dark?'dark':'light')};
 if(localStorage.getItem('nicu-theme')==='dark')$('theme').click();
 $('timer').onclick=()=>{clock();if(deadline){deadline=0;$('timer').textContent='계속'}else{if(!remaining)remaining=720;deadline=Date.now()+remaining*1000;$('timer').textContent='일시정지'}clock()};
 $('restart').onclick=()=>{deadline=0;remaining=720;$('timer').textContent='시작';clock()};setInterval(clock,500);
 $('matrix').onclick=()=>{const t=$('matrixbody');t.replaceChildren();for(const c of cases){const tr=t.insertRow();for(const v of [c.title,c.age,c.film,c.missing])tr.insertCell().textContent=v;} $('comparison').showModal()};
 $('closecompare').onclick=()=>$('comparison').close();
 $('nextstudy').onclick=()=>{const due=cases.filter(c=>latest[c.id]?.reviewAt<=Date.now());const unseen=cases.filter(c=>!latest[c.id]?.rounds);const pool=due.length?due:unseen.length?unseen:[...cases].sort((a,b)=>latest[a.id].reviewAt-latest[b.id].reviewAt);selectCase(pool[0]);document.getElementById('panel').scrollIntoView({behavior:'smooth',block:'center'})};
}
export function updateStudio(records,current){
 latest=records;
 const rows=Object.values(records),total=rows.reduce((a,r)=>a+(r.rounds||0),0),done=rows.filter(r=>r.rounds).length;
 $('kRounds').textContent=total;$('kDue').textContent=rows.filter(r=>r.reviewAt<=Date.now()).length;$('kPin').textContent=rows.filter(r=>r.pinned).length;
 $('completion').textContent=done+'/'+cases.length;$('ring').style.setProperty('--completion',done*100/cases.length+'%');
 $('bars').replaceChildren();[...cases].sort((a,b)=>(records[b.id]?.updated||0)-(records[a.id]?.updated||0)).slice(0,4).forEach((c,i)=>{const b=document.createElement('button'),bar=document.createElement('i'),name=document.createElement('span'),score=document.createElement('small');const r=records[c.id]||{};
 name.textContent=c.title;score.textContent=r.rounds?r.score+'/2':'미풀이';bar.style.setProperty('--fill',((r.score||0)*50)+'%');bar.style.setProperty('--color',palette[i]);b.append(name,bar,score);b.onclick=()=>selectCase(c);$('bars').append(b)});
 const i=cases.indexOf(current);$('scene').style.setProperty('--scene',palette[i%palette.length]);$('sceneNo').textContent='CASE '+format(i+1)+' / '+cases.length;
}
