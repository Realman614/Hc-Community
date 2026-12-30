// This workflow uses Firestore directly. Other school services are independent.
import {query,where,getDocs,increment,onSnapshot,writeBatch,serverTimestamp,setDoc}
  from '../vendor/firebase/firebase-firestore.js';
import {auth,active,ref,list,db,developerUid,refreshSignal} from './firebase.js';
import {clubById} from './catalog.js';

const key=(club,uid)=>club+':'+uid;
const requestRef=(club,uid)=>ref('clubApplications',key(club,uid));
let scope='',stops=[];
export function resetAdmissions(){
  for(const stop of stops)stop();
  scope='';stops=[];
}
export async function loadAdmissions(me,memberships){
  const admin=me.id===developerUid;
  const led=me.leads.find(id=>memberships.some(m=>m.club===id))||'';
  const source=list('clubApplications');
  const own=query(source,where('uid','==',me.id));
  const pending=admin?query(source,where('state','==','pending')):led?query(source,where('club','==',led)):null;
  const queries=pending?[own,pending]:[own];
  const next=me.id+':'+led;
  if(scope!==next){
    resetAdmissions();scope=next;
    for(const q of queries){
      let first=true;
      stops.push(onSnapshot(q,()=>{if(!first)refreshSignal();first=false;},()=>{if(!first)refreshSignal();}));
    }
  }
  const [a,b]=await Promise.all(queries.map(q=>getDocs(q)));
  const rows=snap=>(snap?.docs||[]).map(doc=>doc.data()).filter(r=>clubById(r.club));
  return {admin,led,invitations:[],own:rows(a),reviews:rows(b).filter(r=>r.state==='pending')};
}
export async function admission(action,b){
  const user=auth.currentUser;
  if(!user?.emailVerified||user.uid!==active?.id||!clubById(b.club))throw Error('Reopen the club and try again.');
  const uid=user.uid,club=b.club;
  try{
    if(action==='apply'){
      await setDoc(requestRef(club,uid),{uid,club,name:active.name,state:'pending',createdAt:serverTimestamp()});
      return;
    }
    if(action!=='review'||!['approve','decline'].includes(b.decision))throw Error('Choose a decision.');
    const approve=b.decision==='approve',reason=approve?'':(b.reason||'').trim();
    if(!approve&&!reason)throw Error('Please give the student a reason.');
    const role=approve?(b.role||'').trim()||'Member':'',duties=approve?(b.duties||'').trim():'';
    const target=b.target,batch=writeBatch(db);
    batch.update(requestRef(club,target),{state:approve?'approved':'declined',reviewer:uid,
      reviewedAt:serverTimestamp(),role,duties,reason});
    if(approve){
      batch.set(ref('users',target,'memberships',club),{communityId:club,role:'member',
        joinedAt:serverTimestamp(),clubRole:role,duties});
      batch.set(ref('clubIntake',club),{uid:target,at:serverTimestamp()});
      batch.set(ref('communityStats',club),{memberCount:increment(1),updatedAt:serverTimestamp()},{merge:true});
    }
    await batch.commit();
  }catch(error){
    if(error.code!=='permission-denied')throw error;
    refreshSignal();
    throw Error('Firebase did not save this change. Refresh Membership to check the latest decision and your access.');
  }
}
