import {mountStudio,updateStudio} from './studio.mjs';
import {cases,sources,questions} from './cases.mjs';
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
const day=['3','4'].includes(params.get('day'))?Number(params.get('day')):5;
let current=cases.find(c=>c.id===params.get('case'))||cases[0],tab='증례 훈련',records={},token='',session=0,busy=false,flipped=false;
const choices={};
const tabs=['증례 훈련','AI 튜터',...(day>=4?['근거 대조']:[]),...(day>=5?['회상 카드']:[])];
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function button(label,fn,cls){const b=el('button',label,cls);b.onclick=fn;return b}
function status(s){$('status').textContent=s}
function setCase(c){current=c;flipped=false;const u=new URL(location);u.searchParams.set('case',c.id);history.replaceState(null,'',u);status('');render()}
async function api(action,data={}){
 const r=await fetch('/api/nicu/'+action,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
 const b=await r.json();if(!r.ok)throw Error(b.error||'요청 실패');return b;
}
function render(){
 const c=current,p=$('panel'),r=records[c.id]||{}, draft=choices[c.id]??={decision:r.decision??null,cue:r.cue??null};
 updateStudio(records,c);
 $('edition').textContent=['기초 실습','근거 시연','복습 스튜디오'][day-3];$('title').textContent=c.title;$('age').textContent='재태연령 · '+c.age;
 const lib=$('library');lib.replaceChildren();let count=0;
 for(const x of cases){const row=records[x.id]||{},filter=$('filter').value;
 if($('topic').value&&x.topic!==$('topic').value)continue;
 const query=$('search').value.trim().toLowerCase();
 if(query&&![x.title,x.age,x.course,x.film,x.topic].join(' ').toLowerCase().includes(query))continue;
 if(filter==='review'&&!(row.reviewAt<=Date.now())||filter==='pin'&&!row.pinned)continue;
 count++;const b=button(x.title,()=>setCase(x),c===x?'on':'');b.append(el('small',(row.pinned?'★ · ':'')+(row.rounds?row.rounds+'회 풀이 · '+row.score+'/2':'미학습')));lib.append(b);}
 $('found').textContent=count+'개 증례';
 if(!count)lib.append(el('p','조건에 맞는 증례가 없습니다.'));
 $('stats').textContent=(token?'계정 서가':'게스트 연습')+' · 누적 '+Object.values(records).reduce((a,x)=>a+(x.rounds||0),0)+'회';
 $('nav').replaceChildren(...tabs.map(t=>button(t,()=>{tab=t;render()},t===tab?'on':'')));p.replaceChildren();
 const line=(k,v)=>{const n=el('div',undefined,'line');n.append(el('b',k),el('span',v));p.append(n)};
 const note=(s,w=false)=>p.append(el('p',s,'note'+(w?' warn':'')));
 function field(label,opts,key){const holder=el('label',label,'field'),s=el('select');s.append(new Option('선택하세요',''));opts.forEach((v,i)=>s.append(new Option(v,i)));s.value=draft[key]??'';s.onchange=()=>draft[key]=s.value===''?null:Number(s.value);holder.append(s);p.append(holder)}
 function run(label,fn,cls){const b=button(label,async()=>{if(busy)return;const epoch=session;busy=true;b.disabled=true;try{await fn(epoch)}catch(e){if(session===epoch)status(e.message)}finally{busy=false;render()}},cls);p.append(b)}
 async function save(action,payload,guest,epoch){const result=token?await api(action,{id:c.id,...payload}):guest;if(session!==epoch)return false;records[c.id]=result;return true}
 if(tab==='증례 훈련'){
 p.append(el('h2','첫 회진에서 무엇을 볼까요?'));line('초기 경과',c.course);line('영상 기록',c.film);
 field('가장 타당한 해석',c.options,'decision');field('해석을 지지하는 단서',c.evidence,'cue');
 run('추론 채점',async epoch=>{const {decision,cue}=draft;if(decision===null||cue===null)throw Error('해석과 단서를 모두 선택하세요.');
 const score=+(decision===c.answer) + +(cue===c.cueAnswer);if(await save('grade',{decision,cue},{...r,decision,cue,rounds:(r.rounds||0)+1,score,reviewAt:Date.now()+(score===2?3:0)*86400000},epoch))status(token?'채점 결과를 계정 서가에 저장했습니다.':'게스트 연습을 채점했습니다. 계정 저장은 로그인 후 이용하세요.');},'primary');
 if(r.rounds){note('최근 '+r.score+'/2 · '+c.inference);line('감별할 점',c.alternatives);line('복습 예정',new Date(r.reviewAt).toLocaleDateString('ko-KR'))}
 }else if(tab==='AI 튜터'){
 p.append(el('h2','내 추론을 질문으로 점검하기'));note('증례 훈련에서 고른 해석과 단서를 바탕으로 답합니다. 질문을 누르면 가상 증례와 선택 항목이 Gemini에 전송됩니다.');
 for(const [i,q] of questions.entries())run(q,async epoch=>{if(!token)throw Error('AI 튜터는 Google 로그인 후 이용할 수 있습니다.');if(draft.decision===null||draft.cue===null)throw Error('증례 훈련에서 해석과 단서를 먼저 선택하세요.');status('튜터가 단서를 검토하고 있습니다…');const tutor=await api('tutor',{id:c.id,...draft,question:i});if(session===epoch){records[c.id]={...records[c.id],tutor};status('튜터 답변을 내 서가에 저장했습니다.')}});
 if(r.tutor){line('나의 질문',questions[r.tutor.question]);note(r.tutor.reply);if(day===5)line('검토 기준','AI 생성 답변입니다. 근거 대조에서 실제 관찰 및 자료와 비교하세요.')}
 }else if(tab==='근거 대조'){
 p.append(el('h2','관찰과 추론 대조표'));line('관찰',c.film);line('추론',c.inference);line('대안',c.alternatives);line('추가 정보',c.missing);
 if(c.urgent||c.incomplete)note(c.urgent?'급성 악화 증례 · 즉시 의료진 평가가 우선입니다.':'자료 부족 · 진단을 보류하고 누락된 자료를 확인하세요.',true);
 for(const i of c.references){const a=el('a',sources[i].name);a.href=sources[i].url;a.target='_blank';a.rel='noopener';p.append(a,el('br'))}
 }else{
 p.append(el('h2','기록을 덮고 떠올려 보세요'));note(c.course+' — 감별에 도움이 될 영상 소견 또는 누락 정보는 무엇일까요?');
 p.append(button(flipped?'다시 가리기':'카드 뒤집기',()=>{flipped=!flipped;render()},'primary'));if(flipped){line('영상',c.film);line('확인할 점',c.missing)}
 }
 const tools=el('div',undefined,'tools');p.append(tools);
 run(r.pinned?'★ 고정 해제':'☆ 서가에 고정',async epoch=>{if(await save('pin',{value:!r.pinned},{...r,pinned:!r.pinned},epoch))status('서가를 갱신했습니다.')});tools.append(p.lastChild);
 if(day>=4)tools.append(button('증례 링크 복사',async()=>{try{await navigator.clipboard.writeText(location.href);status('현재 증례 링크를 복사했습니다.')}catch{status(location.href)}}));
}
for(const topic of new Set(cases.map(c=>c.topic)))$('topic').append(new Option(topic,topic));
$('search').oninput=render;$('topic').onchange=render;
mountStudio(c=>{tab='증례 훈련';setCase(c)},day);
$('filter').onchange=render;
function reset(){session++;token='';records={};for(const key in choices)delete choices[key];$('logout').hidden=true;$('signin').hidden=false;render()}
$('logout').onclick=()=>{google.accounts.id.disableAutoSelect();reset();status('로그아웃했습니다.')};
render();
try{
 const config=await (await fetch('/api/config')).json();
 for(let n=0;n<60&&!window.google?.accounts?.id;n++)await new Promise(r=>setTimeout(r,150));
 google.accounts.id.initialize({client_id:config.clientId,use_fedcm_for_button:true,callback:async login=>{reset();const epoch=session;token=login.credential;try{const rows=await api('load');if(session!==epoch)return;records=rows;$('signin').hidden=true;$('logout').hidden=false;status('내 학습 서가를 불러왔습니다.');render()}catch(e){reset();status(e.message)}}});
 google.accounts.id.renderButton($('signin'),{type:'standard',theme:'outline',locale:'ko'});
}catch{status('Google 로그인 연결을 확인한 뒤 새로고침하세요.')}
