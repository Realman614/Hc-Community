import {clubById,clubs} from './catalog.js';
import {$,state,h,icon,action,ico,link,go,manager,belongs,teacher,art,empty,heading,show,close,ask,get,post,sync,commit,inputs,forms,actions,submit,dayKey,date,clock,fullDate,key,download,profileButton} from './core.js';

const now=new Date();
let month=new Date(now.getFullYear(),now.getMonth(),1), day='', view='upcoming', group='';
export const futureEvents=()=>state.data.events.filter(e=>e.start+e.duration*60000>Date.now());
const managesAny=()=>clubs.some(c=>manager(c.id)&&belongs(c.id));
const options=selected=>clubs.filter(c=>manager(c.id)&&belongs(c.id)).map(c=>`<option value="${c.id}" ${selected===c.id?'selected':''}>${h(c.name)}</option>`).join('');
export function eventRow(event){
  const c=clubById(event.club);
  return `<button class="event-row" data-act="eventInfo" data-id="${h(event.id)}">
    <span class="date-box"><small>${date(event.start,{month:'short'})}</small><strong>${new Date(event.start).getDate()}</strong></span>
    <span class="grow"><strong>${h(event.title)}</strong><small>${h(c.name)} · ${clock(event.start)}</small>
    ${event.location?`<small>${icon('MapPin',13)} ${h(event.location)}</small>`:''}</span>
    ${event.going?icon('CalendarCheck',19,'accent'):icon('ChevronRight',17)}
  </button>`;
}
function monthGrid() {
  const start=new Date(month);
  start.setDate(1-(month.getDay()+6)%7);
  const records=new Set(state.data.events.filter(e=>!group||e.club===group).map(e=>dayKey(e.start)));
  let cells='';
  for(let i=0;i<42;i++){
    const key=dayKey(start),dim=start.getMonth()!==month.getMonth();
    cells+=`<button data-act="day" data-date="${key}" class="${day===key?'chosen ':''}${key===dayKey(Date.now())?'today ':''}${dim?'dim ':''}${records.has(key)?'has-events':''}" aria-label="${key}${records.has(key)?' · events':''}">${start.getDate()}</button>`;
    start.setDate(start.getDate()+1);
  }
  return `<div class="between"><h3>${date(month,{month:'long',year:'numeric'})}</h3><div class="row">${ico('month','Previous month','ChevronLeft',{step:-1})}${ico('month','Next month','ChevronRight',{step:1})}</div></div>
    <div class="month-grid">${'MTWTFSS'.split('').map(letter=>'<span>'+letter+'</span>').join('')}${cells}</div>
    <div class="between small">${action('today','Today','','text-link')}${day?action('clearDay','All dates','','text-link'):''}</div>`;
}
export function events(club){
  if(group!==(clubById(club)?.id||'')){group=clubById(club)?.id||'';day='';view='upcoming';}
  const rows=state.data.events.filter(e=>(!group||e.club===group)&&(day?dayKey(e.start)===day:(view==='past'?e.start+e.duration*60000<=Date.now():e.start+e.duration*60000>Date.now()))&&(view!=='going'||e.going));
  if(view==='past')rows.reverse();
  const add=managesAny()?action('newEvent','New event','Plus','btn primary',{club:group}):'';
  const chips=[['upcoming','Upcoming'],...(state.me?[['going','My plan']]:[]),['past','Past']];
  return `<div class="page ${state.me?'':'wrap-max public-page'}">
    ${heading('Events','Club meetups and activities, shown in your local time.',add)}
    <div class="event-layout">
    <section class="stack"><div class="between wrap event-filters">
      <div class="filters">${chips.map(([id,label])=>action('eventFilter',label,'',view===id&&!day?'active':'',{id})).join('')}</div>
      <select id="event-club" aria-label="Filter by club"><option value="">All clubs</option>${clubs.map(c=>`<option value="${c.id}" ${group===c.id?'selected':''}>${h(c.name)}</option>`).join('')}</select></div>
      ${day?`<div class="between"><h3>${date(day+'T12:00',{weekday:'long',month:'long',day:'numeric'})}</h3>${ico('clearDay','Clear date','X')}</div>`:''}
      ${rows.map(e=>`<article class="event-card panel">${art(e.club)}<div class="stack tight"><p class="eyebrow">${h(clubById(e.club).name)}</p>
        <h2>${h(e.title)}</h2><span class="small">${icon('Clock3',15)} ${fullDate(e.start)} – ${clock(e.start+e.duration*60000)}</span>
        <span class="small">${icon('MapPin',15)} ${h(e.location||'Details for club members')}</span>
        <div class="between">${action('eventInfo','View details','ArrowUpRight','btn mild small',{id:e.id})}${e.going?'<span class="badge">In my plan</span>':''}</div></div></article>`).join('')||
        `<section class="panel">${empty('CalendarDays',day?'No events on this day':view==='going'?'Nothing in your plan':view==='past'?'No recent events':'No upcoming events',day?'Choose another day or show all dates.':state.me?'New events will appear here when a club schedules one.':'Sign in to see events shared only with your clubs.',day?action('clearDay','Show all dates','','btn mild'):!state.me?action('login','Log in','','btn primary'):add||link('discover','Explore clubs','Compass','btn mild'))}</section>`}
    ${state.me&&!day&&view==='upcoming'&&state.data.updates?.some(p=>!group||p.club===group)?`<article class="panel stack"><h2>Club updates</h2>${state.data.updates.filter(p=>!group||p.club===group).map(p=>link('club/'+p.club+'/'+p.channel+'/'+p.id,art(p.club,'mini')+`<div class="grow"><strong>${h(clubById(p.club).name)} · #${h(p.channel)}</strong><p class="truncate">${h(p.text)}</p></div>`,'','choice')).join('')}</article>`:''}
    </section><aside class="panel month">${monthGrid()}</aside></div></div>`;
}
actions.month=({step})=>{month=new Date(month.getFullYear(),month.getMonth()+Number(step),1);return state.refresh();};
actions.day=({date})=>{day=date;month=new Date(day.slice(0,7)+'-01T12:00');view='upcoming';return state.refresh();};
actions.today=()=>actions.day({date:dayKey(Date.now())});
actions.clearDay=()=>{day='';view='upcoming';return state.refresh();};
actions.eventFilter=({id})=>{view=id;day='';return state.refresh();};
inputs['event-club']=el=>go(el.value?'events/'+el.value:'events');
actions.newEvent=({club})=>{
  const t=new Date(Date.now()+86400000);
  const next=day&&day>=dayKey(Date.now())?day:dayKey(t);
  show('Schedule an event',`<form data-form="event">
    <label>Club<select name="club" required>${options(club)}</select></label>
    <label>Event title<input required name="title" maxlength="80" placeholder="What’s happening?"></label>
    <div class="form-grid"><label>Date<input name="day" type="date" required min="${dayKey(Date.now())}" value="${next}"></label><label>Start time<input name="time" type="time" required value="16:00"></label></div>
    <label>Duration in minutes<input name="duration" type="number" min="5" max="720" value="60" required></label>
    <label>Location<input name="location" maxlength="90" required placeholder="Meeting room or venue"></label>
    <label>Details<textarea name="description" maxlength="700" placeholder="What should members bring?"></textarea></label>
    <p class="small">This publishes a dated message to a channel in the selected club. Members can save it to their calendars.</p>
    <input type="hidden" name="nonce" value="${key()}">${submit('Publish event')}</form>`);
};
forms.event=b=>{day='';view='upcoming';return commit('event',{...b,start:new Date(b.day+'T'+b.time).getTime()},'Event scheduled.','events/'+b.club);};
const eventFor=id=>state.data.events.find(e=>e.id===id);
actions.eventInfo=({id})=>{
  const e=eventFor(id);if(!e)return;
  const c=clubById(e.club);
  const joinable=e.start+e.duration*60000>Date.now();
  show(h(e.title),`<div class="stack">
    ${art(c.id,'overview-art')}<strong>${h(c.name)}</strong>
    <p>${icon('Clock',16)} ${fullDate(e.start)} · ${e.duration} min</p>
    ${e.accessible?`<p>${icon('MapPin',16)} ${h(e.location)}</p><p class="preserve">${h(e.description)}</p>
      ${link('club/'+e.club+'/'+e.channel+'/'+id,'Open event post','Hash','choice')}
      <div class="row wrap">${joinable?action('rsvp',e.going?'Remove from plan':'Save to my plan','CalendarCheck','btn primary',{id}):''}
      ${action('ics','Add to calendar','Download','btn mild',{id})}</div>
      <small>Your plan is saved on this device.</small>`:
      action('openClub','View club to join','Compass','btn primary',{id:c.id})}</div>`);
};
actions.rsvp=({id})=>commit('rsvp',{id,going:!eventFor(id).going},eventFor(id).going?'Removed from your plan.':'Saved on this device.');
actions.ics=({id})=>{
  const e=eventFor(id);
  const timestamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const escape=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/[,;]/g,'\\$&');
  const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HC Club//School Calendar//EN','BEGIN:VEVENT',
    'UID:event-'+id+'@hc-club.local','DTSTAMP:'+timestamp(Date.now()),'DTSTART:'+timestamp(e.start),
    'DTEND:'+timestamp(e.start+e.duration*60000),'SUMMARY:'+escape(e.title),'LOCATION:'+escape(e.location),
    'DESCRIPTION:'+escape(e.description),'END:VEVENT','END:VCALENDAR',''];
  const uri=URL.createObjectURL(new Blob([rows.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  download(uri,'HC-Club-event.ics');setTimeout(()=>URL.revokeObjectURL(uri),15000);
};
export function goals(club){
  const active=state.data.goals.filter(g=>g.club===club);
  const editable=state.data.inbox?.led===club;
  return `<section class="stack"><div class="between"><h2>Club goals</h2>${editable&&!active.length?action('newGoal','Set goal','Plus','btn primary',{club}):''}</div>
    ${active.map(g=>{
      const done=g.steps.filter(step=>step.done).length;
      return `<article class="panel stack"><div class="between"><h3>${h(g.title)}</h3><small>${done} / ${g.steps.length}</small></div>
        <div class="meter"><span style="width:${Math.round(100*done/g.steps.length)}%"></span></div>
        <small>Target date · ${date(g.due)}</small>
        ${g.steps.map((step,index)=>`<button data-act="step" data-id="${g.id}" data-index="${index}" class="step row" ${editable&&!step.done&&step.due-Date.now()<86400000?'':'disabled'}>
        ${icon(step.done?'CheckCircle':'Circle',20,step.done?'accent':'')}<span class="grow">${h(step.name)+(step.progress?' · '+h(step.progress):'')}</span><small class="${!step.done&&step.due<Date.now()?'reject':''}">${date(step.due)}</small></button>`).join('')}
        ${g.note?'<p class="notice preserve">'+h(g.note)+'</p>':''}
        </article>`;
    }).join('')||empty('Target','No goals yet',editable?'Set the first goal and give each milestone a deadline.':'Your club leader can add a goal for the team.')}</section>`;
}
const milestone=()=>`<div class="row step-input"><input aria-label="Milestone" name="step" required maxlength="100" placeholder="Milestone"><input aria-label="Milestone due" type="date" name="deadline" min="${dayKey(Date.now())}" required>${ico('removeStep','Remove step','X')}</div>`;
actions.newGoal=({club})=>show('Set a goal',`<form data-form="goal">
  <input type="hidden" name="club" value="${club}"><label>Club goal<input name="title" maxlength="100" required></label>
  <label>Final date<input name="due" min="${dayKey(Date.now())}" type="date" required></label>
  <h3>Milestones</h3><div class="stack tight" id="steps">${milestone()}</div>${action('addStep','Add milestone','Plus','btn mild')}${submit('Share goal')}</form>`,'wide');
actions.addStep=()=>{if($('#steps').children.length<12)$('#steps').insertAdjacentHTML('beforeend',milestone());};
actions.removeStep=(_,el)=>{if($('#steps').children.length>1)el.closest('.step-input').remove();};
forms.goal=(b,form)=>{
  const points=[...form.querySelectorAll('.step-input')].map(row=>({label:row.querySelector('[name=step]').value,date:row.querySelector('[name=deadline]').value}));
  points.push({label:b.title,date:b.due});
  return commit('goal',{club:b.club,goal:b.title,points},'Goal shared.');
};
actions.step=({id,index})=>{
  const g=state.data.goals.find(g=>g.id===id);
  ask('Progress update',g.steps[index].name,'Save update',b=>commit('progress',{club:g.club,index:Number(index),progress:b.progress},'Progress shared.'),'<label>How much have you done? What’s next?<textarea name="progress" required maxlength="300"></textarea></label>');
};
