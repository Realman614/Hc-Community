import {findGood,goodsList} from './catalog.js';
const sets=[
 ['Star pilot','Blue hour','Starmap','Flight plan','Typewriter','Shooting stars'],
 ['Blaze','Highlands','Fire trail','Loom','Storybook','Ember rush'],
 ['Koi pond','Deep dive','Koi lantern','Courtside','Varsity','Bubbles'],
 ['Sakura','Match point','Cherry bloom','Ripples','Scoreline','Petal drift'],
 ['Sprout','Afterglow','Sprout','Stargazer','Quick sketch','Fireflies'],
 ['Moon kitten','Golden hour','Moon kitten','Night light','Classic','Gravity well']
];
export const collections=['Starship','Wildfire','Summer tide','Blossom','Woodland','Moonlight'];
export const items=goodsList.map((good,i)=>{
  const idx=i%6;
  return {...good,idx,
    title:[good.name,sets[idx][0],sets[idx][3],sets[idx][4]][good.slot],
    benefit:[sets[idx][5]+' effect',good.name+' name color',good.name+' wallpaper',good.name+' lettering'][good.slot],
    detail:['Animated nameplate and profile entrance','Avatar decoration and matching name color','Profile frame and matching page skin','Display name styling'][good.slot]};
});
export const itemFor=id=>items.find(i=>i.id===id);
export function charm(id){
  if(findGood(id)?.slot!==1)return '';
  return `<span class="charm aura-${id}" aria-hidden="true"><svg viewBox="0 0 120 120"><use href="./assets/charms.svg?v=orbit#${id}"/></svg><svg class="charm-motion" viewBox="0 0 120 120"><use href="./assets/charms.svg?v=orbit#${id}-live"/></svg><i></i><i></i></span>`;
}
export function burst(plate){
  const item=itemFor(plate);
  if(!item||item.slot!==0)return '';
  return `<span class="burst fx${item.idx}" aria-hidden="true">${Array.from({length:22},(_,i)=>`<i style="--x:${(i*43.32)%104}%;--z:${i%4+4}px;--delay:${i%7*.19}s;--speed:${1.2+(i%5)*.29}s"></i>`).join('')}</span>`;
}
export function badge(id){
  const item=itemFor(id);
  if(item?.slot!==2)return '';
  return `<i class="frame-decor plate-${items[item.idx].id}" aria-hidden="true"></i>`;
}
export const dummy={id:'dipper',name:'Sky',handle:'sky',leads:[],role:'student',balance:null,look:['','','',''],mascot:true};
export const mascot=`<svg viewBox="0 0 100 100" aria-hidden="true" class="mascot">
<circle cx="50" cy="50" r="50" fill="#33265f"/><g fill="#ffe4ac" stroke="#2a193a" stroke-width="3" stroke-linejoin="round">
<path d="M15 51Q11 39 17 21Q26 20 37 32Q51 27 62 32Q75 19 83 21Q89 36 85 50Q98 84 50 84Q4 84 15 51Z"/></g>
<path fill="#ff989c" d="M21 42L21 28 32 36ZM79 42L79 28 68 36Z"/><g fill="#35224f">
<ellipse cx="33" cy="54" rx="4" ry="6"/><ellipse cx="67" cy="54" rx="4" ry="6"/></g>
<path d="M43 61Q45 67 50 62Q55 67 57 61M48 59H52L50 62Z" fill="none" stroke="#35224f" stroke-linecap="round" stroke-width="2.6"/>
<g fill="#ffae89"><ellipse cx="26" cy="64" rx="6" ry="3"/><ellipse cx="74" cy="64" rx="6" ry="3"/></g>
<path d="M47 23L50 14 53 23 61 25 53 28 50 36 47 28 39 25Z" fill="#fff88a" stroke="#da822f" stroke-width="1.3"/></svg>`;
