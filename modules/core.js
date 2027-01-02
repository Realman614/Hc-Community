import {charm,mascot,plateClass} from './effects.js?v=daylight2';
import {get,post} from './data.js';export {get,post};
import {clubById,findGood} from './catalog.js';

export const $=selector=>document.querySelector(selector);
export const root=$('#root'), modal=$('#overlay');
export const state={
  data:{counts:{},me:null}, path:[], busy:false, version:0,
  route:null, refresh:null, search:'', filter:'All clubs', studio:null, room:null,
  get me(){return this.data.me;}
};
export const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=(name,size=19,cls='')=>`<svg class="icon ${cls}" width="${size}" height="${size}" aria-hidden="true"><use href="./assets/icons.svg#${name}"/></svg>`;
export const attr=(key,value)=>value!==undefined&&value!==null?` data-${key}="${h(value)}"`:'';
export const action=(key,label,glyph='',cls='',data={})=>`<button type="button" data-act="${key}" class="${cls}" ${Object.entries(data).map(([k,v])=>attr(k,v)).join('')}>${glyph?icon(glyph):''}${label}</button>`;
export const ico=(key,title,glyph,data={},cls='')=>`<button type="button" class="ico ${cls}" data-act="${key}" aria-label="${h(title)}" title="${h(title)}" ${Object.entries(data).map(([k,v])=>attr(k,v)).join('')}>${icon(glyph,19)}</button>`;
export const link=(url,label,glyph='',cls='')=>`<a href="#${h(url)}" class="${cls}">${glyph?icon(glyph):''}${label}</a>`;
export const orbs=n=>`<span class="orb-value"><i class="orb"></i>${n==null?'—':n.toLocaleString()}</span>`;

