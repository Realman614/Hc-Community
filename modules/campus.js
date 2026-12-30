import {clubs,clubById,directoryId} from './catalog.js';
import {$,state,h,icon,action,ico,link,art,belongs,access,manager,teacher,owner,membership,avatar,tag,show,close,go,submit,forms,inputs,actions,commit,sync,post,toast,searchInput,empty,count,myClubs,unread,orbs} from './core.js';

const categories=['All clubs','Sports','Academic','Creative','Social'];
const navEntry=(id,name,symbol,n=0)=>link(id,name+count(n),symbol,'nav-link '+(state.path[0]===id?'selected':''));
const brand=()=>`<a href="#${state.me?'home':'discover'}" class="brand"><img src="./assets/hc.svg" alt="">HC Club</a>`;
export const searchControl=()=>`<button class="jump" data-act="jump" aria-label="Quick search" aria-keyshortcuts="Control+k Meta+k">${icon('Search')}<span>Quick search</span><kbd>⌘ K</kbd></button>`;
export function shell() {
  const me=state.me;
  if(!me)return `<header class="public-header"><div class="wrap-max header-in">${brand()}
    <nav>${navEntry('discover','Clubs','Compass')}${navEntry('events','Events','CalendarDays')}${navEntry('shop','Orb Shop','ShoppingBag')}</nav>
    <div class="header-actions">${ico('jump','Search HC Club','Search')}${action('login','Log in','','login-link')}${action('signup','Sign up','','btn gold')}</div>
  </div></header><main id="content"></main>
  <footer class="wrap-max">${brand()}<div class="row">${link('events','Events')}${link('shop','Orb Shop')}${action('guide','Student rules')}</div></footer>`;
  const next=state.data.friends.filter(f=>f.incoming&&!f.accepted).length+state.data.friends.reduce((n,f)=>n+f.unread,0);
  const bell=state.data.notices.filter(n=>!n.seen).length;
  const active=state.path[0];
  return `<div class="desk"><aside id="rail">
    <div class="rail-brand">${brand()}${ico('menu','Close menu','X',{},'mobile-only')}</div>
    ${searchControl()}
    <nav class="rail-nav">
      ${navEntry('home','Home','House')}${navEntry('discover','Explore clubs','Compass')}${navEntry('events','Events','CalendarDays')}
      ${navEntry('friends','Friends','Users',next)}${navEntry('inbox','Inbox','Bell',bell)}${navEntry('saved','Saved','Bookmark')}
      ${navEntry('requests','Membership','ClipboardList',state.data.requests.length)}
      ${navEntry('shop','Orb Shop','ShoppingBag')}
      ${owner()?navEntry('control','Control panel','ShieldCheck'):''}
    </nav>
    <div class="rail-section">${teacher()||owner()?'School clubs':'My clubs'}<a href="#discover" aria-label="Explore clubs">${icon('Plus',16)}</a></div>
    <div class="rail-clubs">${(owner()||teacher()?clubs:myClubs()).map(c=>`<a class="nav-link ${active==='club'&&state.path[1]===c.id?'selected':''}" href="#club/${c.id}" title="${h(c.name)}">${art(c.id,'mini')}<span>${h(c.name)}</span>${count(unread(c.id))}</a>`).join('')||link('discover','Find your first club','Sparkles','nav-link')}</div>
    <div class="rail-account">${action('profile',avatar(me)+`<span><strong>${h(me.name)}</strong><small>@${h(me.handle)}</small></span>`,'','account',{id:me.id})}${ico('settings','Settings','Settings')}</div>
  </aside><button class="shade" data-act="menu" aria-label="Close menu"></button>
  <div id="desk-view"><header class="mobile-bar">${ico('menu','Menu','Menu')}${brand()}${ico('jump','Search','Search')}</header>
    <main id="content"></main></div>
    <nav class="bottom-nav">${navEntry('home','Home','House')}${navEntry('discover','Clubs','Compass')}${navEntry('friends','Friends','Users',next)}${navEntry('events','Events','CalendarDays')}${navEntry('inbox','Inbox','Bell',bell)}</nav>
  </div>`;
}
export function clubCard(c) {
  const joined=belongs(c.id);
  const status=membership(c.id)?.level;
  const note=joined?(membership(c.id).level==='leader'?'Leader':'Joined'):status==='pending'?'Pending':'';
  return `<button data-act="openClub" data-id="${c.id}" class="club-card">
    <span class="card-image">${art(c.id)}${note?`<span class="card-state">${icon(joined?'Check':'Clock3',13)}${note}</span>`:''}</span>
    <span class="card-body"><span class="card-meta">${c.category}${state.me&&state.data.counts[c.id]!=null?`<span>${icon('Users',14)}${state.data.counts[c.id]}</span>`:''}</span>
    <span class="card-name">${h(c.name)}${icon('ArrowUpRight',19)}</span>${c.zh?`<span class="zh">${c.zh}</span>`:''}
    <span class="card-copy">${h(c.about)}</span></span></button>`;
}
function matching(input,category) {
  const needle=input.trim().toLowerCase();
  return clubs.filter(c=>(!category||category==='All clubs'||category===c.category)&&[c.name,c.zh,c.category,c.id,c.id==='mun'?'model united nations':''].join(' ').toLowerCase().includes(needle));
}
function cards(){
  const found=matching(state.search,state.filter);
  return found.map(clubCard).join('')||empty('Search','No matching clubs','Try another name or clear your filters.',action('clearClubs','Clear filters','','btn mild'));
}
function directory(){
  return `<div class="directory" id="clubs">
    <div class="directory-top"><h2>Explore clubs</h2>${searchInput('club-query','Search clubs…',state.search)}</div>
    <div class="filters" id="categories">${[...categories,...(clubs.some(c=>c.category==='Technology')?['Technology']:[])].map(k=>action('filterClubs',k,'',state.filter===k?'active':'',{category:k})).join('')}</div>
    <div class="club-grid" id="directory-cards">${cards()}</div>
  </div>`;
}
export function discover(){
  if(state.me)return `<div class="page explore-page">${directory()}</div>`;
  return `<section class="hero">
    <div class="sky"></div><div class="stars" aria-hidden="true"></div>
    <div class="wrap-max intro">
      <h1>Life after <br><em>the bell.</em></h1>
      <p>Find your school clubs, meet teammates and plan what’s next, all in one place.</p>
      <div class="row hero-actions">${action('explore','Explore clubs '+icon('ArrowDown',18),'','btn gold')}${action('signup','Join HC Club', '','btn glass')}</div>
    </div>
  </section><div class="wrap-max">${directory()}</div>`;
}
actions.explore=()=>$('#clubs').scrollIntoView({behavior:document.body.classList.contains('still')?'instant':'smooth'});
function updateCards(){
  for(const chip of document.querySelectorAll('#categories button'))chip.classList.toggle('active',state.filter===chip.dataset.category);
  $('#directory-cards').innerHTML=cards();
}
inputs['club-query']=el=>{state.search=el.value;updateCards();};
actions.filterClubs=({category})=>{state.filter=category;updateCards();};
actions.clearClubs=()=>{state.search='';state.filter='All clubs';$('#club-query').value='';updateCards();};
actions.openClub=({id})=>{
  id=directoryId(id);
  if(!clubById(id))return go('discover');
  if(access(id))return go('club/'+id);
  const c=clubById(id);
  const status=membership(id)?.level;
  const total=state.data.counts[id];
  let footer;
  if(!state.me)footer=action('joinLogin','Log in to view membership','ArrowRight','btn primary full',{id});
  else if(state.data.admissionError)footer='<p class="notice">'+h(state.data.admissionError)+'</p>'+action('reload','Retry','RefreshCw','btn mild full');
  else if(status==='pending')footer='<p class="notice">Your request is waiting for review.</p>'+link('requests','View requests','ClipboardList','btn mild full');
  else footer=`<form data-form="apply"><input type="hidden" name="club" value="${id}">
    <p class="small">A club leader or the developer will review your request. You can enter after approval.</p>
    ${submit(status==='declined'?'Apply again':'Request to join')}</form>`;
  show(h(c.name),`${art(id,'overview-art')}<div class="row small meta">${c.zh} <span>${c.category}</span>${state.me&&total!=null?' · '+total+(total===1?' member':' members'):''}</div>
    <p>${h(c.about)}</p><div class="pills">${c.channels.map(channel=>`<span># ${channel}</span>`).join('')}</div>${footer}`);
};
actions.joinLogin=({id})=>{state.afterAuth='discover';state.joinAfter=id;actions.login();};
forms.apply=b=>commit('apply',b,'Request sent to the club.','requests');
actions.menu=()=>document.body.classList.toggle('menu-open');
actions.guide=()=>show('Student rules',`<div class="stack guidance">
  <section><h3>Respect people</h3><p>Debate the idea. Give credit for work you share. Leave out insults, bullying, threats and harmful jokes.</p></section>
  <section><h3>Protect privacy</h3><p>Keep passwords and friend codes private. Ask permission before sharing photos, private conversations or personal details.</p></section>
  <section><h3>Use each channel for its purpose</h3><p>Post relevant questions and updates. Avoid spam, impersonation and sharing answers to graded work. Club leaders can upload files for their clubs.</p></section>
  <section><h3>Look out for each other</h3><p>Show a trusted teacher any harmful messages. The school developer can review club messages. Keep private conversations between friends.</p></section></div>`);
actions.jump=()=>{
  show('Quick search',searchInput('jump-query','Search clubs, channels, friends and pages')+'<div id="jump-list" class="stack tight"></div>','quick-dialog');
  $('#jump-query').focus();inputs['jump-query']($('#jump-query'));
};
inputs['jump-query']=el=>{
  const term=el.value.trim().toLowerCase(),options=[];
  const pages=state.me?['home','discover','friends','events','inbox','requests','saved','shop',...(owner()?['control']:[])]:['discover','events','shop'];
  for(const page of pages){
    const label=({shop:'Orb Shop',discover:'Explore clubs',requests:'Membership',control:'Control panel'})[page]||page[0].toUpperCase()+page.slice(1);
    if(term&&label.toLowerCase().includes(term))options.push(link(page,label,'ArrowUpRight','choice'));
  }
  for(const c of matching(term))options.push(action('openClub',art(c.id,'mini')+h(c.name)+' <small>'+c.zh+'</small>','','choice',{id:c.id}));
  if(state.me&&term){
    for(const c of clubs.filter(c=>access(c.id)))for(const ch of c.channels)if(('#'+ch).includes(term))
      options.push(link('club/'+c.id+'/'+ch,ch+' <small>'+h(c.name)+'</small>','Hash','choice'));
    for(const f of state.data.friends.filter(f=>f.accepted))if((f.name+f.handle).toLowerCase().includes(term))
      options.push(link('friends/'+f.id,h(f.name),'MessageCircle','choice'));
  }
  $('#jump-list').innerHTML=options.join('')||empty('Search','No results');
};
