import {plateClass} from './effects.js?v=daylight2';
import {lang} from './language.js';
import {readFile,checkFile} from './threads.js';
import {clubs,clubById,reactions} from './catalog.js';
import {$,modal,state,h,icon,action,ico,link,attr,avatar,display,tag,art,profileButton,belongs,access,teacher,owner,leads,manager,membership,empty,heading,show,close,ask,toast,forms,inputs,actions,go,get,post,sync,commit,submit,date,clock,fullDate,dayKey,key,download,copyText,searchInput,count,failure} from './core.js';
import {goals,futureEvents,eventRow} from './calendar.js';

const drafts=new Map();
let selectedFile=null,context=null,queryTimer;
const channelURL=(club,ch,id)=>'club/'+club+'/'+ch+(id?'/'+id:'');
const linkFor=p=>p.club?channelURL(p.club,p.channel,p.id):'friends/'+(p.uid===state.me.id?p.peer:p.uid);
const currentRoom=()=>state.room;
function initRoom(query,anchor) {
  const name=JSON.stringify(query);
  const same=state.room?.name===name;
  const previous=same?state.room:null;
  if(!same)selectedFile=null;
  state.room={name,query,anchor,rows:[],people:{},term:'',pinned:false,more:false,version:0,reply:null,...previous};
  return state.room;
}
export function rememberDraft(){
  const input=$('#compose-text');
  if(input&&state.room){
    if(input.value)drafts.set(state.room.name,input.value);
    else drafts.delete(state.room.name);
  }
}
function messageContent(text) {
  return h(text).replace(/(^|\s)(@[\p{L}\p{M}\p{N}_.-]{1,32})/gu,'$1<span class="mention">$2</span>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>');
}
const emojiControls=(id,mine)=>reactions.map(e=>action('react',e,'','reaction-picker',{id,emoji:e,add:mine.includes(e)?0:1})).join('');
function fileLink(p){
  if(!p.filename)return '';
  const size=p.bytes>=1048576?(p.bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(p.bytes/1024))+' KB';
  return `<button class="attachment" data-act="download" data-id="${h(p.id)}" role="button" tabindex="0">${icon(/\.(mov|mp4|webm)$/i.test(p.filename)?'Video':'FileText',22)}
    <span class="grow"><strong>${h(p.filename)}</strong><small>${size}</small></span>${icon('Download',17)}</button>`;
}
function message(p,people,compact=false) {
  const person=people[p.uid];
  const canChat=!!p.club&&!p.parent&&!teacher()&&belongs(p.club);
  const extra=compact&&p.club?link(channelURL(p.club,p.channel,p.id),h(clubById(p.club).name)+' · #'+h(p.channel),'','message-origin'):compact?'Direct message':'';
  const pills=p.responses.map(r=>`<button class="emoji-count ${r.mine?'picked':''}" data-act="react" data-id="${h(p.id)}" data-emoji="${r.emoji}" data-add="${r.mine?0:1}" ${canChat?'':'disabled'}>${r.emoji} ${r.count}</button>`).join('');
  return `<article class="message ${p.pinned?'is-pin':''} ${p.pending?'pending':''}" id="msg-${h(p.id)}">
    <button data-act="profile" class="avatar-btn" data-id="${h(p.uid)}" aria-label="Profile of ${h(person.name)}">${avatar(person)}</button>
    <div class="message-info grow">
      ${extra?`<div class="eyeline">${extra}</div>`:''}
      <div class="message-who">${profileButton(person,p.club)}<time title="${fullDate(p.created)}">${compact?fullDate(p.created):clock(p.created)}</time>
      ${p.pending?'<small>Sending…</small>':''}${p.edited?'<small>edited</small>':''}${p.pinned?icon('Pin',14,'accent'):''}${p.saved?icon('BookmarkCheck',15,'accent'):''}</div>
      ${p.parent?`<button class="quote" data-act="quoted" data-id="${h(p.parent)}" data-route="${h(linkFor(p))}">${icon('Reply',14)}${p.quote?`<b>${h(p.quote.author)}</b> ${h(p.quote.text)}`:'Message removed'}</button>`:''}
      ${p.text?`<p class="preserve">${messageContent(p.text)}</p>`:''}${fileLink(p)}
      ${pills?`<div class="reactions row wrap">${pills}</div>`:''}
    </div><div class="message-tools">
      ${!compact&&canChat?(!p.locked?ico('reply','Reply','Reply',{id:p.id}):'')+ico('react',p.responses[0]?.mine?'Unlike':'Like','Heart',{id:p.id,add:p.responses[0]?.mine?0:1},p.responses[0]?.mine?'reject':''):''}
      ${compact?link(linkFor(p),icon('ArrowUpRight',18),'','ico'):''}${ico('postMenu','Message actions','Ellipsis',{id:p.id})}
    </div></article>`;
}
export function feedRows(data) {
  context=data;
  return data.posts.map(p=>message(p,data.people,true)).join('');
}
const byId=id=>(currentRoom()?.rows||context?.posts||[]).find(p=>p.id===id);
function drawMessages(r) {
  const target=$('#thread');if(!target||state.room!==r)return;
  const compact=['files','saved'].includes(r.query.mode);
  const current=new Set([...target.querySelectorAll('article')].map(el=>el.id));
  const fresh=!compact&&!r.term&&!r.pinned&&!r.more&&r.query.club;
  const c=clubById(r.query.club);
  let last='',html=r.more&&!compact?action('older','Show older messages','ChevronUp','btn mild small older'):'';
  if(fresh){
    const welcome=lang==='es'?'Te damos la bienvenida a':lang==='zh-Hans'?'欢迎来到':'Welcome to';
    html+=`<div class="channel-welcome"><div class="room-scene">${art(c.id)}</div><div><div class="eyebrow">${h(c.name)}</div><h2>${welcome} #${h(r.query.channel)}</h2>
      <p>${r.query.channel==='general'?h(c.about):'Share '+h(r.query.channel)+' updates with the club.'}</p></div></div>`;
    if(!r.rows.length)html+=empty('MessageCircle','No messages yet',teacher()||!belongs(c.id)?'This channel is open for reading.':'Start the conversation below.');
  }
  if(r.query.peer&&!r.term&&!r.more){
    const f=state.data.friends.find(p=>p.id===r.query.peer);
    if(f)html+=`<section class="dm-intro">${avatar(f,'lg')}<h2>${h(f.name)}</h2><p>This is the start of your conversation with @${h(f.handle)}.</p></section>`;
  }
  for(const p of r.rows) {
    const day=dayKey(p.created);
    if(!compact&&last!==day)html+=`<div class="day-label"><span>${day===dayKey(Date.now())?'Today':date(p.created,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</span></div>`;
    last=day;
    html+=message(p,r.people,compact);
  }
  if(r.more&&compact)html+=action('older','Show older messages','ChevronDown','btn mild small older');
  if(r.anchor)html+=action('latest','Back to latest','ArrowDown','btn mild small older');
  const next=html||empty(r.term?'Search':compact?'Bookmark':r.pinned?'Pin':'MessagesSquare',r.term?'No messages found':r.pinned?'No pinned messages':r.query.mode==='saved'?'Save a message to find it here':r.query.mode==='files'?'No shared files yet':'Start the conversation',
    r.term?'Try a different search.':r.pinned?'Leaders can pin important updates.':r.query.mode==='saved'?'Open the message menu and select Save.':r.query.mode==='files'?'Files uploaded by your club leader will appear here.':teacher()?'This channel is open for reading.':'Send the first message in this room.');
  if(next===r.lastHTML&&target.firstChild)return;
  const template=document.createElement('template');template.innerHTML=next;
  for(const node of template.content.querySelectorAll('article')){
    const prev=document.getElementById(node.id);
    if(prev&&target.contains(prev)&&prev.outerHTML===node.outerHTML)node.replaceWith(prev);
    else if(!current.has(node.id)&&r.lastHTML&&!r.term&&!r.pinned)node.classList.add('just-in');
  }
  r.lastHTML=next;
  target.replaceChildren(template.content);
}
export async function refreshMessages({initial=false,more=false,bottom=false}={}) {
  const r=state.room,thread=$('#thread');
  if(!r||!thread)return;
  const version=++r.version;
  const query={...r.query,q:r.term,pinned:r.pinned?'1':'0'};
  if(r.anchor)query.around=r.anchor;
  if(!r.anchor)query.limit=(r.size||60)+(more?60:0);
  const compact=!!r.query.mode;
  let result;try{result=await get('messages',query);}catch(e){thread.innerHTML=empty('Lock','Messages unavailable',e.message);return;}
  if(state.room!==r||r.version!==version||!thread.isConnected)return;
  const prevHeight=thread.scrollHeight,prevTop=thread.scrollTop;
  const wasAtEnd=prevHeight-thread.clientHeight-prevTop<92;
  const ordered=compact?result.posts:result.posts.reverse();
  r.rows=ordered;r.people=result.people;
  if(more)r.size=query.limit;
  r.more=result.more;drawMessages(r);
  if(r.anchor){
    const selected=document.getElementById('msg-'+r.anchor);
    selected?.classList.add('focused');selected?.scrollIntoView({block:'center'});
  }else if(!compact){
    if(more)thread.scrollTop=prevTop+thread.scrollHeight-prevHeight;
    else thread.scrollTop=initial||wasAtEnd||bottom?thread.scrollHeight:prevTop;
  }
  if(!compact&&!r.term&&!r.pinned&&!r.anchor&&!more&&r.rows.length&&document.visibilityState==='visible'&&(initial||bottom||wasAtEnd)){
    const last=r.rows.at(-1).id;
    if(last!==r.lastRead){
      r.lastRead=last;
      await post('read',{...r.query,last});
      if(!r.query.peer)delete state.data.unread[r.query.club+':'+r.query.channel];
      else {const f=state.data.friends.find(f=>f.id===r.query.peer);if(f)f.unread=0;}
      $('.channel.selected .count')?.remove();
      const badge=$('.rail-clubs .selected .count');
      if(badge){const n=Object.entries(state.data.unread).filter(([k])=>k.startsWith(r.query.club+':')).reduce((total,[k,v])=>total+v,0);if(n)badge.textContent=n;else badge.remove();}
    }
  }
}
actions.older=()=>refreshMessages({more:true});
actions.latest=()=>{const r=state.room;r.anchor=null;go(r.query.peer?'friends/'+r.query.peer:channelURL(r.query.club,r.query.channel));};
actions.quoted=({id,route})=>{
  const el=document.getElementById('msg-'+id);
  if(el){el.scrollIntoView({block:'center'});el.classList.add('focused');setTimeout(()=>el.classList.remove('focused'),1500);}
  else if(route.startsWith('club/'))go(route.split('/').slice(0,3).join('/')+'/'+id);
  else if(state.room?.query.peer){state.room.anchor=id;return refreshMessages({initial:true});}
  else go(route);
};
inputs['room-search']=el=>{
  const r=state.room;r.size=60;r.term=el.value.trim();r.anchor=null;clearTimeout(queryTimer);
  queryTimer=setTimeout(()=>{if(state.room===r)refreshMessages({initial:true}).catch(failure);},200);
};
actions.togglePins=(_,btn)=>{const r=state.room;r.pinned=!r.pinned;r.anchor=null;btn.classList.toggle('active',r.pinned);return refreshMessages({initial:true});};
function composer(allowFile,placeholder){
  const r=state.room;
  return `<form id="composer" data-form="send">
    <div class="context-menu" id="mention-menu" role="listbox" hidden></div>
    <div class="composer-context"  id="send-info" hidden></div>
    <div class="composer-line">
    ${allowFile?ico('attach',r.query.peer?'Attach a file up to 256 KB':'Attach a file or video up to 4 MB','Paperclip')+'<input type="file" id="chat-file" hidden>':''}
    <textarea id="compose-text" name="text" rows="1" maxlength="${r.query.peer?2000:1000}" aria-label="Message" placeholder="${h(placeholder.replace(/^Message /,lang==='es'?'Mensaje ':lang==='zh-Hans'?'发消息到 ':'Message '))}">${h(drafts.get(r.name))}</textarea>
    ${!r.query.peer?ico('mention','Mention someone','AtSign'):''}
    ${ico('emoji','Add emoji','Smile')}
    <button type="submit" class="send" aria-label="Send message">${icon('SendHorizontal',20)}</button></div></form>`;
}
function sendInfo(){
  const r=state.room;
  const el=$('#send-info');
  if(!el)return;
  $('#compose-text').maxLength=r.query.peer?2000:r.reply?300:1000;
  if($('[data-act=attach]'))$('[data-act=attach]').disabled=!!r.reply;
  el.hidden=!r.reply&&!selectedFile;
  el.innerHTML=`<div class="grow">${r.reply?`<div class="truncate">Replying to <strong>${h(r.people[r.reply.uid].name)}</strong> · ${h(r.reply.text||r.reply.filename)}</div>`:''}
    ${selectedFile?'<div class="truncate">'+icon('Paperclip',15)+' '+h(selectedFile.name)+'</div>':''}</div>${ico('cancelReply','Remove reply and file','X')}`;
}
actions.cancelReply=()=>{state.room.reply=null;selectedFile=null;sendInfo();};
actions.reply=({id})=>{if(selectedFile)throw Error('Remove the attachment to reply.');state.room.reply=byId(id);close();sendInfo();$('#compose-text').focus();};
actions.attach=()=>$('#chat-file').click();
inputs['chat-file']=el=>{
  const file=el.files[0];el.value='';return chooseFile(file);
};
function chooseFile(file){
  if(!file)return;
  checkFile(file.name);
  if(!file.size||file.size>(state.room.query.peer?262144:4194304)||file.name.length>180)throw Error('Choose a file with a name under 180 characters and size up to '+(state.room.query.peer?'256 KB.':'4 MB.'));
  if(state.room.reply)throw Error('Attach a file to a new message.');
  selectedFile=file;sendInfo();
}
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files')||!$('#composer'))return;
  e.preventDefault();
  if($('#chat-file'))$('#composer').classList.add('drag-over');
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#composer')?.classList.remove('drag-over');});
document.addEventListener('drop',e=>{
  if(!$('#composer')||!e.dataTransfer.files.length)return;
  e.preventDefault();$('#composer').classList.remove('drag-over');
  if(!$('#chat-file'))return toast('Only the club leader can attach files.');
  try{chooseFile(e.dataTransfer.files[0]);}catch(err){failure(err);}
});
actions.emoji=()=>show('Add emoji',`<div class="emoji-grid">${'😀 😄 😅 😂 🥹 😍 😎 🤩 🥳 😭 🫡 🤔 🫶 👋 ✌️ 🤝 👍 👏 🙌 🙏 ❤️ 💜 💛 💯 ✨ 🌟 🏆 🔥 💡 🎉 🤺 🏀 🏸 🎯 🎲 🐈'.split(' ').map(e=>action('putEmoji',e,'','ico',{e})).join('')}</div>`);
actions.putEmoji=({e})=>{
  close();const area=$('#compose-text');
  if(area.value.length+e.length<=area.maxLength)area.setRangeText(e,area.selectionStart,area.selectionEnd,'end');
  area.focus();inputs['compose-text'](area);
};
let mentionPick=-1;
function mentionMenu(el){
  const menu=$('#mention-menu');
  if(!menu)return;
  const match=el.value.slice(0,el.selectionStart).match(/(?:^|\s)@([^\s@]*)$/u);
  if(!match||state.room.query.peer){menu.hidden=true;return;}
  const needle=match[1].toLowerCase();
  const options=Object.values(state.room.people).filter(p=>p.handle&&p.id!==state.me.id&&[p.name,p.handle].some(s=>s.toLowerCase().includes(needle))).slice(0,6);
  menu.innerHTML=options.map((p,i)=>action('putMention',avatar(p,'sm')+display(p)+'<small> @'+h(p.handle)+'</small>','','choice'+(i?'':' selected'),{id:p.id})).join('');
  menu.hidden=!options.length;mentionPick=options.length?0:-1;
}
actions.mention=()=>{
  const box=$('#compose-text');
  const start=box.selectionStart;
  const add=(start&&!/\s$/.test(box.value.slice(0,start))?' ':'')+'@';
  if(box.value.length+add.length>box.maxLength)return;
  box.setRangeText(add,start,box.selectionEnd,'end');box.focus();inputs['compose-text'](box);
  if($('#mention-menu').hidden)toast('Type a username to mention someone.');
};
actions.putMention=({id})=>{
  const box=$('#compose-text'),begin=box.value.lastIndexOf('@',box.selectionStart-1);
  const p=state.room.people[id];if(!p||begin<0)return;
  const text='@'+p.handle+' ';
  if(box.value.length+text.length-(box.selectionEnd-begin)>box.maxLength)return;
  box.setRangeText(text,begin,box.selectionEnd,'end');
  box.focus();inputs['compose-text'](box);$('#mention-menu').hidden=true;
};
document.addEventListener('click',e=>{if(!e.target.closest('#composer')&&$('#mention-menu'))$('#mention-menu').hidden=true;});
inputs['compose-text']=el=>{mentionMenu(el);rememberDraft();el.style.height='auto';el.style.height=Math.min(146,el.scrollHeight)+'px';};
document.addEventListener('keydown',event=>{
  if(event.target.id==='compose-text'&&!event.isComposing&&!$('#mention-menu').hidden){
    const menu=$('#mention-menu'),options=Array.from(menu.children);
    if(event.key==='Escape'){menu.hidden=true;event.preventDefault();return;}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      mentionPick=(mentionPick+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
      options.forEach((el,i)=>el.classList.toggle('selected',i===mentionPick));
      options[mentionPick].scrollIntoView({block:'nearest'});return;
    }
    if(['Tab','Enter'].includes(event.key)&&!event.shiftKey){event.preventDefault();options[mentionPick].click();return;}
  }
  if(event.target.id==='compose-text'&&event.key==='Escape'&&(state.room.reply||selectedFile)){actions.cancelReply();return;}
  if(event.target.id==='compose-text'&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){
    event.preventDefault();if(!event.repeat)event.target.form.requestSubmit();
  }
});
forms.send=async (b,form)=>{
  const r=state.room,text=b.text.trim(),file=selectedFile;
  if(!text&&!file)return;
  const input=form.elements.text;
  input.readOnly=true;$('#mention-menu').hidden=true;
  const signature=JSON.stringify([text,r.reply?.id,file?.name,file?.size,file?.lastModified]);
  if(signature!==r.sending?.signature)r.sending={signature,nonce:key()};
  const data={...r.query,text,nonce:r.sending.nonce,parent:r.reply?.id};
  const controls=Array.from(form.querySelectorAll('button[type=button]'));controls.forEach(x=>x.disabled=true);
  try{
    if(file)data.file=file;
    await post('send',data);
    r.sending=null;drafts.delete(r.name);
    if(state.room!==r)return;
    input.value='';input.style.height='auto';r.reply=null;selectedFile=null;sendInfo();
    r.term='';r.pinned=false;r.anchor=null;
    if($('#room-search'))$('#room-search').value='';
    $('[data-act=togglePins]')?.classList.remove('active');
    await refreshMessages({bottom:true});
  }finally{input.readOnly=false;controls.forEach(x=>x.disabled=false);if(form.isConnected){sendInfo();input.focus();}}
};
function emojiRow(p){
  return `<div class="row picker">${emojiControls(p.id,p.responses.filter(r=>r.mine).map(r=>r.emoji))}</div>`;
}
actions.emotes=({id})=>show('React',emojiRow(byId(id)));
actions.postMenu=({id})=>{
  const p=byId(id);
  if(!p)return;const admin=p.club&&manager(p.club),mine=state.me.id===p.uid,canWrite=p.club&&!p.parent&&!teacher()&&belongs(p.club);
  const opt=(k,label,glyph,data={},cls='')=>action(k,label,glyph,'choice '+cls,{id,...data});
  show('Message',`<div class="stack tight">
    ${canWrite?emojiRow(p):''}
    ${canWrite&&!p.locked&&$('#composer')?opt('reply','Reply','Reply'):''}
    ${opt('savePost',p.saved?'Remove from saved':'Save message',p.saved?'BookmarkCheck':'Bookmark')}
    ${p.club?opt('messageLink','Copy message link','Copy'):''}
    ${owner()&&p.club&&!p.parent&&state.data.backend?opt('pinPost',p.pinned?'Unpin':'Pin to channel','Pin'):''}
    ${!mine&&p.club&&state.data.backend?opt('reportPost','Report to school owner','Flag'):''}
    ${(mine&&p.club&&!teacher()&&belongs(p.club))||admin?opt('deletePost','Delete message','Trash2',{},'reject'):''}
  </div>`);
};
async function changeMessage(type,data,notice){
  const r=state.room;
  const origin=modal.open?modal.firstElementChild:null;
  await post(type,data);
  if(origin&&modal.open&&origin===modal.firstElementChild)close();
  if(r!==state.room)return;
  if(r)await refreshMessages();else await state.refresh();
  if(notice)toast(notice);
}
actions.react=({id,emoji,add})=>changeMessage('react',{id,emoji,add:add==='1'});
actions.savePost=({id})=>changeMessage('save',{id,saved:!byId(id).saved},byId(id).saved?'Removed from saved.':'Saved to your collection.');
actions.pinPost=({id})=>ask('Change pin','Explain this change for the school log.','Confirm',b=>changeMessage('pin',{id,club:byId(id).club,channel:byId(id).channel,pin:!byId(id).pinned,reason:b.reason}),'<label>Reason<textarea name="reason" required minlength="3"></textarea></label>');
actions.messageLink=({id})=>{close();return copyText(location.href.split('#')[0]+'#'+linkFor(byId(id)),'Message link copied');};
actions.download=async({id})=>{
  const p=byId(id),blob=await readFile(p);
  const url=URL.createObjectURL(blob);
  download(url,p.filename);setTimeout(()=>URL.revokeObjectURL(url),30000);
};
actions.reportPost=({id})=>ask('Report this message','The owner can review this message and your reason.','Send report',b=>changeMessage('report',{id,club:byId(id).club,channel:byId(id).channel,reason:b.reason},'Report received.'),'<label>Reason<textarea required minlength="3" maxlength="300" name="reason"></textarea></label>');
actions.deletePost=({id})=>{
  const p=byId(id);
  if(!p?.club||teacher()||!(manager(p.club)||(belongs(p.club)&&p.uid===state.me.id)))throw Error('This message is no longer available to remove.');
  const mine=p.uid===state.me.id;
  ask(p.parent?'Delete this reply?':'Delete this message?',p.parent?'This hides only this reply.':'This hides the message and its replies from the conversation.','Delete',
    b=>changeMessage('delete',{id,reason:mine?undefined:b.reason},'Message removed.'),
    mine?'':'<label>Reason for the moderation log<textarea name="reason" required minlength="3" maxlength="250"></textarea></label>',true);
};
export function library(){
  initRoom({mode:'saved'});
  return `<div class="page">${heading('Saved','Messages you bookmarked on this device.',searchInput('room-search','Search saved messages'))}<div class="panel saved-list" id="thread"></div></div>`;
}
export async function conversation(id) {
  const c=clubById(id);
  if(!c||!access(id)){
    state.room=null;
    return empty('Lock','Membership required','Request to join this club from the directory.',link('discover','Explore clubs','Compass','btn primary'));
  }
  const ch=state.path[2]||c.channels[0], info=membership(id);
  const isChat=c.channels.includes(ch);
  const fileMode=ch==='files';
  if(isChat||fileMode)initRoom(fileMode?{club:id,mode:'files'}:{club:id,channel:ch},state.path[3]||null);
  else state.room=null;
  const nav=(key,title,symbol)=>link(channelURL(id,key),title+count(state.data.unread[id+':'+key]),symbol,'channel '+(key===ch?'selected':''));
  const tools=nav('events','Events','CalendarDays')+(state.data.backend?nav('goals','Goals','Target'):'')+nav('files','Files','FolderClosed')+nav('members','Participants','Users');
  let content;
  if(isChat){
    const writable=!teacher()&&belongs(id);
    content=`<div class="chat-top"><h3>${icon('Hash',19)} ${h(ch)}</h3><div class="row">${searchInput('room-search',matchMedia('(max-width:700px)').matches?'Search':'Search messages',state.room.term)}
      ${ico('togglePins','Pinned messages','Pin',{},state.room.pinned?'active':'')}${link(channelURL(id,'members'),icon('Users'),'','ico')}</div></div>
    <div id="thread" aria-live="polite" aria-label="Messages"></div>
    ${writable?composer(leads(id),'Message #'+ch):`<p class="reader">${teacher()?'Teacher view':'View only'} · You can read conversations and download files.</p>`}`;
  }else if(fileMode){
    content=`<div class="chat-top"><h3>Shared files</h3>${searchInput('room-search','Search files')}</div><div id="thread"></div>`;
  }else if(ch==='goals')content=`<div class="room-page">${goals(id)}</div>`;
  else if(ch==='events'){
    const rows=futureEvents().filter(e=>e.club===id);
    content=`<div class="room-page stack"><div class="between"><h2>Events</h2>${manager(id)&&belongs(id)?action('newEvent','New event','Plus','btn primary',{club:id}):''}</div>
      ${rows.map(eventRow).join('')||empty('CalendarDays','No upcoming events')}${link('events/'+id,'Club calendar','CalendarDays','btn mild')}</div>`;
  }else{
    const {members}=await get('members',{club:id});
    content=`<section class="room-page stack"><div class="between"><h2>Participants · ${members.length}</h2>${state.data.backend&&state.data.inbox?.led===id?action('invite','Invite','UserPlus','btn primary',{club:id}):''}</div>
    <p class="small">People who have posted here, plus your own membership.</p>${members.map(p=>`<div class="person-row nameplate ${plateClass(p.look)}">${avatar(p)}<div class="grow">${profileButton(p,id)}<p>@${h(p.handle)} ${p.duties?' · '+h(p.duties):''}</p></div></div>`).join('')||empty('Users','No members yet')}
    ${manager(id)?link('requests','Manage requests','ClipboardList','btn mild'):''}</section>`;
  }
  return `<section class="room">
    <aside class="channels"><div class="club-info">${art(c.id)}<div><h2>${h(c.name)}</h2><small>${state.data.counts[id]==null?h(c.category):state.data.counts[id]+(state.data.counts[id]===1?' member':' members')}</small></div>${ico('clubInfo','About this club','Info',{id})}</div>
      <div class="channel-scroll"><div class="rail-section">Channels</div>${c.channels.map(key=>nav(key,key,'Hash')).join('')}
      <div class="rail-section">Club</div>${tools}</div>
    </aside><section class="room-main">${content}</section></section>`;
}
actions.clubInfo=({id})=>{
  const c=clubById(id);
  show(h(c.name),`${art(c.id,'overview-art')}<p>${h(c.about)}</p><div class="pills">${c.zh?`<span>${c.zh}</span>`:''}<span>${c.category}</span></div>
  ${manager(id)?link('requests','Membership tools','ClipboardList','btn mild full'):''}
  ${state.data.inbox&&belongs(id)&&!leads(id)&&!teacher()&&!membership(id)?.owner?action('leave','Leave club','LogOut','btn quiet full reject',{id}):''}`);
};
actions.leave=({id})=>ask('Leave '+clubById(id).name+'?','You’ll need approval to return. Its private channels will no longer be available.','Leave club',()=>commit('leave',{club:id},'You left the club.','home'),'',true);

