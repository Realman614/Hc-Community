// Calendar by school date. A festival can span a year boundary without a deployment.
const schoolDate = new Intl.DateTimeFormat('en-US', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'
});
// This school's 2027 celebration includes Lunar New Year's Day in Shanghai.
// Do not repeat February 6 as a fixed lunar holiday in later years.
const newYear = {key:'new-year',image:'./assets/sheep-year.webp',headline:'./assets/bell-year.webp'};
export function occasion(now = new Date(), preview = '') {
  const {year,month,day} = Object.fromEntries(schoolDate.formatToParts(now).map(p=>[p.type,p.value]));
  const date=year+'-'+month+'-'+day;
  const inSeason=date>='2026-12-31' && date<='2027-02-06';
  if (!inSeason && preview!==newYear.key && month+'-'+day!=='12-31' && month+'-'+day!=='01-01') return null;
  return {...newYear,year:Number(year)+(month==='12'?1:0),date,lunar:date==='2027-02-06'};
}
const preview = new URLSearchParams(location.search).get('celebrate');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const still = ()=>motion.matches || document.body.classList.contains('still');
let current, stage, stop, timer;
const original = new WeakMap();

function wordmark(event){
  const img = new Image();
  img.alt = 'HC Club';
  img.width = 900;
  img.height = 300;
  img.className = 'fest-logo';
  img.src = event.image;
  return img;
}

function updateBrand(brand, event){
  if (!event) {
    if(original.has(brand)) {
      brand.replaceChildren(...original.get(brand));
      original.delete(brand);
    }
    return;
  }
  if(original.has(brand))return;
  original.set(brand,Array.from(brand.childNodes));
  const img=wordmark(event);
  img.onerror=()=>updateBrand(brand,null);
  brand.replaceChildren(img);
}

function showTitle(banner,event,play){
  const title=banner.querySelector('h1');
  const signedIn=banner.classList.contains('dusk');
  const name=signedIn?title.querySelector('em')?.textContent.replace(/\.$/,''):'';
  const locale=document.documentElement.lang;
  const wish=event.lunar
    ? (locale==='zh-Hans'?'新春快乐':locale==='es'?'¡Feliz Año Nuevo lunar':'Happy Lunar New Year')
    : locale==='zh-Hans'?event.year+' 元旦快乐':locale==='es'?'¡Feliz '+event.year:'Happy '+event.year;
  const label=still()?'Change firework colors':locale==='zh-Hans'?'重放烟花':locale==='es'?'Ver fuegos artificiales':'Play fireworks';
  const heading=document.createElement('h1');
  heading.className='fest-heading';
  const button=document.createElement('button');
  button.type='button';
  button.className='fest-trigger';
  const image=new Image(1200,600);
  image.className='fest-title-art';
  image.alt='Life after the bell.';
  image.src=event.headline;
  image.fetchPriority='high';
  const text=document.createElement('span');
  text.className='fest-wish';
  text.textContent=wish+(name?', '+name:'')+'!';
  const replay=document.createElement('span');
  replay.className='fest-replay';
  replay.innerHTML='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="./assets/icons.svg#PartyPopper"/></svg>';
  text.append(replay);
  button.title=label;
  button.setAttribute('aria-label',image.alt+' · '+text.textContent+' · '+label);
  const lettering=document.createElement('span');
  lettering.className='fest-lettering';
  lettering.append(image);
  button.append(lettering,text);
  heading.append(button);
  const canvas=document.createElement('canvas');
  canvas.className='fest-sky';
  canvas.setAttribute('aria-hidden','true');
  banner.prepend(canvas);
  title.hidden=true;
  title.after(heading);
  banner.classList.add('celebrating');
  const date=banner.querySelector(':scope > p');
  if(date)date.textContent=new Date().toLocaleDateString('en-US',{timeZone:'Asia/Shanghai',weekday:'long',day:'numeric',month:'long'});
  const fireworks=skyShow(canvas,image,banner);
  button.onclick=()=>fireworks.draw(!still(),true);
  const resize=new ResizeObserver(()=>fireworks.draw(false));
  resize.observe(canvas);
  let disposed=false;
  image.onerror=()=>{if(!disposed)cleanup()};
  fireworks.draw(play && !still());
  function cleanup(){
    disposed=true;
    resize.disconnect();
    fireworks.cancel();
    canvas.remove();
    heading.remove();
    title.hidden=false;
    if(date)date.textContent=new Date().toLocaleDateString('en-US',{weekday:'long',day:'numeric',month:'long'});
    banner.classList.remove('celebrating');
  }
  return cleanup;
}

