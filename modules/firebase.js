import {loadAdmissions,resetAdmissions,admission} from './admissions.js';
import {firebaseConfig} from '../firebase-config.js';
import {adminConfig} from '../admin-config.js';
import {initializeApp} from '../vendor/firebase/firebase-app.js';
import {
  initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,browserSessionPersistence,onAuthStateChanged,connectAuthEmulator,createUserWithEmailAndPassword,signInWithEmailAndPassword,
  sendEmailVerification,sendPasswordResetEmail,reload,signOut,updatePassword,EmailAuthProvider,reauthenticateWithCredential
} from '../vendor/firebase/firebase-auth.js';
import {
  getFirestore,connectFirestoreEmulator,doc,collection,getDoc,getDocs,query,where,runTransaction,
  deleteDoc,setDoc,serverTimestamp,onSnapshot,collectionGroup,writeBatch
} from '../vendor/firebase/firebase-firestore.js';
import {clubs,clubById,lookKeys,findGood,isMunName,oneDay,loadClubDirectory} from './catalog.js';

const app=initializeApp(firebaseConfig);
export const auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence,browserSessionPersistence]}), db=getFirestore(app);
const emulator=adminConfig.emulator===true;
if(emulator){
  if(!['127.0.0.1','localhost'].includes(location.hostname)||!firebaseConfig.projectId.startsWith('demo-'))throw Error('A local project is required for tests.');
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  connectFirestoreEmulator(db,'127.0.0.1',8080);
}
export const developerUid='QTTZIpXc36Pdc6Tf5urjHcD84dV2';
export const backendOn=adminConfig.enabled===true;
export const ref=(...parts)=>doc(db,...parts);
export const list=(...parts)=>collection(db,...parts);
export const millis=stamp=>stamp?.toMillis?.()||0;
export let active=null;
export let phase='guest';
export let accountError='';
let firstAuth=true,previousUid='',selfDoc,workflowClient,bootUid;
const cards=new Map();

let subscriptions=[];
export const refreshSignal=()=>window.dispatchEvent(new Event('hc-data'));
const ready=new Promise(resolve=>onAuthStateChanged(auth,user=>{
  const uid=user?.uid||'';
  if(firstAuth){firstAuth=false;previousUid=uid;resolve();return;}
  if(previousUid&&uid!==previousUid){
    document.getElementById('root').replaceChildren();
    document.querySelector('dialog')?.close();
    stopLive();
    location.reload();
  }
  previousUid=uid;
}));
function requireUser() {
  const user=auth.currentUser;
  if(!user?.emailVerified)throw Error('Verify your email before continuing.');
  return user;
}
export function readable(error){
  const messages={
    'auth/invalid-email':'Enter a valid email address.','auth/invalid-credential':'Check your email and password.',
    'auth/wrong-password':'Check your current password.','auth/user-not-found':'Check your email and password.',
    'auth/email-already-in-use':'This email has an account. Log in or reset your password.',
    'auth/weak-password':'Choose a stronger password.','auth/too-many-requests':'Please wait a moment before trying again.',
    'auth/network-request-failed':'Check your connection to Firebase and try again.',
    'permission-denied':'Firebase denied this action. Check your membership and account permissions.',
    'unavailable':'Unable to reach Firebase. Check your connection and try again.'
  };
  return messages[error?.code]||error.message||'Please try again.';
}
export function localValue(key,fallback){
  try{return JSON.parse(localStorage.getItem('hcsky:'+active.id+':'+key))??fallback;}catch{return fallback;}
}
export function saveLocal(key,value){
  localStorage.setItem('hcsky:'+active.id+':'+key,JSON.stringify(value));
}
export async function callSchool(data){
  if(!backendOn)throw Error('This feature needs the optional school service. Club applications use Firestore.');
  if(!workflowClient){
    const {getFunctions,httpsCallable,connectFunctionsEmulator}=await import('../vendor/firebase/firebase-functions.js');
    const service=getFunctions(app,adminConfig.region);
    if(emulator)connectFunctionsEmulator(service,'127.0.0.1',5001);
    else{
      if(!adminConfig.recaptchaSiteKey)throw Error('The school service needs its App Check key.');
      const {initializeAppCheck,ReCaptchaV3Provider}=await import('../vendor/firebase/firebase-app-check.js');
      initializeAppCheck(app,{provider:new ReCaptchaV3Provider(adminConfig.recaptchaSiteKey),isTokenAutoRefreshEnabled:true});
    }
    workflowClient=httpsCallable(service,'adminPanel');
  }
  const uid=requireUser().uid;
  const response=await workflowClient(data);
  if(uid!==auth.currentUser?.uid)throw Error('The account changed during this request.');
  return response.data;
}
export const workflow=(operation,fields={})=>['apply','review'].includes(operation)
  ?admission(operation,fields):callSchool({action:'clubWorkflow',operation,...fields});
