import {Firestore,FieldValue} from '@google-cloud/firestore';
import {cases,answers,decisions,cues,questions} from './public/nicu/cases.mjs';
const db=new Firestore({projectId:'gen-lang-client-0925222542',databaseId:'kmle-rounds'});
export const tutorRules='의대생의 가상 신생아 증례 소크라테스 튜터. 한국어 세 문장 이하. 관찰 하나와 그 한계를 짚고 학생에게 질문으로 마친다. 확정 진단, 처방, 용량, 인용 및 PMID를 만들지 않는다. 제공된 정보만 사용하고 누락은 명시한다. 개인정보 금지, 배경에 따른 추정 금지, 안전과 환각 방지, 근거 설명, 지도자의 최종 검토, 학생의 자발적 AI 사용 및 사후 검토를 지킨다.';
export function addNicu(app,{identity,rate,geminiKey,model}){
 app.post('/api/nicu/:action',async(req,res)=>{
  const owner=await identity(req);
  if(!owner)return res.status(401).json({error:'Google 로그인이 필요합니다.'});
  const ref=db.collection('nicuLearners').doc(owner).collection('cases');
  const {id,decision,cue,question,value}=req.body;
  const c=cases.find(x=>x.id===id),validIndex=x=>Number.isInteger(x)&&x>=0&&x<4;
  const action=req.params.action;
  try{
   if(action==='load'){
    const rows=await ref.get();return res.json(Object.fromEntries(rows.docs.map(d=>[d.id,d.data()])));
   }
   if(!c)return res.status(400).json({error:'증례를 확인하세요.'});
   const doc=ref.doc(id);
   if(action==='pin'&&typeof value==='boolean')await doc.set({pinned:value},{merge:true});
   else if(action==='grade'&&validIndex(decision)&&validIndex(cue)){
    const score=Number(decision===answers[id])+Number(cue===answers[id]);
    await doc.set({rounds:FieldValue.increment(1),score,decision,cue,reviewAt:Date.now()+(score===2?3:0)*86400000,updated:Date.now()},{merge:true});
   }else if(action==='tutor'&&Number.isInteger(question)&&questions[question]&&validIndex(decision)&&validIndex(cue)){
    if(!rate('nicu:'+owner,15,3600000)||!rate('nicu-global',100,3600000))return res.status(429).json({error:'시간당 질문 한도에 도달했습니다.'});
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':geminiKey},signal:AbortSignal.timeout(45000),body:JSON.stringify({system_instruction:{parts:[{text:tutorRules}]},contents:[{parts:[{text:JSON.stringify({case:c,student:[decisions[decision],cues[cue]],question:questions[question]})}]}],generationConfig:{temperature:0.2,maxOutputTokens:1300}})});
    if(!r.ok)throw Error('model '+r.status);
    const body=await r.json(),reply=body.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('').trim();
    if(!reply)throw Error('empty');
    const tutor={reply:reply.slice(0,1800),question,time:Date.now()};
    await doc.set({tutor},{merge:true});return res.json(tutor);
   }else return res.status(400).json({error:'선택 항목을 확인하세요.'});
   return res.json((await doc.get()).data());
  }catch(e){console.warn('NICU',action,e.code||e.message);return res.status(503).json({error:'연결이 지연되고 있습니다. 잠시 후 다시 시도하세요.'});}
 });
}