export const membership=id=>state.data.joined?.find(item=>item.club===id);
export const belongs=id=>['member','leader'].includes(membership(id)?.level);
export const teacher=()=>state.me?.role==='teacher';
export const owner=()=>state.me?.role==='owner';
export const leads=id=>belongs(id)&&!!state.me?.leads.includes(id);
export const manager=id=>owner()||leads(id);
export const access=id=>owner()||teacher()||belongs(id);
export const myClubs=()=>state.data.joined.filter(c=>belongs(c.club)).map(c=>clubById(c.club));
export const unread=id=>Object.entries(state.data.unread).filter(([key])=>key.startsWith(id+':')).reduce((n,[,x])=>n+x,0);
export const date=(t,opts={month:'short',day:'numeric'})=>new Date(t).toLocaleDateString('en-US',opts);
export const clock=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
export const fullDate=t=>date(t,{weekday:'short',month:'short',day:'numeric'})+' · '+clock(t);
export const dayKey=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export function relative(t){
  const diff=Date.now()-t;
  if(diff<60000)return 'Just now';
  if(diff<3600000)return Math.floor(diff/60000)+'m ago';
  if(diff<86400000)return Math.floor(diff/3600000)+'h ago';
  return date(t);
}
export function art(id,cls='') {
  if(id==='campus')return `<span aria-hidden="true" class="art campus-art ${cls}"></span>`;
  const current=clubById(id);
  if(current?.custom)return `<span class="art custom-art tone${current.index%6} ${cls}" aria-hidden="true"><b>${h(current.mark)}</b></span>`;
  const index=current?.index??0;
  return `<span aria-hidden="true" class="art sheet${index<6?1:2} tile${index%6} ${cls}"></span>`;
}
export function avatar(person,size='md') {
  if(!person)return '';
  const photo=typeof person.photo==='string'&&(
    (person.photo.length<=65536&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(person.photo))||
    /^https:\/\/(?:lh[0-9]+\.googleusercontent\.com|firebasestorage\.googleapis\.com)\//i.test(person.photo)
  )?person.photo:'';
  const initials=String(person.name||person.handle||'HC').trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase();
  return `<span class="avatar ${size} hue${String(person.id).charCodeAt(0)%6}">${person.mascot?mascot:photo?`<img referrerpolicy="no-referrer" src="${h(photo)}" alt="">`:h(person.emoji||initials)}${charm(person.look?.[1])}</span>`;
}
export function display(person,showHandle=false) {
  return `<span class="display ink-${person.look?.[1]||'default'} font-${person.look?.[3]||'plain'}">${h(showHandle?'@'+person.handle:person.name)}</span>`;
}
export function tag(person,club){
  const role=person.role==='owner'?'DEV':person.role==='teacher'?'Teacher':person.leads?.some(id=>!club||id===club)?'CLL':'';
  return role?`<span class="role role-${role}">${icon(role==='DEV'?'Sparkles':role==='Teacher'?'GraduationCap':'Crown',12)}${role}</span>`:'';
}
export const profileButton=(person,club)=>`<button class="inline-name" data-act="profile" data-id="${h(person.id)}">${display(person)} ${tag(person,club)}</button>`;
export function banner(person){
  const plate=findGood(person.look?.[0]);return plate?`<span class="cover ${plateClass(person.look)}"></span>`:art('campus','cover');
}
export const empty=(glyph,title,description='',controls='')=>`<div class="empty">${icon(glyph,29)}<strong>${h(title)}</strong>${description?`<p>${h(description)}</p>`:''}${controls}</div>`;
export const heading=(title,subtitle='',actions='')=>`<div class="heading"><div><h1>${title}</h1>${subtitle?`<p>${subtitle}</p>`:''}</div><div class="row wrap">${actions}</div></div>`;
export const count=n=>n>0?`<span class="count">${n>99?'99+':n}</span>`:'';
export const searchInput=(id,hint,value='')=>`<label class="searchbox">${icon('Search',18)}<input type="search" autocomplete="off" aria-label="${h(hint)}" id="${id}" value="${h(value)}" placeholder="${h(hint)}"></label>`;
export function submit(label,cls='primary'){return `<button class="btn ${cls}" type="submit">${label}</button>`;}
export function show(title,content,cls=''){
  modal.className=cls;
  modal.setAttribute('aria-labelledby','modal-title');
  modal.innerHTML=`<div class="modal-top"><h2 id="modal-title">${title}</h2>${ico('close','Close','X')}</div><div class="modal-body">${content}<div class="form-status" role="alert"></div></div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  modal.querySelector('[autofocus]')?.focus();
}
export const close=()=>modal.close();
let toastTimer;
export function toast(text){
  const box=$('#toast');
  box.textContent=text;box.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,3300);
}
export function failure(error){
  if(error?.name==='AbortError')return;
  const text=error?.message||'Something went wrong. Try again.';
  const status=modal.querySelector('.form-status');
  if(modal.open&&status)status.textContent=text;else toast(text);
}
export async function sync(){
  const version=++state.version;
  const data=await get('state');
  if(version!==state.version)return false;
  state.data=data;
  return true;
}
export function go(route){
  close();
  if(location.hash==='#'+route)state.route();else location.hash=route;
}
export async function commit(name,payload,message,route){
  const start=state.path,origin=modal.open?modal.firstElementChild:null;
  const result=await post(name,payload);
  await sync();
  if(start!==state.path)return result;
  if(origin&&modal.firstElementChild===origin)close();
  if(route&&(!modal.open||modal.firstElementChild===origin))go(route);else await state.refresh();
  if(message)toast(message);
  return result;
}
export const actions=Object.create(null),forms=Object.create(null),inputs=Object.create(null);
export function ask(title,description,button,handler,extra='',danger=false){
  show(h(title),`<form data-form="confirm"><p>${h(description)}</p>${extra}<div class="buttons">${action('close','Cancel','','btn quiet')}${submit(button,danger?'danger':'primary')}</div></form>`);
  forms.confirm=handler;
}
export const key=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
export function copyText(text,success='Copied'){
  if(!navigator.clipboard){show('Copy link',`<textarea readonly>${h(text)}</textarea>`);return;}
  return navigator.clipboard.writeText(text).then(()=>toast(success));
}
export function fileURL(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Could not open this file.'));
    reader.readAsDataURL(file);
  });
}
export function download(url,name){
  const link=document.createElement('a');
  link.href=url;link.download=name;link.click();
}
export function preferences() {
  try{
    const raw=localStorage.getItem('hcSky.interface');
    if(raw){const p=JSON.parse(raw);if(p&&typeof p==='object'&&!Array.isArray(p))return p;}
    const prior=JSON.parse(localStorage.getItem('hc_device_preferences')||'null');
    if(prior)return {theme:prior.theme==='midnight'?'night':'day',compact:prior.compact,badges:prior.notificationBadges};
  }catch{}
  return {};
}
export function applyPrefs(p=preferences()){
  const body=document.body;
  body.dataset.theme=p.theme==='auto'?(matchMedia('(prefers-color-scheme:light)').matches?'day':'night'):p.theme==='day'?'day':'night';
  body.classList.toggle('hide-counts',p.badges===false);body.classList.toggle('compact',!!p.compact);body.classList.toggle('still',!!p.still);
  body.dataset.wall=state.me?.look?.[2]||'';
  document.documentElement.style.colorScheme=body.dataset.theme==='day'?'light':'dark';
  document.documentElement.dataset.theme=body.dataset.theme;
  document.querySelector('meta[name=theme-color]').content=body.dataset.theme==='day'?'#f6f6fd':'#0e1122';
}