export async function accountAction(action,b){
  if(action==='login'){
    await signInWithEmailAndPassword(auth,b.email.trim(),b.password);
  }else if(action==='register'){
    const cred=await createUserWithEmailAndPassword(auth,b.email.trim(),b.password);
    try{await sendEmailVerification(cred.user);}catch{sessionStorage.setItem('verify-warning','true');}
  }else if(action==='reset')await sendPasswordResetEmail(auth,b.email.trim());
  else if(action==='resend')await sendEmailVerification(auth.currentUser);
  else if(action==='verify'){
    const user=auth.currentUser;await reload(user);
    if(!user.emailVerified)throw Error('Open the verification link in your email, then try again.');
    await user.getIdToken(true);
  }else if(action==='logout')await signOut(auth);
  else if(action==='password'){
    const user=requireUser();
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,b.current));
    await updatePassword(user,b.password);
  }else if(action==='finish'||action==='profile')await saveProfile(b,action==='finish');
}
function usernameValue(input){
  const name=input.trim();
  if(!name||name.length>32||/[/\u0000-\u001f\u007f]/.test(name)||['.','..'].includes(name)||/^__.*__$/.test(name))
    throw Error('Enter a username of up to 32 characters without a slash.');
  return name;
}
async function saveProfile(b,create){
  const user=requireUser(),uid=user.uid;
  const username=usernameValue(b.handle),usernameNormalized=username.toLowerCase();
  const users=ref('users',uid),reservation=ref('usernames',usernameNormalized);
  await runTransaction(db,async tx=>{
    const profile=(await tx.get(users)).data();
    if(create&&profile)throw Error('This account already has a profile. Refresh to open it.');
    if(!create&&!profile)throw Error('Your account needs a profile.');
    const nameChanged=create||profile.username!==username;
    if(nameChanged){
      const other=(await tx.get(reservation)).data();
      if(other&&other.uid!==uid)throw Error('This username is already taken.');
      if(profile?.usernameNormalized&&profile.usernameNormalized!==usernameNormalized){
        const old=ref('usernames',profile.usernameNormalized);
        if((await tx.get(old)).data()?.uid===uid)tx.delete(old);
      }
      if(other)tx.update(reservation,{username});
      else tx.set(reservation,{uid,username,usernameNormalized,createdAt:serverTimestamp()});
      if(create){
        const realName=b.name.trim();
        if(realName.length<2||!b.className.trim())throw Error('Enter your name, grade and class.');
        tx.set(users,{uid,email:user.email,realName,username,usernameNormalized,grade:b.grade,className:b.className.trim(),role:'student',createdAt:serverTimestamp()});
      }else tx.update(users,{username,usernameNormalized});
    }
    if(!create){
      if(nameChanged||b.publish)tx.set(ref('publicProfiles',uid),{uid,username,displayName:profile.realName,photoURL:profile.photoURL||'',updatedAt:serverTimestamp()});
      if(b.photo!==undefined)tx.set(ref('clubLooks',uid),{photo:b.photo,icon:b.emoji||''},{merge:true});
    }
  });
  if(create)await setDoc(ref('publicProfiles',uid),{uid,username,displayName:b.name.trim(),photoURL:'',updatedAt:serverTimestamp()}).catch(()=>{});
  cards.delete(uid);selfDoc=null;
}
const optional=async(p,fallback)=>{try{return await p;}catch{return fallback;}};
const read=(...path)=>getDoc(ref(...path)).then(s=>s.data());
function person(id,p={},looks={},title={},balance=null){
  return {id,name:p.realName||p.displayName||p.username||'Member',handle:p.username||'',
    joined:millis(p.createdAt),photo:looks.photo||(looks.icon?'':p.photoURL)||'',emoji:looks.icon||'',
    role:id===developerUid?'owner':title.title==='teacher'?'teacher':'student',
    leads:title.title==='leader'?[title.club]:[],balance:Number.isSafeInteger(balance)&&balance>=0?balance:null,
    look:lookKeys.map((key,slot)=>findGood(looks[key])?.slot===slot?looks[key]:'')};
}
export async function profile(id,fallback={},force=false){
  if(id===active?.id)return active;
  const cached=cards.get(id);
  if(!force&&cached&&Date.now()-cached.time<90000&&(!fallback.username||cached.fallback?.username))return cached.record;
  if(cached)fallback={...cached.fallback,...fallback};
  const record=Promise.all(['publicProfiles','clubLooks','clubTitles','orbBalances'].map(name=>optional(read(name,id),null)))
    .then(([p,looks,title,balance])=>person(id,p||fallback,looks||{},title||{},balance?.balance));
  cards.set(id,{time:Date.now(),record,fallback});return record;
}
export async function friendCode(){
  const user=requireUser(),uid=user.uid;
  const start=crypto.getRandomValues(new Uint32Array(1))[0]%10000;
  for(let i=0;i<10000;i++){
    const code=String((start+7919*i)%10000).padStart(4,'0');
    const result=await runTransaction(db,async tx=>{
      const mine=ref('friendIds',uid),candidate=ref('friendCodes',code);
      const known=(await tx.get(mine)).data();
      if(known)return known.code;
      if((await tx.get(candidate)).exists())return '';
      tx.set(candidate,{uid});tx.set(ref('friendContacts',code),{email:user.email});tx.set(mine,{code});
      return code;
    });
    if(result)return result;
  }
  throw Error('The friend code directory is full.');
}
export async function lookup(code) {
  const uid=requireUser().uid;
  if(!/^\d{4}$/.test(code)||code===active.code)throw Error('Use your friend’s four-digit code.');
  try{await setDoc(ref('friendLookups',uid),{code,at:serverTimestamp()});}
  catch(error){if(error.code==='permission-denied')throw Error('Wait ten seconds between friend lookups.');throw error;}
  const found=await read('friendCodes',code);
  if(!found)throw Error('There’s no match for that code.');
  const [p,contact]=await Promise.all([profile(found.uid),read('friendContacts',code)]);
  return {...p,email:contact?.email||''};
}
export async function connectFriend({code,target}){
  const user=requireUser();
  const own=active.code||await friendCode();
  if(own===code||(await read('friendCodes',code))?.uid!==target)throw Error('Check the code again.');
  const [a,b]=[code,own].sort(),people=a===own?[user.uid,target]:[target,user.uid];
  const room=ref('friendRooms',a+'-'+b);
  try{await setDoc(room,{a,b,people});}
  catch(error){if(error.code!=='permission-denied'||!(await getDoc(room)).exists())throw error;}
}
export const friendRooms=new Map();
async function friendships(uid){
  const snap=await getDocs(query(list('friendRooms'),where('people','array-contains',uid)));
  friendRooms.clear();
  return Promise.all(snap.docs.map(async row=>{
    const peer=row.data().people.find(other=>other!==uid);
    friendRooms.set(peer,row.id);
    return {...await profile(peer),accepted:true,unread:0};
  }));
}
export async function walletAction(action,b){
  const uid=requireUser().uid;
  if(action==='wearSet'){
    if(!Array.isArray(b.look)||b.look.length!==4||b.look.some((id,slot)=>id&&(!active.owned.includes(id)||findGood(id)?.slot!==slot)))throw Error('Only owned pieces can be equipped.');
    await setDoc(ref('clubLooks',uid),Object.fromEntries(lookKeys.map((key,i)=>[key,b.look[i]])),{merge:true});
    cards.delete(uid);return;
  }
  const offer=findGood(b.sku);
  if(action!=='claim'&&!offer)throw Error('Select a shop item.');
  if(action==='wear'){
    await setDoc(ref('clubLooks',uid),{[lookKeys[offer.slot]]:b.remove?'':offer.id},{merge:true});
    cards.delete(uid);return;
  }
  const wallet=ref('orbWallets',uid);
  const transaction=mirror=>runTransaction(db,async tx=>{
    const old=(await tx.get(wallet)).data();
    let balance=old?.balance||0;
    const owned=old?.owned||[];
    if(action==='claim'){
      if(Date.now()<millis(old?.claimed)+oneDay)throw Error('Your next daily reward is still charging.');
      balance+=10;tx.set(wallet,{balance,owned,claimed:serverTimestamp()});
    }else{
      if(owned.includes(offer.id))return;
      if(balance<offer.price)throw Error('You need more Orbs.');
      balance-=offer.price;tx.update(wallet,{balance,owned:[...owned,offer.id]});
    }
    if(mirror)tx.set(ref('orbBalances',uid),{balance});
  });
  try{await transaction(true);}
  catch(error){if(error.code!=='permission-denied')throw error;await transaction(false);}
}
export async function assign(b){
  if(requireUser().uid!==developerUid||b.target===developerUid)throw Error('Developer access required.');
  const row=ref('clubTitles',b.target);
  if(b.role==='student')await deleteDoc(row);
  else await setDoc(row,{title:b.role,club:b.role==='leader'?b.club:''});
  cards.delete(b.target);
}
export async function leave(club){
  const uid=requireUser().uid;
  await runTransaction(db,async tx=>{
    const normal=ref('users',uid,'memberships',club),stats=ref('communityStats',club);
    const m=(await tx.get(normal)).data();
    if(!m)return;
    if(m.role!=='member')throw Error('Transfer ownership before you leave.');
    const count=(await tx.get(stats)).data()?.memberCount;
    if(!count)throw Error('Member count unavailable.');
    tx.delete(normal);tx.update(stats,{memberCount:count-1,updatedAt:serverTimestamp()});
  });
}
export async function peopleData(){
  if(requireUser().uid!==developerUid)throw Error('Developer access required.');
  const snapshot=await getDocs(list('users'));
  return snapshot.docs.map(r=>({id:r.id,name:r.data().realName,handle:r.data().username,email:r.data().email}));
}
export async function historyFor(uid){
  if(requireUser().uid!==developerUid)throw Error('Developer access required.');
  const condition=where('authorId','==',uid);
  const history=await Promise.all([getDocs(query(list('posts'),condition)),getDocs(query(collectionGroup(db,'replies'),condition))]);
  const parents=new Map();
  for(const row of history[1].docs){
    const parent=row.ref.parent.parent;
    if(!parents.has(parent.id))parents.set(parent.id,getDoc(parent).then(s=>s.data()));
  }
  await Promise.all([...parents].map(async ([id,result])=>parents.set(id,await result)));
  return history.flatMap((snap,i)=>snap.docs.map(r=>{
    const d=r.data();
    const pid=i?r.ref.parent.parent.id:r.id,parent=i?parents.get(pid):d;
    return {id:i?pid+'~'+r.id:r.id,created:millis(d.createdAt),text:d.content||d.attachment?.name||'',club:parent?.communityId,channel:parent?.channelId,removed:d.deleted||parent?.deleted,kind:i?'Reply':'Post'};
  }));
}
export function stopLive(){
  subscriptions.forEach(stop=>stop());subscriptions=[];
  resetAdmissions();cards.clear();friendRooms.clear();
}
export function observe(source,callback,fail=()=>{}){
  const stop=onSnapshot(source,callback,fail);subscriptions.push(stop);return stop;
}
function watchAccount(uid){
  for(const name of ['clubTitles','orbWallets','clubLooks','users']){
    let first=true;
    observe(ref(name,uid),()=>{
      if(first){first=false;return;}
      if(name==='users')selfDoc=null;
      if(name==='clubTitles')location.reload();else refreshSignal();
    });
  }
  for(const source of [list('communities'),list('communityStats'),list('users',uid,'memberships'),list('users',uid,'clubNotices'),query(list('friendRooms'),where('people','array-contains',uid))]){
    let first=true;
    observe(source,()=>{if(!first)refreshSignal();first=false;});
  }
}
export async function fetchState(){
  await ready;
  const user=auth.currentUser;
  const data={counts:{},events:[],me:null,joined:[],requests:[],friends:[],notices:[],goals:[],unread:{},backend:backendOn};
  if(!user){phase='guest';active=null;return data;}
  if(!user.emailVerified){phase='verify';return data;}
  const uid=user.uid;
  try{
    if(!selfDoc){
      const token=await user.getIdTokenResult();
      if(!token.claims.email_verified)await user.getIdToken(true);
      selfDoc=await read('users',uid);
    }
    if(!selfDoc){phase='finish';return data;}
  }catch(error){phase='error';accountError=readable(error);return data;}
  const [title,looks,wallet,code,members,stats,custom,notices,school]=await Promise.all([
    optional(read('clubTitles',uid),{}),optional(read('clubLooks',uid),{}),optional(read('orbWallets',uid),null),
    optional(read('friendIds',uid),{}),optional(getDocs(list('users',uid,'memberships')),null),
    optional(getDocs(list('communityStats')),null),optional(getDocs(list('communities')),null),
    optional(getDocs(list('users',uid,'clubNotices')),null),backendOn?optional(workflow('inbox'),null):null
  ]);
  if(uid!==auth.currentUser?.uid)throw Error('Account changed. Reopening…');
  const me=person(uid,selfDoc,looks||{},title||{},wallet===null?null:wallet?.balance??0);
  active=data.me={...me,email:user.email,code:code?.code,lastClaim:millis(wallet?.claimed),owned:wallet?.owned||[]};
  data.friends=await optional(friendships(uid),[]);
  for(const row of stats?.docs||[]){
    const n=row.data().memberCount;
    if(Number.isSafeInteger(n)&&n>=0)data.counts[row.id]=n;
  }
  if(custom)loadClubDirectory(custom.docs);
  data.joined=(members?.docs||[]).filter(row=>clubById(row.id)).map(row=>({club:row.id,level:me.leads.includes(row.id)?'leader':'member',job:row.data().clubRole||'Member',duties:row.data().duties||'',owner:row.data().role==='owner'}));
  data.membershipsError=!members;
  data.backend=!!school;
  let inbox=null;
  try{
    inbox=await loadAdmissions(me,data.joined);
    if(school)Object.assign(inbox,{invitations:school.invitations||[],goals:school.goals||[]});
  }catch(error){
    data.admissionError=error.code==='permission-denied'
      ?'Firebase denied access to club applications. Ask the developer to check the Sky 2 Firestore rules.'
      :'Could not load club applications. Check your connection and try again.';
  }
  data.inbox=inbox;
  if(inbox){
    data.requests=inbox.reviews||[];
    for(const row of inbox.own||[])if(!data.joined.some(m=>m.club===row.club)&&clubById(row.club)&&row.state!=='approved')data.joined.push({club:row.club,level:row.state});
    data.goals=(inbox.goals||[]).map(g=>({club:g.club,id:g.club,title:g.goal,due:Date.parse(g.milestones.at(-1).date+'T23:59:59+08:00'),
      steps:g.milestones.map(step=>({name:step.label,due:Date.parse(step.date+'T23:59:59+08:00'),done:!!step.progress,progress:step.progress}))}));
  }
  data.notices=(notices?.docs||[]).map(r=>({id:r.id,body:r.data().text,created:millis(r.data().createdAt),route:'#requests',seen:false}));
  for(const row of inbox?.own||[]){
    if(!['approved','declined'].includes(row.state))continue;
    const club=clubById(row.club);
    data.notices.push({id:'decision-'+club.id,body:club.name+' · Request '+row.state+(row.reason?' — '+row.reason:''),
      route:'#requests',created:millis(row.reviewedAt),seen:false});
  }
  phase='member';
  if(bootUid!==uid){bootUid=uid;watchAccount(uid);}
  return data;
}
export const dismissNotice=id=>deleteDoc(ref('users',requireUser().uid,'clubNotices',id));

export async function createClub(input){
  const uid=requireUser().uid;
  if(uid!==developerUid)throw Error('Developer access required.');
  const name=input.name.trim(),icon=input.icon.trim(),description=input.description.trim();
  if(!icon||name.length<2||!description)throw Error('Enter a club name, icon and description.');
  if(isMunName(name)||clubs.some(c=>c.name.toLowerCase()===name.toLowerCase()))throw Error('This club already exists.');
  const club=doc(list('communities'));
  const channels=['general','announcements','resources'].map(id=>({id,name:id,description:name+' · '+id}));
  const batch=writeBatch(db);
  batch.set(club,{name,icon,description,category:input.category,channels,ownerId:uid,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.set(ref('communityStats',club.id),{memberCount:1,updatedAt:serverTimestamp()});
  batch.set(ref('users',uid,'memberships',club.id),{communityId:club.id,role:'owner',joinedAt:serverTimestamp()});
  await batch.commit();
  return club.id;
}
