const $=id=>document.getElementById(id);
const node=(tag,text)=>{
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
};
let token=null;
let quiz=null;
let config=null;
let started=0;
let clock=null;
let flagsOnly=false;
const historyKey='kmle-rounds-v1';
function historyEntries(){
  try{return JSON.parse(localStorage.getItem(historyKey))||[];}catch{return [];}
}
function drawHistory(){
  const rows=historyEntries();
  $('history').replaceChildren(...rows.map(row=>{
    const entry=node('div','');
    const bar=document.createElement('meter');
    bar.max=5;bar.value=row.score;bar.setAttribute('aria-label','점수');
    entry.append(node('span',row.label),bar,node('strong',row.score+' / 5'));
    return entry;
  }));
  $('clear-history').hidden=!rows.length;
  if(!rows.length)$('history').textContent='첫 세트를 채점하면 이 기기에 기록됩니다.';
}
function updateProgress(){
  const count=$('items').querySelectorAll('input:checked').length;
  $('progress').textContent='응답 '+count+' / 5';
}
function filterFlags(){
  for(const field of $('items').children)field.hidden=flagsOnly&&!field.classList.contains('marked');
  $('flagged').setAttribute('aria-pressed',String(flagsOnly));
}
$('flagged').onclick=()=>{flagsOnly=!flagsOnly;filterFlags();};
$('items').addEventListener('change',updateProgress);
document.querySelectorAll('[data-topic]').forEach(button=>button.onclick=()=>{$('topics').value=button.dataset.topic;$('topics').focus();});
$('clear-history').onclick=()=>{localStorage.removeItem(historyKey);drawHistory();};
drawHistory();

async function api(path,body){
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const result=await fetch('/api/'+path,{method:'POST',headers,body:JSON.stringify(body||{})});
  const data=await result.json();
  if(!result.ok)throw new Error(data.error||'다시 시도해 주세요.');
  return data;
}
let historyController=null;
async function followHistory(){
  historyController?.abort();
  const controller=new AbortController();
  historyController=controller;
  $('cloud-panel').hidden=false;
  $('cloud-history').replaceChildren();
  $('cloud-state').textContent='Firestore에서 기록을 불러오는 중입니다.';
  while(!controller.signal.aborted){
    try{
      const response=await fetch('/api/history',{method:'POST',headers:{Authorization:'Bearer '+token},signal:controller.signal});
      if(response.status===401){$('cloud-state').textContent='기록을 보려면 다시 로그인해 주세요.';return;}
      if(!response.ok)throw new Error('history');
      const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending='';
      for(;;){
        const {value,done}=await reader.read();
        if(done||controller.signal.aborted)break;
        pending+=value;
        const lines=pending.split('\n');pending=lines.pop();
        for(const line of lines){
          if(!line)continue;
          const event=JSON.parse(line);
          if(event.error)throw new Error('history');
          $('cloud-state').textContent='Firestore 실시간 연결 · 최근 7회';
          const rows=event.attempts;
          $('cloud-history').replaceChildren(...rows.map(row=>{
            const entry=node('p','');
            const date=new Date(row.time).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
            entry.append(node('strong',row.score+' / 5'),node('span',date+' · '+(row.source==='gemini'?'생성':'샘플')+' · '+(row.missed.length?'오답 '+row.missed.join(', ')+'번':'전부 정답')));
            return entry;
          }));
          if(!rows.length)$('cloud-history').textContent='로그인한 상태에서 채점하면 여기에 기록됩니다.';
        }
      }
    }catch{
      if(controller.signal.aborted)return;
      $('cloud-state').textContent='연결이 끊겨 다시 연결하는 중입니다.';
      await new Promise(resolve=>setTimeout(resolve,5000));
    }
  }
}
async function signIn(login){
  token=login.credential;
  try{
    await api('session');
    void followHistory();
    $('session').textContent='Google 로그인 확인됨';
    $('signout').hidden=false;
    $('signin').hidden=true;
    $('generate-button').disabled=!config.generation;
    $('status').textContent=config.generation?'키워드를 입력해 문제를 만들 수 있습니다.':'생성 서비스 연결을 확인 중입니다.';
  }catch(error){
    token=null;
    $('status').textContent=error.message;
  }
}
$('signout').addEventListener('click',()=>{
  historyController?.abort();$('cloud-panel').hidden=true;$('cloud-history').replaceChildren();
  token=null;quiz=null;clearInterval(clock);
  $('session').textContent='교육용 가상 증례';
  $('signout').hidden=true;
  $('signin').hidden=false;
  $('generate-button').disabled=true;
  $('quiz').hidden=true;
  $('status').textContent='로그아웃했습니다.';
});
async function setup(){
  try{
    config=await fetch('/api/config').then(r=>r.json());
    if(!config.clientId){$('signin').textContent='Google 로그인 연결을 확인 중입니다.';return;}
    for(let i=0;i<30&&!window.google?.accounts?.id;i++)await new Promise(r=>setTimeout(r,200));
    if(!window.google?.accounts?.id){$('signin').textContent='로그인 버튼을 불러오지 못했습니다. 새로고침해 주세요.';return;}
    google.accounts.id.initialize({client_id:config.clientId,callback:signIn,auto_select:false,use_fedcm_for_button:true});
    google.accounts.id.renderButton($('signin'),{type:'standard',theme:'outline',text:'signin_with',locale:'ko'});
  }catch{$('signin').textContent='서비스 설정을 불러오지 못했습니다.';}
}

