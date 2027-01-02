import {refreshFestival} from './festival.js?v=starlight3';
import {directoryId} from './catalog.js';
import {$,root,modal,state,count,unread,h,action,actions,forms,inputs,go,get,sync,applyPrefs,toast,failure,close} from './core.js';
import {shell,discover} from './campus.js';
import {home,requests,inbox,control} from './desk.js';
import {conversation,library,friends,refreshMessages,rememberDraft} from './chat.js';
import {events} from './calendar.js';
import {shop,refreshTimer} from './studio.js?v=daylight2';
import {showPhase} from './account.js';

let serial=0,dirty=false,pendingRefresh;
matchMedia('(prefers-color-scheme:light)').addEventListener('change',()=>applyPrefs());
window.addEventListener('storage',e=>{if(e.key==='hcSky.interface'||!e.key)applyPrefs()});
window.addEventListener('pageshow',()=>applyPrefs());
const pages={discover,home,events,shop,club:conversation,saved:library,friends,inbox,requests,control};

async function render(keep=false) {
  const ticket=++serial;
  const [page,sub]=state.path;
  const currentY=keep?window.scrollY:0;
  const railY=$('.rail-clubs')?.scrollTop||0;
  if(!keep)state.room=null;else if(state.room)rememberDraft();
  const view=await (pages[page]||discover)(sub);
  if(ticket!==serial||!view)return;
  applyPrefs();
  root.innerHTML=shell();
  $('#content').innerHTML=view;
  refreshFestival(keep);
  if(!keep)$('#content').classList.add('new-route');
  const selected=$('.channel.selected');
  if(selected&&matchMedia('(max-width:700px)').matches)selected.closest('.channel-scroll').scrollLeft=Math.max(0,selected.offsetLeft-20);
  if($('.rail-clubs'))$('.rail-clubs').scrollTop=railY;
  window.scrollTo(0,currentY);
  if(state.room){await refreshMessages({initial:true});if($('#compose-text'))inputs['compose-text']($('#compose-text'));}
  refreshBadges();
  if(page==='control'&&state.me?.role==='owner')inputs.directory($('#directory'));
  if(page==='shop'){if(!keep&&sub==='look'&&state.path[2])actions.mix({preset:state.path[2]});refreshTimer();}
}
async function route(){
  close();
  document.body.classList.remove('menu-open');
  if(state.room)rememberDraft();
  let parts=location.hash.slice(1).split('/');
  if(!parts[0]||parts[0]==='content')parts=[state.me?'home':'discover'];
  if(!state.me&&!['events','shop','discover'].includes(parts[0])){
    state.afterAuth=parts.join('/');
    parts=['discover'];actions.login();
  }
  if(state.me&&parts[0]==='club'&&directoryId(parts[1])!==parts[1]){
    parts=['club','mun'];
    history.replaceState(null,'','#club/mun');
    toast('MUN now opens the school directory entry. Your previous club data is unchanged.');
  }
  if(parts[0]!=='shop')state.studio=null;
  state.path=parts;
  const titles={club:'Club room',home:'Home',friends:'Friends',events:'Events',shop:'Orb Shop',discover:'Discover',requests:'Membership',inbox:'Inbox',saved:'Saved',control:'Control panel'};
  document.title=(titles[parts[0]]||'Discover')+' · HC Club';
  await render();
}
state.route=route;
state.refresh=()=>render(true);
actions.close=close;
document.addEventListener('click',async event=>{
  const link=event.target.closest('a[href^="#"]');
  if(link){
    if(link.classList.contains('skip')){
      event.preventDefault();$('#content').tabIndex=-1;$('#content').focus();return;
    }
    close();
    document.body.classList.remove('menu-open');
    if(link.hash===location.hash){event.preventDefault();await route().catch(failure);}
    return;
  }
  if(event.target===modal){
    const box=modal.getBoundingClientRect();
    if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();
  }
  const button=event.target.closest('[data-act]');
  if(!button||button.disabled||button.dataset.running)return;
  const fn=actions[button.dataset.act];
  if(!fn)return;
  event.preventDefault();
  button.dataset.running='true';
  try{await fn(button.dataset,button,event);}
  catch(error){failure(error);}
  finally{delete button.dataset.running;}
});
document.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  const fn=forms[form.dataset.form];
  if(!fn||form.dataset.busy)return;
  const data=Object.fromEntries(new FormData(form));
  for(const el of form.querySelectorAll('[type=checkbox]'))data[el.name]=el.checked;
  const btn=event.submitter||form.querySelector('[type=submit]');
  if(btn)btn.disabled=true;
  form.dataset.busy='true';
  if(modal.open)modal.querySelector('.form-status').textContent='';
  try{await fn(data,form,event.submitter);}
  catch(error){failure(error);}
  finally{delete form.dataset.busy;if(btn)btn.disabled=false;}
});
function onInput(event){
  const el=event.target;
  if(Object.hasOwn(inputs,el.id))Promise.resolve().then(()=>inputs[el.id](el)).catch(failure);
}
document.addEventListener('input',onInput);
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!modal.open){
    event.preventDefault();actions.jump();
  }
  if(event.key==='Escape')document.body.classList.remove('menu-open');
  if(modal.open&&$('#jump-list')){
    const list=Array.from(document.querySelectorAll('#jump-query,#jump-list .choice'));
    const index=list.indexOf(event.target);
    if(event.key==='Enter'&&index===0){event.preventDefault();list[1]?.click();}
    if(index>=0&&event.key.startsWith('Arrow')&&['ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();list[(index+list.length+(event.key==='ArrowDown'?1:-1))%list.length]?.focus();
    }
  }
});
function refreshBadges(){
  if(!state.me)return;
  const totals={friends:state.data.friends.reduce((sum,f)=>sum+f.unread,0),inbox:state.data.notices.filter(n=>!n.seen).length,requests:state.data.requests.length};
  for(const el of document.querySelectorAll('.desk a.nav-link,.desk a.channel')){
    const [kind,id,key]=el.hash.slice(1).split('/');
    if(kind!=='club'&&!Object.hasOwn(totals,kind))continue;
    const value=kind==='club'?key?state.data.unread[id+':'+key]:unread(id):totals[kind];
    el.querySelector('.count')?.remove();
    if(value)el.insertAdjacentHTML('beforeend',count(value));
  }
}
function queueUpdate(){
  dirty=true;
  clearTimeout(pendingRefresh);
  pendingRefresh=setTimeout(update,200);
}
async function update(){
  if(!dirty||document.visibilityState==='hidden')return;
  dirty=false;
  const was=state.me;
  if(!await sync())return;
  if(was&&!state.me){location.reload();return;}
  if(state.room){
    if(state.room.query.club&&!state.data.joined.some(m=>m.club===state.room.query.club&&['leader','member'].includes(m.level))&&state.me.role==='student')return route();
    await refreshMessages();
  }
  if(!modal.open&&!state.room&&!document.activeElement.closest('input,textarea,select,form')&&!['shop','control'].includes(state.path[0]))await render(true);
  else if(state.room||state.path[0]==='shop'){
    const rail=$('#rail');
    if(rail){
      const fragment=document.createElement('template');
      fragment.innerHTML=shell();
      const scroll=rail.querySelector('.rail-clubs').scrollTop;
      rail.replaceWith(fragment.content.querySelector('#rail'));
      refreshFestival(true);
      $('.rail-clubs').scrollTop=scroll;
    }
  }
}
window.addEventListener('hc-data',queueUpdate);
let queued;
window.addEventListener('hc-thread',()=>{
 clearTimeout(queued);
 queued=setTimeout(async()=>{
  if(!state.me||document.hidden)return;
  if(state.room)await refreshMessages();
  else if(!modal.open&&['home','events','inbox'].includes(state.path[0])&&!document.activeElement.closest('input,textarea,select,form'))await render(true);
  refreshBadges();
 },100);
});
window.addEventListener('hashchange',()=>route().catch(failure));
window.addEventListener('online',queueUpdate);
window.addEventListener('unhandledrejection',event=>failure(event.reason));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.me){if(dirty)queueUpdate();else if(state.room)refreshMessages().then(refreshBadges).catch(failure);else refreshBadges();}});
setInterval(()=>{if($('#claim-button'))refreshTimer();},15000);
async function start(){
  applyPrefs();
  await sync();
  await route();
  showPhase();
  const pendingClub=sessionStorage.getItem('open-club');
  sessionStorage.removeItem('open-club');
  if(pendingClub&&state.me)actions.openClub({id:pendingClub});
}
actions.reload=()=>location.reload();
start().catch(error=>{
  root.innerHTML=`<section class="splash"><strong>HC Club</strong><p>${h(error.message)}</p>${action('reload','Reconnect','RefreshCw','btn primary')}</section>`;
  console.error(error);
});
