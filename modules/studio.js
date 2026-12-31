import {T,lang} from './language.js';
import {oneDay} from './catalog.js';
import {items,collections,itemFor,dummy,burst,badge,scenes,pairedScene,plateClass} from './effects.js?v=scenes1';
import {identityCard} from './account.js';
import {$,state,inputs,copyText,icon,action,ico,avatar,display,orbs,h,show,actions,commit,toast,ask} from './core.js';

const categories=['Avatar decorations','Profile effects','Nameplates','Profile frames','Display names','Sets','Scene pairs'];
const slots=[1,0,0,2,3,-1];
const palette=['#549fff','#ff803e','#38ded4','#ff81b4','#79d973','#b189ff'];
const colors=['Blue','Orange','Aqua','Pink','Green','Purple'];
const themes=['Space','Adventure','Ocean','Floral','Nature','Fantasy'];
const equipped=i=>i.parts?pairedScene(state.me?.look)?.id===i.id:state.me?.look[i.slot]===i.id;
const owned=i=>i.parts?i.parts.every(owned):state.me?.owned.includes(i.id);
const cost=i=>i.parts?i.parts.reduce((sum,p)=>sum+(owned(p)?0:p.price),0):i.price;
const sceneLook=(i,person=state.me||dummy)=>[i.plate,person.look[1],i.frame,person.look[3]];
const preview=(i,mine=state.me||dummy)=>({...mine,look:mine.look.map((id,index)=>i.slot===index?i.id:id)});
const price=i=>equipped(i)?`<span class="worn">${icon('Check',14)} Equipped</span>`:owned(i)?'<span class="accent">Owned</span>':orbs(cost(i));
const displayTitle=(i,tab)=>tab===2?i.benefit.replace(' effect',''):i.title;
const pieces=n=>items.filter(i=>i.idx===n);
const goods=categories.flatMap((type,k)=> (k===5?collections.map((title,idx)=>({idx,title:title+' set',id:'set-'+idx,slot:-1})):items.filter(i=>i.slot===slots[k])).map(i=>({
  ...i,type,k,title:displayTitle(i,k+1),key:k===1?'fx-'+i.id:i.id
})));
goods.push(...scenes.map(i=>({...i,k:6,type:categories[6],key:i.id,slot:0})));
const byKey=key=>goods.find(i=>i.key===key);
const favoriteKey=()=> 'hc-shop-hearts-'+(state.me?.id||'guest');
function initial(view='featured'){
  let hearts=[];
  try{hearts=JSON.parse(localStorage.getItem(favoriteKey())||'[]').filter(byKey)}catch{}
  return {view,hearts,query:'',sort:'For you',types:[],colors:[],themes:[],affordable:false,unowned:false,filters:matchMedia('(min-width:960px)').matches};
}
function art(i){
  if(i.parts)return `<span class="scene-print paired ${i.id}"></span>
    <span class="scene-strip nameplate paired ${i.id}">${avatar(dummy,'sm')}<b></b></span>`;
  const person=preview(i,dummy);
  if(i.slot===-1){
    const [plate,decor,frame]=pieces(i.idx);
    return `<span class="look-stack"><span class="swatch skin-${frame.id} frame-${frame.id}">${badge(frame.id)}${avatar(dummy)}<b></b><b></b></span>
      <span class="look-band plate-${plate.id}">${avatar(dummy,'sm')}<b></b></span>${avatar(preview(decor,dummy),'xl')}</span>`;
  }
  if(i.slot===1)return avatar(person,'xl')+(state.me?`<span class="on-you">${avatar(preview(i),'xl')}</span>`:'');
  if(i.k===1)return `<span class="effect-demo plate-${i.id}"><span class="profile-shadow">${avatar(person,'lg')}<b></b><b></b></span>${burst(i.id)}</span>`;
  if(i.slot===0)return `<span class="plate-list"><i></i><span class="shop-strip nameplate plate-${i.id}">${avatar(person,'sm')}<b></b></span><i></i></span>`;
  if(i.slot===2)return `<span class="swatch skin-${i.id} frame-${i.id}">${badge(i.id)}${avatar(person,'lg')}<b></b><b></b></span>`;
  return `<span class="letter-demo">${display({...person,name:state.me?.name||'Sky',look:['',pieces(i.idx)[1].id,'',i.id]})}</span>`;
}
function tile(i){
  const set=i.slot===-1,liked=state.studio.hearts.includes(i.key);
  const cta=i.parts?'Try pair':set?'View set':owned(i)?'Try on':state.me&&state.me.balance>=i.price?'Buy for '+orbs(i.price):'Try on';
  return `<article class="merch-card tone${i.idx} kind-${i.k}">
    <button type="button" class="merch-open" data-act="${i.parts?'scenePreview':set?'collection':'inspect'}" data-index="${set?i.idx:''}" data-id="${i.id}" data-tab="${i.k+1}" aria-label="${i.title} · ${i.type}${set?'':', '+cost(i)+' Orbs'}">
      <span class="merch-art" aria-hidden="true">${art(i)}</span>
      <span class="merch-label"><strong>${i.title}</strong><span class="merch-cost">${set?'4 pieces · Sold separately':price(i)}</span>
      <span class="merch-cta">${cta}</span></span>
    </button>
    <button type="button" data-act="heartItem" data-key="${i.key}" aria-pressed="${liked}" aria-label="Favorite ${i.title}" class="heart-item">${icon('Heart',17)}</button>
    ${ico('shareMerch','Share '+i.title,'Link2',{key:i.key},'send-look')}
  </article>`;
}
function rail(keys){
  return `<div class="merch-rail">${ico('slideGoods','Previous items','ChevronLeft',{dir:-1},'prev-goods')}
    <div class="merch-track">${keys.map(key=>tile(byKey(key))).join('')}</div>
    ${ico('slideGoods','More items','ChevronRight',{dir:1},'next-goods')}</div>`;
}
const browseBtn=(label,k='')=>action('browseGoods',label,'','market-btn',{kind:k});
function sorting(shuffle=false){
  return `<div class="market-sort"><label for="shop-sort">Sort by</label><select id="shop-sort">${['For you','Price: low to high','Price: high to low','Name A–Z','Shuffled'].map(s=>`<option ${state.studio.sort===s?'selected':''}>${s}</option>`).join('')}</select>
  ${shuffle?action('shuffleGoods','Shuffle','Dices','market-btn'):''}</div>`;
}
function sortGoods(list){
  const {sort,order}=state.studio;
  if(sort==='Shuffled'&&order)return list.sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key));
  if(sort.startsWith('Price'))return list.sort((a,b)=>a.slot===-1||b.slot===-1?Number(a.slot===-1)-Number(b.slot===-1):(cost(a)-cost(b))*(sort.includes('low to')?1:-1));
  if(sort==='Name A–Z')return list.sort((a,b)=>a.title.localeCompare(b.title));
  return list;
}
function featured(){
  return `<section class="moon-promo"><div class="market-width"><div><div class="moon-kicker">✦　HC CLUB ORIGINALS</div><h1>Moonlight</h1></div>
    ${action('collection','Shop the collection','','moon-link',{index:5})}</div></section>
    <div class="market-width featured-goods">
    ${rail(['set-5','set-0','iris','cobalt','fx-sunset','sunset'])}
    <section><div class="market-row"><h2>New nameplates</h2>${browseBtn('See all 20',6)}</div>
      ${rail([0,7,2,12,18,5,19,4].map(n=>'scene-'+n))}</section>
    <section><div class="market-row"><h2>Avatar decorations</h2>${browseBtn('Shop all decorations',0)}</div>
    ${rail(['mulberry','ember','lagoon','jade','cobalt','iris'])}</section>
    <section><div class="market-row"><h2>Find your style</h2>${sorting(true)}</div>
    <div class="merch-grid" id="style-grid">${styles()}</div></section>
    <div class="market-end">${browseBtn('Shop all')}</div></div>`;
}
function styles(){
  const curated=['fx-rally-court','night-atlas','fx-sunset','ripple','weave','set-2','fx-paper-peaks','aurora','fx-tidal-relay','set-4','fx-night-atlas','blueprint','sunset','set-3','grid','fx-aurora'];
  return sortGoods(curated.map(byKey)).map(tile).join('');
}
function filters(){
  const s=state.studio;
  const checks=(group,values)=>values.map((name,j)=>`<label><input type="checkbox" data-group="${group}" value="${j}" ${s[group].includes(j)?'checked':''}>${name}</label>`).join('');
  return `<aside class="market-filter"><div class="market-row"><h3>Filters</h3>${action('clearGoods','Reset')}</div>
    <h4>Item type</h4>${checks('types',categories)}
    ${state.me?`<h4>Show only</h4><label><input type="checkbox" data-flag="affordable" ${s.affordable?'checked':''}>Within my balance</label>
    <label><input type="checkbox" data-flag="unowned" ${s.unowned?'checked':''}>Unowned</label>`:''}
    <h4>Color</h4><div class="color-options">${colors.map((name,j)=>`<button data-act="filterGoods" data-group="colors" data-n="${j}" aria-pressed="${s.colors.includes(j)}" style="--paint:${palette[j]}" title="${name}" aria-label="${name}"></button>`).join('')}</div>
    <h4>Theme</h4><div class="theme-options">${themes.map((name,j)=>`<button data-act="filterGoods" data-group="themes" data-n="${j}" aria-pressed="${s.themes.includes(j)}">${icon(['Rocket','Compass','Sun','Sparkles','CloudSun','MoonStar'][j],14)}${name}</button>`).join('')}</div></aside>`;
}
function results(){
  const s=state.studio;
  let list=goods.filter(i=>{
    if(s.view==='favorites'&&!s.hearts.includes(i.key))return false;
    if(s.view==='mine'&&(i.slot<0||!owned(i)))return false;
    if(s.view==='orbs'&&(i.slot<0||i.k===1))return false;
    if(s.types.length&&!s.types.includes(i.k)&&!(i.parts&&s.types.includes(2))||s.colors.length&&!s.colors.includes(i.idx)||s.themes.length&&!s.themes.includes(i.idx))return false;
    if(s.affordable&&(i.slot<0||state.me?.balance==null||cost(i)>state.me.balance))return false;
    if(s.unowned&&(i.slot<0?pieces(i.idx).every(owned):owned(i)))return false;
    return [i.name,i.title,i.type,i.tags,i.parts?"nameplates":"",i.benefit,colors[i.idx],themes[i.idx],collections[i.idx]].join(' ').toLowerCase().includes(s.query.trim().toLowerCase());
  });
  if(!list.length){
    const note=s.view==='favorites'&&!s.hearts.length?'Tap a heart to save an item in this browser.':s.view==='mine'&&!state.me?'Log in to view your items.':'No matching items';
    return `<div class="market-empty"><p>${note}</p>${s.view==='mine'&&!state.me?action('login','Log in','','market-btn'):browseBtn('Shop all')}</div>`;
  }
  return `<div class="merch-grid">${sortGoods(list).map(tile).join('')}</div>`;
}
function storefront(){
  const s=state.studio,me=state.me;
  if(s.view==='featured')return featured();
  if(s.view==='orbs')return `<section class="earn-orbs"><div class="market-width"><div><h1>HC Club Orbs</h1><p>Claim 10 Orbs every 24 hours. Keep every item you buy.</p></div>
    <div class="wallet">${me?orbs(me.balance)+action('claim','Claim 10 Orbs','Sparkles','market-btn',{reward:1}).replace('<button','<button id="claim-button"'):action('login','Log in to claim','','market-btn')}</div></div></section>
    <div class="market-width" id="market-results">${results()}</div>`;
  const title=({mine:'My items',favorites:'Favorites',browse:s.query?'Search results':s.types.length===1?categories[s.types[0]]:'Shop all'})[s.view];
  return `<div class="market-list ${s.filters?'has-filters':''}"><section><div class="market-row"><h2 id="market-title">${title}</h2>${sorting()}
    ${action('toggleFilters',s.filters?'Hide filters':'Filters','SlidersHorizontal','market-btn')}</div>
    <div id="market-results">${results()}</div></section>${s.filters?filters():''}</div>`;
}
function shopBar(){
  const s=state.studio;
  const nav=(view,label)=>action('marketView',label,'',s.view===view?'current':'',{view});
  const menu=(title,contents,active=false)=>`<details class="market-menu"><summary class="${active?'current':''}">${title}${icon('ChevronDown',14)}</summary><div>${contents}</div></details>`;
  return `<nav class="market-bar" aria-label="Orb Shop">
    <div class="market-tabs">${icon('ShoppingBag',21)}${nav('featured','Featured')}
    ${menu('Browse',categories.map((c,k)=>browseBtn(c,k)).join('')+browseBtn('Shop all'),s.view==='browse')}
    ${nav('orbs','Orb Shop')}
    ${menu('Collections',collections.map((c,n)=>action('collection',`<i style="background:${palette[n]}"></i>${c}`,'','',{index:n})).join(''))}
    ${nav('mine','My items')}</div>
    <div class="market-tools"><label class="searchbox">${icon('Search',16)}<input type="search" id="merch-query" aria-label="Search shop" placeholder="Search shop" value="${h(s.query)}"></label>
    ${ico('marketView','Favorites','Heart',{view:'favorites'},s.view==='favorites'?'loving':'')}
    ${ico('mix','Style studio','WandSparkles')}
    ${state.me?action('marketView',orbs(state.me.balance),'','balance-link',{view:'orbs'}):''}</div></nav>`;
}
export function shop(sub){
  if(!state.studio&&sub==='scenes'){
    state.studio=initial('browse');
    state.studio.types=[6];
    state.studio.filters=false;
  }
  state.studio??=initial();
  return `<div class="market">${shopBar()}<div id="storefront">${storefront()}</div></div>`;
}
function redraw(){
  $('#storefront').innerHTML=storefront();
  refreshTimer();
}
function switchView(view,kind='',query=''){
  if(location.hash==='#shop/scenes')history.replaceState(null,'','#shop');
  state.studio=initial(view);
  if(kind!=='')state.studio.types=[Number(kind)];
  state.studio.query=query;
  $('.market-bar').outerHTML=shopBar();
  redraw();window.scrollTo(0,0);
}
actions.marketView=({view})=>switchView(view);
actions.browseGoods=({kind})=>switchView('browse',kind);
actions.toggleFilters=()=>{state.studio.filters=!state.studio.filters;redraw()};
actions.clearGoods=()=>{state.studio=initial('browse');state.studio.filters=true;$('#merch-query').value='';redraw()};
inputs['merch-query']=el=>{
  if(state.studio.view!=='browse'){
    state.studio=initial('browse');
    document.querySelectorAll('.market-bar .current,.market-bar .loving').forEach(x=>x.classList.remove('current','loving'));
    $('.market-menu summary').classList.add('current');
  }
  state.studio.query=el.value;
  redraw();
  window.scrollTo(0,0);
};
function updateGoods(){
  if($('#style-grid'))$('#style-grid').innerHTML=styles();
  else $('#market-results').innerHTML=results();
}
function shuffleGoods(){
  const s=state.studio;
  s.sort='Shuffled';s.order=goods.map(i=>i.key);
  for(let j=s.order.length-1;j>0;j--){
    const n=Math.floor(Math.random()*(j+1));
    [s.order[j],s.order[n]]=[s.order[n],s.order[j]];
  }
  $('#shop-sort').value=s.sort;updateGoods();
}
inputs['shop-sort']=el=>{
  if(el.value==='Shuffled')return shuffleGoods();
  state.studio.sort=el.value;updateGoods();
};
actions.shuffleGoods=shuffleGoods;
actions.filterGoods=({group,n},el)=>{
  const s=state.studio,arr=s[group],index=Number(n);
  if(arr.includes(index))arr.splice(arr.indexOf(index),1);else arr.push(index);
  el.setAttribute('aria-pressed',arr.includes(index));updateGoods();
};
document.addEventListener('change',e=>{
  const el=e.target;
  if(!el.closest('.market-filter'))return;
  const s=state.studio;
  if(el.dataset.flag)s[el.dataset.flag]=el.checked;
  else s.types=Array.from(document.querySelectorAll('.market-filter [data-group="types"]:checked'),x=>Number(x.value));
  $('#market-title').textContent=s.view==='browse'?(s.query?'Search results':s.types.length===1?categories[s.types[0]]:'Shop all'):$('#market-title').textContent;
  updateGoods();
});
document.addEventListener('click',e=>{
  for(const m of document.querySelectorAll('.market-menu[open]'))if(!m.querySelector('summary').contains(e.target))m.open=false;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')for(const m of document.querySelectorAll('.market-menu[open]'))m.open=false;
});
actions.heartItem=({key})=>{
  const s=state.studio,liked=!s.hearts.includes(key);
  s.hearts=liked?[...s.hearts,key]:s.hearts.filter(k=>k!==key);
  try{localStorage.setItem(favoriteKey(),JSON.stringify(s.hearts))}catch{toast('This browser could not save your favorites.')}
  if(s.view==='favorites')return updateGoods();
  document.querySelectorAll('.heart-item').forEach(btn=>{if(btn.dataset.key===key)btn.setAttribute('aria-pressed',liked)});
};
actions.shareMerch=({key})=>{
  const i=byKey(key);
  const look=i.parts?sceneLook(i,dummy):i.slot===-1?pieces(i.idx).map(x=>x.id):preview(i,dummy).look;
  return copyText(location.href.split('#')[0]+'#shop/look/'+look.map(x=>x||'0').join('.'),'Look link copied.');
};
actions.slideGoods=({dir},button)=>{
  const track=button.parentElement.querySelector('.merch-track');
  const step=track.children[1].offsetLeft-track.children[0].offsetLeft;
  const max=track.scrollWidth-track.clientWidth;
  const target=dir>0&&track.scrollLeft>=max-2?0:dir<0&&track.scrollLeft<2?max:track.scrollLeft+Number(dir)*step*2;
  track.scrollTo({left:target,behavior:document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
};

export function refreshTimer(){
  const button=$('#claim-button'),me=state.me;
  if(!button||!me)return;
  const left=me.lastClaim+oneDay-Date.now();
  if(me.balance===null){button.disabled=true;button.textContent='Wallet unavailable';return;}
  button.disabled=left>0;
  const secs=Math.ceil(left/1000);
  button.innerHTML=left>0?icon('Clock3',16)+(lang==='zh-Hans'?' 距下次 ':lang==='es'?' En ':' Next in ')+Math.floor(secs/3600)+'h '+Math.floor(secs%3600/60)+'m':icon('Sparkles',16)+' '+T('Claim 10 Orbs');
  button.title='One claim every 24 hours';
}
actions.claim=async()=>{
  await commit('claim',{},'10 Orbs added to your wallet.');
  $('#claim-button')?.closest('.wallet')?.classList.add('rewarded');
};
function runway(person){
  return `<div class="runway wallpaper skin-${person.look[2]}">
    ${identityCard(person)}
    <div class="person-row nameplate ${plateClass(person.look)}">${avatar(person,'sm')}${display(person)}<span class="push">${icon('MessageCircle',17)}</span></div>
    <div class="preview-chat">${avatar(person)}<div>${display(person)}<p>See you after school!</p></div></div>
    </div>`;
}
actions.replay=()=>{
  const box=$('.runway');
  if(box)box.replaceWith(box.cloneNode(true));
};
actions.collection=({index})=>{
  const n=Number(index),set=items.filter(i=>i.idx===n);
  const person={...(state.me||dummy),look:set.map(i=>i.id)};
  show(collections[n],`<div class="fitting"><div>${runway(person)}${action('replay','Replay effects','RefreshCw','btn quiet full')}</div>
    <div class="stack tight"><h3>Get the look</h3><p class="small">Pick any piece to try it with your current look. Each is sold separately.</p>
      ${set.map(i=>action('inspect',`<span class="grow">${i.title}<small>${i.benefit}</small></span>${price(i)}`,'','choice',{id:i.id,index})).join('')}
    ${action('mix','Mix and match','WandSparkles','btn mild',{index:n})}</div></div>`,'wide fitting-dialog');
};
actions.scenePreview=({id})=>{
  const i=byKey(id),me=state.me;
  if(!i?.parts)return;
  const person={...(me||dummy),look:sceneLook(i)};
  const rows=i.parts.map(p=>{
    const canBuy=me&&!owned(p)&&me.balance>=p.price;
    const label=`<span class="grow">${p.title}<small>${p.slot===0?'Nameplate':'Profile frame'}</small></span>${canBuy?'Buy ':''}${price(p)}`;
    return canBuy?action('purchase',label,'','choice',{sku:p.id,index:i.id}):`<div class="choice">${label}</div>`;
  }).join('');
  const button=!me?action('login','Log in to use this pair','','btn primary full'):
    equipped(i)?action('wear','Unequip nameplate','Shirt','btn mild full',{sku:i.plate}):
    owned(i)?action('equipScene','Equip pair','Shirt','btn primary full',{id}):
    `<div class="between"><small>Remaining cost</small>${orbs(cost(i))}</div>
      <p class="small">${me.balance==null?'Wallet unavailable.':me.balance<cost(i)?(cost(i)-me.balance)+' more Orbs needed for both pieces.':'Select a piece above to review its purchase.'}</p>`;
  show(i.title,`<div class="fitting"><div>${runway(person)}${action('replay','Replay effects','RefreshCw','btn quiet full')}</div>
    <div class="stack tight"><h3>Nameplate + frame</h3>
    <p class="small">Wear these two pieces together to reveal this scene. Changing either piece changes the artwork. Each piece is sold separately.</p>
    ${rows}${button}${action('mix','Try in Style studio','WandSparkles','btn mild full',{preset:person.look.map(x=>x||'0').join('.')})}</div></div>`,'wide fitting-dialog');
};
actions.equipScene=({id})=>{
  const i=byKey(id);
  if(!i?.parts||!owned(i))return;
  return ask('Equip '+i.title+'?','This replaces your nameplate and frame. Your avatar decoration and lettering stay the same.','Equip pair',()=>commit('wearSet',{look:sceneLook(i)},'Scene equipped.'));
};
actions.inspect=({id,tab,index})=>{
  const item=itemFor(id),me=state.me;
  const inStudio=index==='mix';
  const person=inStudio?{...(me||dummy),look:mixLook}:preview(item);
  const enough=me?.balance>=item.price;
  const button=!me?action('login','Log in to buy','','btn primary full'):owned(item)?
    action('wear',equipped(item)?'Unequip':'Equip','Shirt','btn primary full',{sku:id}):
    enough?action('purchase','Buy for '+orbs(item.price),'','btn gold full',{sku:id,index}):`<p class="notice">${me.balance===null?'Your wallet is unavailable.':(item.price-me.balance)+' more Orbs needed. Check in daily to earn 10.'}</p>`;
  show(displayTitle(item,Number(tab)),`<div class="fitting"><div>${runway(person)}${action('replay','Replay effects','RefreshCw','btn quiet full')}</div>
  <div class="stack"><p class="eyebrow">${collections[item.idx]} collection</p><h3>${item.detail}</h3>
    ${[0,2].includes(item.slot)&&pairedScene(person.look)?`<p class="notice">With your other pieces, this shows the ${pairedScene(person.look).title} scene.</p>`:''}
    <p>Includes ${item.name} and ${item.slot===0?item.benefit:item.slot===1?item.title+' avatar art':item.slot===2?item.title+' frame':'a matching chat style'}.</p>
    ${me?`<div class="between"><small>Your balance</small>${orbs(me.balance)}</div>`:''}
    ${button}${inStudio?action('mix','Back to studio','ArrowLeft','btn mild full',{resume:1}):action('collection','See the full look','Layers','btn mild full',{index:item.idx})}</div></div>`,'wide fitting-dialog');
};
actions.purchase=({sku,index})=>{
  const item=itemFor(sku);
  ask('Buy '+item.title+'?',`Spend ${item.price} Orbs from your HC Club wallet? You’ll have ${(state.me.balance-item.price).toLocaleString()} left.`,'Confirm purchase',async()=>{
    await commit('buy',{sku});
    if(state.path[0]!=='shop')return;
    if(byKey(index)?.parts)actions.scenePreview({id:index});
    else if(index==='mix')actions.mix({resume:1});
    else actions.inspect({id:sku});
  });
};
actions.wear=async({sku})=>{
  const remove=equipped(itemFor(sku));
  await commit('wear',{sku,remove},remove?'Unequipped.':'Equipped. Your new look is live.');
};

// A share link encodes catalog IDs only. Opening it never performs a purchase.
let mixLook=[];
const partNames=['Nameplate + effect','Avatar + name color','Frame + wallpaper','Lettering'];
actions.mix=({index,preset,resume})=>{
  if(preset){
    mixLook=preset.split('.').map(s=>s==='0'?'':s);
    if(mixLook.length!==4||mixLook.some((id,slot)=>id&&itemFor(id)?.slot!==slot)){toast('This look is unavailable.');return;}
  }else if(!resume){
    const current=state.me?.look;
    mixLook=index!=null?items.filter(i=>i.idx===Number(index)).map(i=>i.id):
      current?.some(Boolean)?[...current]:['night-atlas','iris','dots','folio'];
  }
  show('Style studio',`<div class="fitting"><div><div id="preview-set"></div>
    <div class="between studio-tools">${action('shuffle','Shuffle','Dices','btn mild small')}${action('replay','Replay','RefreshCw','btn quiet small')}${ico('shareLook','Copy look link','Link2')}</div>
    <div role="status" id="share-note"></div>
    </div>
    <section class="stack tight">
      <p class="small">Mix pieces before spending any Orbs.</p>
      ${partNames.map((title,slot)=>`<div class="mix-row"><label for="mix-${slot}">${title}</label>
        <div class="row"><select id="mix-${slot}"><option value="">None</option>${items.filter(i=>i.slot===slot).map(i=>`<option value="${i.id}" ${mixLook[slot]===i.id?'selected':''}>${h(i.title)} · ${owned(i)?'Owned':cost(i)+' Orbs'}</option>`).join('')}</select>${ico('piece','Inspect piece','ArrowUpRight',{slot})}</div></div>`).join('')}
      <div id="scene-label"></div><div id="studio-cost"></div>
    </section></div>`,'wide fitting-dialog');
  refreshMix();
};
function refreshMix(){
  $('#preview-set').innerHTML=runway({...(state.me||dummy),look:mixLook});
  const scene=pairedScene(mixLook);
  $('#scene-label').textContent=scene?'Scene pair · '+scene.title:'';
  const missing=mixLook.filter(Boolean).map(itemFor).filter(i=>!owned(i));
  const total=missing.reduce((sum,i)=>sum+i.price,0);
  $('#studio-cost').innerHTML=missing.length?`<div class="between"><small>Unowned pieces · ${missing.length}</small>${orbs(total)}</div>
    ${action('inspect','View '+h(missing[0].title),'ShoppingBag','btn primary full',{id:missing[0].id,index:'mix'})}`:
    state.me?action('wearSet','Equip look','Shirt','btn primary full'):action('login','Log in','','btn primary full');
  for(const [slot,id] of mixLook.entries())$('[data-act=piece][data-slot="'+slot+'"]').disabled=!id;
  $('#share-note').textContent='';
}
for(let slot=0;slot<4;slot++)inputs['mix-'+slot]=el=>{mixLook[slot]=el.value;refreshMix();};
actions.shuffle=()=>{
  mixLook=partNames.map((_,i)=>items[6*i+Math.floor(Math.random()*6)].id);
  mixLook.forEach((id,i)=>$('#mix-'+i).value=id);refreshMix();
};
actions.piece=({slot})=>actions.inspect({id:mixLook[slot],index:'mix'});
actions.shareLook=async()=>{
  const link=location.href.split('#')[0]+'#shop/look/'+mixLook.map(s=>s||'0').join('.');
  if(!navigator.clipboard)return copyText(link);
  await navigator.clipboard.writeText(link);$('#share-note').textContent='Link copied. Only the style is shared.';
};
actions.wearSet=()=>ask('Equip this look?','Replace your four style choices with this combination. You’ll keep all your purchases.','Equip',()=>commit('wearSet',{look:[...mixLook]},'Your look is equipped.'));