// Keep the normal page in place when the date changes, including unsent messages.
export function refreshFestival(keep=false){
  const next=occasion(new Date(),preview);
  const banner=document.querySelector('#content .hero, #content .dashboard .dusk');
  const change=current?.date!==next?.date || current?.year!==next?.year;
  if(next||current)document.querySelectorAll('.public-header .brand,.mobile-bar .brand,.rail-brand .brand').forEach(el=>updateBrand(el,next));
  if(change || stage!==banner){
    stop?.();
    stage=banner;
    stop=next&&banner?showTitle(banner,next,change||!keep):null;
  }
  current=next;
}
function checkDate(){
  clearTimeout(timer);
  refreshFestival(true);
  const hour=3600000;
  timer=setTimeout(checkDate,24*hour-(Date.now()+8*hour)%(24*hour)+80);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDate()});
window.addEventListener('pageshow',checkDate);
motion.addEventListener('change',()=>{if(current&&stage){stage=null;refreshFestival(true)}});
checkDate();

function skyShow(canvas,logo,banner){
  const ctx=canvas.getContext('2d');
  let w=0,h=0,frame=0,round=0,start=0,playing=false;
  const palettes=[['#ffaf4d','#ffde7b','#fff8d0'],['#ff6680','#ffa9cf','#fff1bf'],['#46bfff','#85ffff','#fafaff']];
  const signed=banner.classList.contains('dusk');
  const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
  const tau=Math.PI*2;
  function cancel(){cancelAnimationFrame(frame);playing=false}
  function sparkle(x,y,size,color){
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(x-size,y);
    ctx.quadraticCurveTo(x,y,x,y-size*1.4);
    ctx.quadraticCurveTo(x,y,x+size,y);
    ctx.quadraticCurveTo(x,y,x,y+size*1.4);
    ctx.quadraticCurveTo(x,y,x-size,y);
    ctx.fill();
  }
  function stroke(x,y,x2,y2,width,color){
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function glow(x,y,r,color){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color+'90');grad.addColorStop(1,color+'00');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function burst(x,y,r,p,t,seed){
    if(t<0||t>=1)return;
    const spread=1-(1-t)**3;
    const fade=clamp((1-t)*1.9);
    ctx.globalAlpha=fade;
    glow(x,y,r*(.48+.5*spread),p[0]);
    for(let i=0;i<58;i++){
      const a=tau*i/58+seed;
      const speed=.56+.44*(.5+.5*Math.cos(i*14.33+seed));
      const radius=r*speed;
      const dx=radius*Math.cos(a),dy=radius*Math.sin(a);
      const fall=r*.57*t*t;
      const px=x+dx*spread,py=y+dy*spread+fall;
      const tail=Math.max(0,spread-(.26*(1-t)+.035));
      ctx.globalAlpha=fade*(.72+.28*Math.sin(12*t+i*8));
      stroke(x+dx*tail,y+dy*tail+fall*.73,px,py,r*.011+.36,p[i%3]);
      if(i%7===0)sparkle(px,py,1+r*.032,p[2]);
      else {ctx.fillStyle=p[2];ctx.fillRect(px-1,py-1,1.8,1.8)}
    }
    ctx.globalAlpha=1;
  }
  function paint(ms){
    ctx.clearRect(0,0,w,h);
    const phone=w<611&&!signed;
    const points=signed&&w<580?[[.69,.22,.17],[.91,.12,.094],[.49,.105,.08],[.85,.32,.1]]:phone?[[.23,.17,.16],[.64,.095,.089],[.91,.26,.094],[.44,.22,.082]]
      :signed?[[.56,.33,.26],[.87,.54,.30],[.71,.19,.14],[.965,.18,.13]]
      :[[.57,.205,.172],[.895,.22,.15],[.432,.125,.088],[.686,.12,.09]];
    const box=logo.getBoundingClientRect(), field=canvas.getBoundingClientRect();
    const sx=box.left-field.left+box.width*.246,sy=box.top-field.top+box.height*.139;
    const time=ms/1000;
    const scale=phone?w:Math.min(h,w*.5);
    ctx.lineCap='round';
    ctx.globalCompositeOperation='lighter';
    for(let j=0;j<points.length;j++){
      const [u,v,d]=points[j],x=u*w,y=v*h,r=d*scale;
      const palette=palettes[(j+round)%3];
      const age=time-j*.55;
      if(playing && age>=0 && age<.79){
        const at=t=>[sx+(x-sx)*t,sy+(y-sy)*t-Math.sin(t*Math.PI)*Math.min(h*.135,sy*.8)];
        const q=age/.79;
        let [px,py]=at(q);
        glow(px,py,12,palette[0]);
        sparkle(px,py,6,'#fff4c7');
        for(let k=1;k<=24;k++){
          const [nx,ny]=at(Math.max(0,q-k*.012));
          ctx.globalAlpha=1-k/24;
          stroke(px,py,nx,ny,2.4-k*.08,palette[k%3]);
          if(k%5===0)sparkle(nx,ny+Math.sin(k)*5,1.75,palette[1]);
          px=nx;py=ny;
        }
        ctx.globalAlpha=1;
      }
      if(playing)burst(x,y,r,palette,(age-.79)/1.64,j+round);
      const alpha=playing?clamp((time-3.36)/1.06):1;
      if(alpha){
        ctx.save();ctx.globalCompositeOperation='source-over';
        // Leave a quiet, stationary constellation after the launch.
        const angle=round*.33+j;
        ctx.globalAlpha=.72*alpha;
        glow(x,y,r*.44,palette[0]);
        sparkle(x,y,r*.084,palette[2]);
        for(let i=0;i<24;i++){
          const a=angle+tau*i/24;
          const len=r*(i%2?.67:.98);
          const dx=len*Math.cos(a),dy=len*Math.sin(a);
          ctx.globalAlpha=.64*alpha;
          stroke(x+dx*.22,y+dy*.22,x+dx*.81,y+dy*.81,Math.max(.85,r*.016),palette[i%2]);
          if(i%4===0)sparkle(x+dx,y+dy,Math.max(1.6,r*.044),palette[2]);
          else {ctx.fillStyle=palette[1];ctx.fillRect(x+dx-1,y+dy-1,2,2)}
        }
        ctx.restore();
      }
    }
    if(playing){
      glow(sx,sy,20+5*Math.sin(12*time),'#ffab19');
      sparkle(sx,sy,9+5*Math.sin(12*time),'#fff4b9');
    }
    ctx.globalCompositeOperation='source-over';
  }
  function tick(now){
    if(!canvas.isConnected)return cancel();
    const elapsed=now-start;
    if(elapsed>=4480||still())playing=false;
    paint(elapsed);
    if(playing)frame=requestAnimationFrame(tick);
  }
  function draw(animate,replay=false){
    if(!ctx)return;
    const ratio=Math.min(devicePixelRatio||1,2);
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if(replay)round++;
    if(animate){
      cancel();playing=true;start=performance.now();tick(start);
    }else if(!playing)paint(4500);
  }
  return {draw,cancel};
}