function render(items,source){
  $('quiz').hidden=false;
  $('retry').hidden=true;
  $('flagged').disabled=false;
  $('quiz-title').textContent=source==='gemini'?'Gemini 생성 문제':'샘플 문제 · 신생아 호흡곤란';
  $('score').textContent='';
  $('answers').querySelector('button').disabled=false;
  $('items').replaceChildren(...items.map(({stem,options},i)=>{
    const field=document.createElement('fieldset');
    field.append(node('legend',`${i+1}. ${stem}`));
    const mark=node('button','☆ 다시 볼 문제');
    mark.className='mark';mark.type='button';mark.setAttribute('aria-pressed','false');
    mark.onclick=()=>{const on=field.classList.toggle('marked');mark.setAttribute('aria-pressed',String(on));mark.textContent=on?'★ 표시됨':'☆ 다시 볼 문제';filterFlags();};
    field.append(mark);
    for(const [j,option] of options.entries()){
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='radio';input.name='q'+i;input.value=j;input.required=true;
      label.append(input,node('span',option));
      field.append(label);
    }
    return field;
  }));
}
async function start(path,body){
  const sampleButton=$('sample'),generateButton=$('generate-button');
  sampleButton.disabled=generateButton.disabled=true;
  $('status').textContent=path==='generate'?'Gemini가 5문항을 만들고 있습니다.':'샘플을 불러옵니다.';
  try{
    quiz=await api(path,body);
    render(quiz.items,quiz.source);
    flagsOnly=false;filterFlags();updateProgress();
    started=Date.now();clearInterval(clock);
    const tick=()=>{const seconds=Math.floor((Date.now()-started)/1000);$('elapsed').textContent='풀이 시간 '+Math.floor(seconds/60)+'분 '+seconds%60+'초';};
    tick();clock=setInterval(tick,1000);
    $('status').textContent='다섯 문항에 답하면 채점할 수 있습니다.';
  }catch(error){$('status').textContent=error.message;}
  finally{
    sampleButton.disabled=false;
    generateButton.disabled=!token||!config?.generation;
  }
}
$('sample').addEventListener('click',()=>start('sample',{}));
$('generate').addEventListener('submit',event=>{
  event.preventDefault();
  start('generate',{keywords:$('topics').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean)});
});
$('answers').querySelector('button[type=submit]').addEventListener('click',()=>{flagsOnly=false;filterFlags();});
$('answers').addEventListener('submit',async event=>{
  event.preventDefault();
  const submitting=quiz;
  if(!submitting)return;
  const fields=new FormData(event.currentTarget);
  const button=event.currentTarget.querySelector('button');
  button.disabled=true;
  try{
    const result=await api('grade',{id:submitting.id,answers:submitting.items.map((_,i)=>Number(fields.get('q'+i)))});
    if(quiz!==submitting)return;
    const nodes=[...$('items').children];
    result.results.forEach((row,i)=>{
      const labels=[...nodes[i].querySelectorAll('label')];
      labels[row.answer].classList.add('key');
      nodes[i].querySelectorAll('input').forEach(input=>input.disabled=true);
      const detail=node('div','');
      detail.className='explanation';
      detail.append(node('strong',row.correct?'정답':'오답'),node('p',row.explanation));
      const list=node('ul','');
      row.distractors.forEach((reason,j)=>list.append(node('li',`${j+1}번. ${reason}`)));
      detail.append(list);
      nodes[i].append(detail);
    });
    const missed=result.results.map((row,i)=>row.correct?-1:i).filter(i=>i>=0);
    $('retry').hidden=!missed.length;
    $('retry').onclick=()=>{
      $('retry').hidden=true;
      flagsOnly=false;filterFlags();$('flagged').disabled=true;
      $('score').textContent='오답 '+missed.length+'문항 복습';
      $('items').querySelectorAll('fieldset').forEach((field,i)=>{
        field.hidden=!missed.includes(i);
        if(field.hidden)return;
        field.querySelector('.explanation').hidden=true;
        field.querySelector('.key').classList.remove('key');
        const mark=field.querySelector('.mark');mark.hidden=true;
        field.querySelectorAll('input').forEach(input=>{input.disabled=false;input.checked=false;});
        const check=node('button','복습 답 확인');check.type='button';
        check.onclick=()=>{
          const selected=field.querySelector('input:checked');if(!selected){field.querySelector('input').focus();return;}
          const row=result.results[i];const detail=field.querySelector('.explanation');
          detail.querySelector('strong').textContent=Number(selected.value)===row.answer?'복습 정답':'복습 오답';
          detail.hidden=false;field.querySelectorAll('label')[row.answer].classList.add('key');
          field.querySelectorAll('input').forEach(input=>input.disabled=true);check.remove();
        };field.append(check);
      });
    };
    clearInterval(clock);flagsOnly=false;filterFlags();
    if(!result.cloudSaved){
    const rows=historyEntries();
    rows.unshift({label:new Date().toLocaleDateString('ko-KR')+' · '+(submitting.source==='gemini'?'생성':'샘플'),score:result.score});
    try{localStorage.setItem(historyKey,JSON.stringify(rows.slice(0,7)));}catch{}
    drawHistory();
    }
    $('score').textContent=`점수 ${result.score} / 5${result.cloudSaved?" · Firestore 저장 완료":""}`;
  }catch(error){
    $('score').textContent=error.message;
    button.disabled=false;
  }
});
setup();
