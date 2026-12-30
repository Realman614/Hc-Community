import {T,lang} from './language.js';
import {oneDay} from './catalog.js';
import {items,collections,itemFor,dummy,burst,badge} from './effects.js';
import {identityCard} from './account.js';
import {$,state,inputs,copyText,icon,action,ico,link,avatar,display,orbs,heading,h,show,empty,actions,forms,submit,commit,toast,close,ask} from './core.js';

const tabs=['Featured','Avatar decorations','Profile effects','Nameplates','Profile frames','Display names','My items'];
const glyphs=['Sparkles','CircleUserRound','WandSparkles','Ticket','Layers','AtSign','Shirt'];
const position=[-1,1,0,0,2,3,-1];
const equipped=i=>state.me?.look[i.slot]===i.id;
const owned=i=>state.me?.owned.includes(i.id);
const preview=(i,mine=state.me||dummy)=>({...mine,look:mine.look.map((id,index)=>i.slot===index?i.id:id)});
const price=i=>equipped(i)?`<span class="worn">${icon('Check',14)} Equipped</span>`:owned(i)?'<span class="accent">Owned</span>':orbs(i.price);
const displayTitle=(i,tab)=>tab===2?i.benefit.replace(' effect',''):i.title;
function sample(i,tab){
  const person=preview(i,dummy);
  if(i.slot===1)return avatar(person,'xl');
  if(tab===2)return `<span class="mini-profile plate-${i.id}">${avatar(person,'lg')}${burst(i.id)}</span>`;
  if(i.slot===0)return `<span class="shop-strip nameplate plate-${i.id}">${avatar(person,'sm')}${display(person)}</span>`;
  if(i.slot===2)return `<span class="mini-profile wallpaper skin-${i.id} frame-${i.id}">${badge(i.id)}${avatar(person,'lg')}</span>`;
  return `<span class="sample-type">${display({...person,name:state.me?.name||'HC Club'})}</span>`;
}
function tile(i,tab){
  return `<button class="shop-tile tone${i.idx}" data-act="inspect" data-id="${i.id}" data-tab="${tab}">
    <span class="merch">${sample(i,tab)}<span class="try">${icon('Eye',16)} Try on</span></span>
    <span class="item-caption"><span><strong>${displayTitle(i,tab)}</strong><small>${tab===2?i.name+' nameplate':i.benefit}</small></span>${price(i)}</span></button>`;
}
function shelves(tab){
  if(tab===0)return `<section class="stack">
    <div class="between"><h2>Avatar decorations</h2>${action('aisle','See all','ArrowRight','btn quiet small',{tab:1})}</div>
    <div class="goods">${items.filter(i=>i.slot===1).map(i=>tile(i,1)).join('')}</div>
    <h2>Matching collections</h2><div class="goods">${collections.map((title,idx)=>{
      const p={...dummy,look:items.filter(i=>i.idx===idx).map(i=>i.id)};
      return `<button class="shop-tile tone${idx}" data-act="collection" data-index="${idx}"><span class="merch plate-${p.look[0]}">${avatar(p,'xl')}${burst(p.look[0])}</span><span class="item-caption"><span><strong>${title}</strong><small>4 coordinated pieces</small></span>${icon('ArrowUpRight')}</span></button>`;
    }).join('')}</div></section>`;
  const offers=tab===6?items.filter(owned):items.filter(i=>i.slot===position[tab]);
  return `<section class="stack"><div class="between"><h2>${tabs[tab]}</h2>${tab===6&&state.me?action('profile','View profile','Eye','btn mild small',{id:state.me.id}):''}</div>
    <div class="goods">${offers.map(i=>tile(i,tab)).join('')||empty('Shirt',state.me?'Your collection is empty':'Log in to see your collection','',state.me?action('aisle','Explore items','Sparkles','btn primary',{tab:0}):action('login','Log in','','btn primary'))}</div></section>`;
}
export function shop(){
  state.studio??={tab:0};
  const tab=state.studio.tab,me=state.me;
  return `<div class="page shop-page ${me?'':'wrap-max public-page'}">
    ${heading('Orb Shop','',action('mix','Style studio','WandSparkles','btn mild')+(me?`<div class="wallet">${orbs(me.balance)}${action('claim','Claim 10 Orbs','Sparkles','btn gold small',{reward:1}).replace('<button','<button id="claim-button"')}</div>`:action('login','Log in to use Orbs','Coins','btn gold')))}
    <div class="filters shop-tabs">${tabs.map((title,i)=>action('aisle',title,glyphs[i],tab===i?'active':'',{tab:i})).join('')}</div>
    ${tab===0?`<section class="shop-banner"><div class="constellation"></div>
      <div class="shop-copy"><div class="eyebrow">${icon('Orbit',17)} Featured collection</div><h1>${lang==='zh-Hans'?'遇见':lang==='es'?'Descubre':'Meet'} <em>Moonlight.</em></h1>
      <p>Cat ears, a crescent moon and a trail of gold. Try the full look on your profile.</p>${action('collection','Try the collection '+icon('ArrowRight',17),'','btn gold',{index:5})}</div>
      <div class="hero-pet" aria-hidden="true">${avatar(preview(itemFor('iris'),dummy),'xl')}<i>✦</i><i>✧</i><i>✦</i></div></section>`:''}
    ${shelves(tab)}
    <p class="shop-foot">Claim 10 Orbs every 24 hours. Matching effects come with their base items. You keep everything you buy.</p>
  </div>`;
}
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
actions.aisle=async({tab})=>{
  state.studio.tab=Number(tab);
  const x=$('.shop-tabs').scrollLeft;
  await state.refresh();$('.shop-tabs').scrollLeft=x;
  $('.shop-tabs .active').scrollIntoView({block:'nearest',inline:'nearest'});
  window.scrollTo(0,0);
};
actions.claim=async()=>{
  await commit('claim',{},'10 Orbs added to your wallet.');
  $('#claim-button')?.closest('.wallet')?.classList.add('rewarded');
};
function runway(person){
  return `<div class="runway wallpaper skin-${person.look[2]}">
    ${identityCard(person)}
    <div class="person-row nameplate plate-${person.look[0]||'none'}">${avatar(person,'sm')}${display(person)}<span class="push">${icon('MessageCircle',17)}</span></div>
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
    <p>Includes ${item.name} and ${item.slot===0?item.benefit:item.slot===1?item.title+' avatar art':item.slot===2?item.title+' frame':'a matching chat style'}.</p>
    ${me?`<div class="between"><small>Your balance</small>${orbs(me.balance)}</div>`:''}
    ${button}${inStudio?action('mix','Back to studio','ArrowLeft','btn mild full',{resume:1}):action('collection','See the full look','Layers','btn mild full',{index:item.idx})}</div></div>`,'wide fitting-dialog');
};
actions.purchase=({sku,index})=>{
  const item=itemFor(sku);
  ask('Buy '+item.title+'?',`Spend ${item.price} Orbs from your HC Club wallet? You’ll have ${(state.me.balance-item.price).toLocaleString()} left.`,'Confirm purchase',async()=>{
    await commit('buy',{sku});
    if(state.path[0]==='shop')if(index==='mix')actions.mix({resume:1});else actions.inspect({id:sku});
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
        <div class="row"><select id="mix-${slot}"><option value="">None</option>${items.filter(i=>i.slot===slot).map(i=>`<option value="${i.id}" ${mixLook[slot]===i.id?'selected':''}>${h(i.title)} · ${owned(i)?'Owned':i.price+' Orbs'}</option>`).join('')}</select>${ico('piece','Inspect piece','ArrowUpRight',{slot})}</div></div>`).join('')}
      <div id="studio-cost"></div>
    </section></div>`,'wide fitting-dialog');
  refreshMix();
};
function refreshMix(){
  $('#preview-set').innerHTML=runway({...(state.me||dummy),look:mixLook});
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