export function friends(id){
  const all=state.data.friends;
  const people=all;
  const peer=people.find(p=>p.id===id);
  if(peer)initRoom({peer:peer.id});
  else state.room=null;
  const peopleList=people.map(p=>link('friends/'+p.id,avatar(p,'sm')+'<span class="truncate">'+h(p.name)+'</span>'+count(p.unread),'','choice '+((peer?.id===p.id?'selected ':'')+'nameplate '+plateClass(p.look)))).join('');
  return `<section class="room friends-room ${peer?'dm-open':''}"><aside class="channels">
    <div class="between friend-heading">${link('friends','<h2>Friends</h2>')}${ico('findFriend','Add a friend','UserPlus')}</div>
    ${action('copyCode',state.me.code?'Code · '+state.me.code:'Get my friend code','Copy','btn mild small code-btn')}
    <div class="channel-scroll">${link('friends','All friends','Inbox','choice')}${peopleList}</div>
    </aside><section class="room-main">${peer?`
      <div class="chat-top"><div class="row">${link('friends',icon('ArrowLeft'),'','ico mobile-only')}${avatar(peer,'sm')}${profileButton(peer)}</div><div class="row">${searchInput('room-search',matchMedia('(max-width:700px)').matches?'Search':'Search messages')}${ico('profile','Member profile','UserRound',{id:peer.id})}</div></div>
      <div id="thread"></div>${composer(true,'Message @'+peer.handle)}`:`
      <div class="room-page stack"><div class="between"><h2>Friends</h2>${action('findFriend','Add friend','UserPlus','btn primary')}</div>
      <div class="between panel wrap"><p>Share your code with a classmate.</p>${action('copyCode',state.me.code||'Get my code','Copy','btn mild')}</div>
      <h3>Friends · ${people.length}</h3>
      ${people.map(p=>`<div class="person-row nameplate ${plateClass(p.look)}">${avatar(p)}<div class="grow">${profileButton(p)}<small>@${h(p.handle)}</small></div>${link('friends/'+p.id,'Message','Send','btn mild small')}</div>`).join('')}
      </div>`}</section></section>`;
}
actions.findFriend=()=>show('Add friend',`<form data-form="findFriend"><p>Enter your friend’s four-digit code. Confirm their name and school email before connecting.</p>
  <label>Friend code<input type="text" autofocus autocomplete="off" name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="0000" required></label>${submit('Look up friend')}</form>`);
forms.findFriend=async({code})=>{
  const p=await get('lookup',{code});
  ask('Is this your friend?',p.email,'Add friend',()=>actions.friend({target:p.id,code}),`<div class="row">${avatar(p,'lg')}<div><strong>${h(p.name)}</strong><p>@${h(p.handle)}</p></div></div>`);
};
actions.friend=({target,code})=>commit('friend',{target,code},'You’re now friends.','friends/'+target);
