import {Firestore} from '@google-cloud/firestore';

const db = new Firestore({projectId:'gen-lang-client-0925222542', databaseId:'kmle-rounds'});

function historyFor(owner) {
  return db.collection('learners').doc(owner);
}

export async function saveAttempt(owner, attempt) {
  const ref = historyFor(owner);
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const rows = snapshot.get('attempts') || [];
    if (rows.some(row => row.id === attempt.id)) return;
    const attempts = [...rows, attempt].sort((a,b) => b.time - a.time).slice(0,7);
    transaction.set(ref, {attempts});
  });
}

export function streamHistory(owner, res) {
  res.type('application/x-ndjson');
  res.set('Cache-Control','private, no-store');
  res.flushHeaders();
  const unsubscribe = historyFor(owner).onSnapshot(snapshot => {
    res.write(JSON.stringify({attempts:snapshot.get('attempts') || []}) + '\n');
  }, error => {
    console.warn('Firestore history listener',error.code);
    res.end(JSON.stringify({error:'클라우드 기록을 불러오지 못했습니다.'}) + '\n');
  });
  const timer = setTimeout(() => res.end(), 240000);
  res.on('close', () => {clearTimeout(timer);unsubscribe();});
}
