import {active,db,ref,list,profile,friendRooms,localValue,saveLocal,millis,readable} from './firebase.js';
import {clubs,clubById} from './catalog.js';
import {query,where,orderBy,limitToLast,onSnapshot,getDoc,getDocs,writeBatch,Bytes,setDoc,deleteDoc,serverTimestamp} from '../vendor/firebase/firebase-firestore.js';

// Keep a single live post stream per readable club. Subscribe to reactions
// and replies only for the posts being viewed. Never cache message text on disk.
const streams=new Map(),children=new Map(),direct=new Map(),errors=new Map();
let snapshot,noticeTimer,syncVersion=0;
const notify=()=>{
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{
    if(!active||!snapshot)return;
    derive(snapshot);
    window.dispatchEvent(new Event('hc-thread'));
  },65);
};
function watch(key,source,store){
  if(store.has(key))return store.get(key);
  const entry={rows:[]};
  entry.ready=new Promise(resolve=>{
    entry.settle=resolve;
    let first=true,sending=false;
    entry.stop=onSnapshot(source,{includeMetadataChanges:true},result=>{
      if(!first&&!result.docChanges().length&&sending===result.metadata.hasPendingWrites)return;
      sending=result.metadata.hasPendingWrites;
      entry.rows=result.docs.map(doc=>({pending:doc.metadata.hasPendingWrites,id:doc.id,d:doc.data({serverTimestamps:'estimate'})}));
      errors.delete(key);
      resolve();
      if(!first||store===streams)notify();
      first=false;
    },err=>{
      entry.rows=[];errors.set(key,readable(err));resolve();notify();
    });
  });
  store.set(key,entry);
  return entry;
}
function trim(store,allowed){
  for(const [key,source] of store)if(!allowed.has(key)){
    source.stop();source.settle();store.delete(key);errors.delete(key);
  }
}
function allPosts(){
  const rows=[];
  for(const [club,source] of streams)for(const {id,d,pending} of source.rows){
    if(d.deleted||!clubById(club)||d.communityId!==club)continue;
    const likes=children.get('likes/'+id)?.rows||[];
    const responses=likes.length?[{emoji:'❤️',count:likes.length,mine:likes.some(r=>r.id===active.id)}]:[];
    const basic={club,channel:d.channelId};
    const parent={...basic,id,pending,uid:d.authorId,author:d.authorName,handle:d.authorUsername,
      text:d.content,created:millis(d.createdAt),locked:d.locked,pinned:d.pinned,
      filename:d.attachment?.name,bytes:d.attachment?.size,parts:d.attachment?.parts,responses};
    rows.push(parent);
    for(const {id:rid,d:r,pending:rp} of children.get('replies/'+id)?.rows||[]){
      if(!r.deleted)rows.push({...basic,id:id+'~'+rid,parent:id,pending:rp,uid:r.authorId,author:r.authorName,handle:r.authorUsername,
        text:r.content,created:millis(r.createdAt),responses:[],quote:{author:d.authorName,text:d.content.slice(0,75)}});
    }
  }
  return rows;
}
function watchDirect(peer,take){
  const previous=direct.get(peer);
  if(previous?.take===take)return previous;
  if(previous){previous.stop();previous.settle();direct.delete(peer);}
  const source=list('friendRooms',friendRooms.get(peer),'messages');
  const entry=watch(peer,take?query(source,orderBy('at'),limitToLast(take)):source,direct);
  entry.take=take;
  return entry;
}
function directPosts(peer){
  return (direct.get(peer)?.rows||[]).map(({id,d,pending})=>({
    id:'dm~'+friendRooms.get(peer)+'~'+id,peer,pending,uid:d.sender,text:d.text,created:millis(d.at),responses:[],
    filename:d.name,bytes:d.file?.toUint8Array().length,file:d.file
  }));
}
function eventOf(p){
  const match=p.text?.match(/^📅 (.+)\n(\S+) · (\d+) min\n📍 (.+)(?:\n([\s\S]*))?$/);
  if(!match||!Number.isFinite(Date.parse(match[2])))return;
  return {id:p.id,club:p.club,channel:p.channel,title:match[1],start:Date.parse(match[2]),duration:+match[3],
    location:match[4],description:match[5]||'',accessible:true,going:localValue('calendar',[]).includes(p.id)};
}
function derive(data){
  const rows=allPosts(),read=localValue('read',{}),seen=localValue('seen',0);
  data.events=rows.filter(p=>!p.parent).map(eventOf).filter(Boolean).sort((a,b)=>a.start-b.start);
  data.updates=rows.filter(p=>!p.parent&&['events','schedule','games','matches','competitions','performances','training','meetings'].includes(p.channel)&&!eventOf(p)).sort((a,b)=>b.created-a.created);
  data.unread={};data.notices=[...data.schoolNotices];
  const mine=new Set(rows.filter(p=>p.uid===active.id).map(p=>p.id));
  for(const p of rows){
    if(p.uid===active.id)continue;
    const key=p.club+':'+p.channel;
    if(p.created>(read[key]??seen))data.unread[key]=(data.unread[key]||0)+1;
    const mentioned=active.handle&&p.text?.toLowerCase().split('@'+active.handle.toLowerCase()).slice(1).some(end=>!end||!/^[\p{L}\p{N}_]/u.test(end));
    if(mine.has(p.parent)||mentioned)data.notices.push({created:p.created,id:p.id,body:p.author+(mentioned?' mentioned you':' replied to you')+' in '+clubById(p.club).name+' · '+p.text.slice(0,140),route:'#club/'+p.club+'/'+p.channel+'/'+p.id});
  }
  for(const f of data.friends)f.unread=directPosts(f.id).filter(p=>p.uid!==active.id&&p.created>(read[f.id]??0)).length;
  for(const n of data.notices)n.seen=n.created<=seen;
  data.notices.sort((a,b)=>b.created-a.created);
  data.streamErrors=[...new Set(errors.values())];
}
export async function attach(data){
  if(!data.me)return data;
  const version=++syncVersion;
  const ids=active.role==='student'?data.joined.filter(m=>['member','leader'].includes(m.level)).map(m=>m.club):clubs.map(c=>c.id);
  trim(streams,new Set(ids));trim(direct,new Set(friendRooms.keys()));
  const pending=ids.map(id=>watch(id,query(list('posts'),where('communityId','==',id)),streams).ready);
  for(const peer of friendRooms.keys())pending.push((direct.get(peer)||watchDirect(peer,1)).ready);
  await Promise.all(pending);
  data.schoolNotices=data.notices;
  if(version===syncVersion)snapshot=data;
  derive(data);return data;
}
async function hydrate(posts){
  const people={};
  const authors=new Map(posts.map(p=>[p.uid,{username:p.handle,displayName:p.author}]));
  await Promise.all([...authors].map(async ([id,fallback])=>people[id]=await profile(id,fallback)));
  return people;
}
export async function messages(q={}){
  if(!active)throw Error('Log in to view messages.');
  const saved=new Set(localValue('saved',[]));
  if(q.peer&&!friendRooms.has(q.peer))throw Error('That conversation is no longer available.');
  // Closed friends only need an unread indicator. Read file bytes from older
  // messages on demand, when opening or searching the relevant conversation.
  const dmLoads=[];
  for(const [peer,room] of friendRooms){
    const hasSaved=q.mode==='saved'&&[...saved].some(k=>k.startsWith('dm~'+room+'~'));
    const take=hasSaved?0:q.peer===peer?(q.q||!q.limit?0:q.limit+1):1;
    dmLoads.push(watchDirect(peer,take).ready);
  }
  await Promise.all(dmLoads);
  const inScope=p=>(!q.club||p.club===q.club)&&(!q.channel||q.channel===p.channel);
  if(q.club&&errors.has(q.club))throw Error(errors.get(q.club));
  if(q.peer&&errors.has(q.peer))throw Error(errors.get(q.peer));
  const filterParents=p=>!p.parent&&(inScope(p)||p.uid===active.id);
  const relevant=allPosts().filter(filterParents).sort((a,b)=>b.created-a.created);
  const pending=[],keys=new Set();
  const savedParentIds=new Set([...saved].map(x=>x.split('~')[0]));
  for(const [i,p] of relevant.entries()){
    if(q.peer||q.mode==='files')continue;
    // Read full reply history in a selected channel. Home watches recent threads.
    const selected=q.club&&inScope(p);
    if(!selected&&i>=16&&!savedParentIds.has(p.id)&&p.uid!==active.id)continue;
    for(const name of ['replies','likes']){
      const key=name+'/'+p.id;keys.add(key);
      pending.push(watch(key,list('posts',p.id,name),children).ready);
    }
  }
  trim(children,keys);
  await Promise.all(pending);
  if(snapshot)derive(snapshot);
  const term=q.q?.toLowerCase();
  let rows=q.peer?directPosts(q.peer):allPosts().filter(inScope);
  if(q.mode==='saved')rows=rows.concat(...[...direct.keys()].map(directPosts)).filter(p=>saved.has(p.id));
  if(q.mode==='files')rows=rows.filter(p=>p.filename);
  if(q.pinned==='1')rows=rows.filter(p=>p.pinned);
  if(term)rows=rows.filter(p=>[p.text,p.filename,p.author,p.handle].join(' ').toLowerCase().includes(term));
  rows.sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id));
  const more=!!q.limit&&rows.length>q.limit;
  if(q.limit)rows=rows.slice(0,q.limit);
  rows.forEach(p=>p.saved=saved.has(p.id));
  return {posts:rows,people:await hydrate(rows),more};
}
export async function participants(club){
  const rows=allPosts().filter(p=>p.club===club);
  const people=await hydrate(rows);
  if(snapshot.joined.some(m=>m.club===club&&['member','leader'].includes(m.level)))people[active.id]=active;
  return {members:Object.values(people)};
}
// Client guardrails complement the club's own upload permissions.
export function checkFile(name){
  if(typeof name!=='string'||!name.trim()||name.length>180||/[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(name))
    throw Error('Choose a file with a simple, readable name.');
  const normal=name.normalize('NFKC').replace(/[.\s]+$/g,'');
  if(!normal||/\.(exe|msi|com|bat|cmd|ps1|vbs|wsf|hta|lnk|scr|reg|url|desktop|sh|command|app|pkg|dmg|apk|jar|js|mjs|cjs|html?|xhtml|svgz?|docm|xlsm|pptm)$/i.test(normal))
    throw Error('This file type is blocked. Share a document, photo, audio file or video instead.');
}
function fileBytes(file){return file.arrayBuffer().then(buffer=>Bytes.fromUint8Array(new Uint8Array(buffer)));}
async function send(b){
  if(b.file)checkFile(b.file.name);
  const uid=active.id;
  if(b.peer){
    const room=friendRooms.get(b.peer);
    if(!room)throw Error('This conversation is unavailable.');
    const record={sender:uid,text:b.text,at:serverTimestamp()};
    if(b.file){record.file=await fileBytes(b.file);record.name=b.file.name;}
    return setDoc(ref('friendRooms',room,'messages',b.nonce),record);
  }
  const author={authorId:uid,authorName:active.name,authorUsername:active.handle,content:b.text||b.file?.name,createdAt:serverTimestamp()};
  if(b.parent){
    if(b.file)throw Error('Attach a file to a new post instead.');
    if(b.text.length>300)throw Error('Replies can have up to 300 characters.');
    return setDoc(ref('posts',b.parent,'replies',b.nonce),author);
  }
  const post={...author,communityId:b.club,channelId:b.channel,avatar:Array.from(active.name)[0],deleted:false};
  const batch=writeBatch(db),size=524288;
  if(b.file){
    const parts=Math.ceil(b.file.size/size);
    post.attachment={size:b.file.size,name:b.file.name,kind:b.file.type.startsWith('video/')?'video':'file',parts};
    for(let i=0;i<parts;i++)batch.set(ref('posts',b.nonce,'attachmentParts',String(i)),{data:await fileBytes(b.file.slice(i*size,(i+1)*size))});
  }
  batch.set(ref('posts',b.nonce),post);return batch.commit();
}
export async function readFile(p){
  checkFile(p?.filename);
  if(!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>(p.peer?262144:4194304))throw Error('Invalid attachment size.');
  if(p.peer)return new Blob([p.file.toUint8Array()],{type:'application/octet-stream'});
  if(!Number.isSafeInteger(p.parts)||p.parts<1||p.parts>8)throw Error('Invalid attachment details.');
  const parts=await Promise.all(Array.from({length:p.parts},(_,i)=>getDoc(ref('posts',p.id,'attachmentParts',String(i)))));
  const bytes=parts.map(part=>part.data()?.data?.toUint8Array());
  const blob=new Blob(bytes,{type:'application/octet-stream'});
  if(bytes.some(b=>!b)||blob.size!==p.bytes)throw Error('This file is incomplete.');
  return blob;
}
export async function mutate(name,b){
  if(name==='send')return send(b);
  if(name==='event'){
    if(b.start<=Date.now())throw Error('Choose a time in the future.');
    const c=clubById(b.club);
    const channel=c.channels.find(x=>['meetings','training','games','events'].includes(x))||c.channels[0];
    return send({club:b.club,channel,nonce:b.nonce,text:`📅 ${b.title.trim()}\n${new Date(b.start).toISOString()} · ${b.duration} min\n📍 ${b.location.trim()}\n${b.description.trim()}`.trim()});
  }
  if(name==='react'){
    const target=ref('posts',b.id,'likes',active.id);
    return b.add?setDoc(target,{uid:active.id,createdAt:serverTimestamp()}):deleteDoc(target);
  }
  if(name==='delete'){
    if(b.reason!==undefined&&b.reason.trim().length<3)throw Error('Enter at least three characters for the moderation log.');
    const [id,reply]=b.id.split('~');
    const path=reply?['posts',id,'replies',reply]:['posts',id];
    const batch=writeBatch(db);
    batch.update(ref(...path),{deleted:true,deletedAt:serverTimestamp()});
    if(b.reason)batch.set(ref(...path,'moderation','removal'),{actor:active.id,reason:b.reason.trim(),createdAt:serverTimestamp()});
    try{await batch.commit();return;}
    catch(error){
      if(error.code!=='permission-denied')throw error;
      const latest=await getDoc(ref(...path)).catch(()=>null);
      if(latest?.data()?.deleted)return;
      throw Error('Firebase denied removal. Check your club role and the published post and reply rules.');
    }
  }
  if(name==='read'){
    const k=b.peer||b.club+':'+b.channel;
    saveLocal('read',{...localValue('read',{}),[k]:Date.now()});return;
  }
  if(name==='seen'){saveLocal('seen',Date.now());return;}
  if(name==='save'||name==='rsvp'){
    const key=name==='save'?'saved':'calendar';
    const saved=new Set(localValue(key,[]));
    if(b.saved||b.going)saved.add(b.id);else saved.delete(b.id);
    saveLocal(key,[...saved]);return;
  }
  throw Error('Action unavailable.');
}
