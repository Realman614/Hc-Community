import {clubs,clubById,oneDay} from './catalog.js';
import {$,state,icon,action,ico,link,h,art,orbs,tag,profileButton,avatar,owner,teacher,myClubs,unread,count,fullDate,relative,submit,heading,sync,forms,inputs,actions,show,ask,close,go,get,post,commit,empty,searchInput} from './core.js';
import {feedRows} from './chat.js';
import {futureEvents,eventRow} from './calendar.js';
import {peopleData,historyFor,profile,callSchool,readable,createClub} from './firebase.js';

const cname=id=>h(clubById(id)?.name||id);
const page=(title,subtitle,actions,body)=>`<div class="page">${heading(title,subtitle,actions)}${body}</div>`;
const clubEntry=c=>link('club/'+c.id,art(c.id,'mini')+`<span class="grow">${h(c.name)}</span>${count(unread(c.id))||icon('ChevronRight',17)}`,'','choice');
export async function home(){
  const me=state.me,d=state.data;
  const list=myClubs(),events=futureEvents().slice(0,3);
  const feed=await get('messages',{limit:12});
  const ready=me.balance!=null&&me.lastClaim+oneDay<=Date.now();
  const invites=d.inbox?.invitations.length||0;
  const selection=list.length?list:teacher()||owner()?clubs.slice(0,3):[];
  return `<div class="page dashboard">
    <section class="dusk"><p>${new Date().toLocaleDateString('en-US',{weekday:'long',day:'numeric',month:'long'})}</p>
      <h1>Hey, <em>${h(me.name.split(' ')[0])}.</em></h1><div class="row wrap">
      ${selection.length?link('club/'+selection[0].id,'Open '+cname(selection[0].id),'Hash','btn gold'):link('discover','Explore clubs','Compass','btn gold')}
      ${action('jump','Quick search','Search','btn glass')}</div></section>
    ${d.membershipsError||d.streamErrors.length?`<div class="notice">Some club updates couldn’t load. ${action('reload','Try again','RefreshCw','btn mild small')}</div>`:''}
    <div class="columns"><section class="stack">
      ${invites||d.requests.length?link('requests',`Membership · ${invites+d.requests.length} waiting for review ${icon('ChevronRight')}`,'Mail','choice panel'):''}
      <div class="between"><h2>Latest conversations</h2>${link('saved','Saved','Bookmark','btn quiet small')}</div>
      <section class="panel feed">${feedRows(feed)||empty('MessagesSquare','Your campus feed','Posts from your clubs will appear here.',link('discover','Explore clubs','Compass','btn primary'))}</section>
    </section><aside class="stack">
      <section class="panel stack tight"><div class="between"><h2>${list.length?'My clubs':'Clubs'}</h2>${link('discover','Explore','ArrowUpRight','btn quiet small')}</div>
      ${selection.map(clubEntry).join('')||`<p>Find a team, from Fencing to Enigma.</p>${link('discover','Browse '+clubs.length+' clubs','Compass','btn mild')}`}</section>
      <section class="panel stack tight"><div class="between"><h2>Coming up</h2>${link('events',icon('CalendarDays'),'','ico')}</div>
      ${events.map(eventRow).join('')||`<p class="small">Your club calendar is clear.</p>${link('events','View calendar','ArrowUpRight','btn mild small')}`}</section>
      <a href="#shop" class="panel reward between"><div>${orbs(me.balance)}<p class="small">${ready?'Your 10 daily Orbs are ready.':'Visit the Orb Shop'}</p></div>${icon('ShoppingBag',23)}</a>
      ${action('findFriend','Add a friend','UserPlus','btn mild')}
    </aside></div></div>`;
}
export async function inbox(){
  await get('messages',{limit:1});
  const rows=state.data.notices;
  const reviews=state.data.requests;
  return page('Inbox','Replies, mentions and club notices.',action('seen','Mark all read','CheckCheck','btn mild'),`<div class="panel stack">
    ${reviews.length?link('requests',reviews.length+' pending club requests','ClipboardList','choice'):''}
    ${rows.map(n=>`<a class="person-row" href="${h(n.route)}">${icon(n.seen?'Bell':'BellDot',21,n.seen?'':'accent')}<span class="grow">${h(n.body)}</span><small>${relative(n.created)}</small></a>`).join('')||empty('Bell','You’re caught up','New notices will appear here.')}</div>`);
}
actions.seen=()=>commit('seen',{},'Read on this device.');
const clubOptions=selected=>clubs.map(c=>`<option value="${c.id}" ${c.id===selected?'selected':''}>${h(c.name)}</option>`).join('');
export function requests(){
  const d=state.data,box=d.inbox;
  const joined=myClubs();
  const review=row=>`<div class="person-row wrap"><div class="grow"><strong>${h(row.name)}</strong><p>${cname(row.club)}</p></div>
    ${action('review','Review','ClipboardList','btn primary small',{club:row.club,target:row.uid})}</div>`;
  const application=r=>{
    const current=joined.some(c=>c.id===r.club);
    const status=current?'Approved':r.state==='approved'?'Past membership':r.state==='declined'?'Declined':'Pending';
    return `<article class="stack tight"><div class="between"><strong>${cname(r.club)}</strong><small>${status}</small></div>
      ${r.reason?`<p class="preserve">Reason: ${h(r.reason)}</p>`:''}
      ${current?`<p>${h([r.role,r.duties].filter(Boolean).join(' · '))}</p>`+link('club/'+r.club,'Open club','ArrowUpRight','btn mild small'):r.state!=='pending'?action('openClub','Apply again','ArrowRight','btn mild small',{id:r.club}):''}</article>`;
  };
  const reviews=box&&(box.led||owner())?`<section class="panel stack"><h2>Join requests</h2>${box.reviews.map(review).join('')||'<p>No requests awaiting review.</p>'}</section>`:'';
  const mine=box&&!teacher()&&!owner()?`<section class="panel stack"><h2>My applications</h2>${box.own.map(application).join('')||'<p>Choose a club in Explore clubs and select Request to join. Your decision will appear here.</p>'}</section>`:'';
  const invitations=box&&d.backend?`<section class="panel stack"><h2>Invitations</h2>${box.invitations.map(row=>`<div class="between"><span>${cname(row.club)} · ${h(row.kind)}</span>${action('accept','Accept','Check','btn primary small',{club:row.club,kind:row.kind})}</div>`).join('')||'<p>No new invitations.</p>'}
    ${box.admin?action('invite','Invite a leader','Crown','btn mild',{kind:'leader'})+action('invite','Assign school roster','Users','btn mild',{kind:'roster'}):''}
    ${box.led?action('invite','Invite my members','MailPlus','btn mild',{club:box.led})+link('club/'+box.led+'/goals','Goals and check-ins','Target','choice'):''}</section>`:'';
  const problem=d.admissionError&&!teacher()?`<section class="panel stack"><h2>Applications</h2><p>${h(d.admissionError)}</p>${action('reload','Retry','RefreshCw','btn mild')}</section>`:'';
  const access=teacher()||owner()?`<section class="panel stack"><h2>School clubs</h2><p>${teacher()?'You can read every club without applying.':'You can open all clubs and review requests for any club.'}</p></section>`:'';
  return page('Membership',teacher()?'Read-only access':owner()?'Review requests across the school.':'Track your requests and open your clubs.',link('discover','Explore clubs','Compass','btn mild'),`<div class="columns"><div class="stack">
    ${problem}${reviews}${mine}${access}${invitations}
    </div><aside class="panel stack"><h2>${teacher()||owner()?'All clubs':'My clubs'}</h2>${(teacher()||owner()?clubs:joined).map(clubEntry).join('')||'<p>No current memberships.</p>'}</aside></div>`);
}
actions.accept=({club,kind})=>ask('Accept invitation?','Join '+clubById(club).name+' as '+kind+'.','Join club',async()=>{
  await commit('accept',{club},'Welcome to your club!','requests');
  if(kind==='leader')show('You’re the club leader!',`<p>Welcome to ${cname(club)}. Invite your members and set your first goal. Add milestones so your teacher can follow your progress.</p>${action('invite','Invite members','UserPlus','btn primary full',{club})}`);
});
actions.invite=({club,kind='member'})=>{
  show(kind==='roster'?'Assign roster':kind==='leader'?'Invite a club leader':'Invite members',`<form data-form="invite">
    ${kind==='member'?`<strong>${cname(club)}</strong><input type="hidden" name="club" value="${h(club)}">`:`<label>Club<select name="club">${clubOptions(club)}</select></label>`}
    <input type="hidden" name="kind" value="${kind}"><label>${kind==='leader'?'Leader’s school email':'School emails separated by commas'}<textarea required name="emails"></textarea></label>
    <p class="small">${kind==='member'?'Only students on your school roster can be invited.':kind==='roster'?'Up to 200 students. No invitations will be sent.':'The recipient will be invited by email.'}</p>
    ${submit(kind==='roster'?'Assign roster':'Send invitations')}</form>`);
};
forms.invite=({kind,emails,club})=>commit(kind==='roster'?'roster':'invite',kind==='roster'?{emails,club}:{kind,emails,club},kind==='roster'?'Roster updated.':'Invitations submitted.');
actions.review=({club,target})=>{
  const r=state.data.requests.find(x=>x.uid===target&&x.club===club);
  if(!r)throw Error('This request has already been handled. Refresh Membership.');
  show('Review request',`<form data-form="review"><p>${h(r.name)} · ${cname(club)}</p>
    <label>Club role<input name="role" value="Member" maxlength="40"></label><label>Responsibilities (optional)<textarea name="duties" maxlength="180"></textarea></label>
    <div class="buttons">${action('decline','Decline','','btn quiet reject',{club,target})}${submit('Approve')}</div></form>`);
  forms.review=fields=>commit('review',{club,target,decision:'approve',...fields},'Membership approved.');
};
actions.decline=({club,target})=>ask('Decline request?',clubById(club).name,'Decline',
  b=>commit('review',{club,target,decision:'decline',reason:b.reason},'Request declined.'),
  '<label>Reason shown to the student<textarea name="reason" required maxlength="250"></textarea></label>',true);

let directory=[],target='',selected,history=[],ticket=0,term='';
export async function control(){
  if(!owner())return empty('Lock','Developer access required','',link('home','Return home','House','btn mild'));
  directory=await peopleData();
  const applications=state.data.admissionError||'Club applications connected · '+state.data.requests.length+' pending';
  return page('Control panel','School directory and club moderation.',action('createClub','Create club','Plus','btn primary')+link('requests','Membership','ClipboardList','btn mild'),`<div class="control-grid">
  <div class="panel stack"><div class="notice"><strong>Firestore</strong><p>${h(applications)}</p></div><form data-form="directory" class="tight finder">
    ${searchInput('directory','Name, username or email',term)}
    <div class="suggestions" id="suggestions" hidden></div>${submit('Search all matches','mild')}</form>
    <div id="directory-rows" class="stack tight"></div></div>
    <section id="person" class="panel stack">${empty('UserCog','Select a person','Review a member’s club posts and replies or manage their school role.')}</section></div>`);
}
const userBtn=p=>action('person',`<span class="grow"><strong>${h(p.name)}</strong><small>@${h(p.handle)} · ${h(p.email)}</small></span>${icon('ChevronRight',15)}`,'','choice',{id:p.id});
const matching=term=>directory.filter(p=>[p.email,p.handle,p.name,p.id].some(v=>v?.toLowerCase().includes(term.toLowerCase().trim())));
function allMatches(){
  const rows=matching(term);
  $('#suggestions').hidden=true;
  $('#directory-rows').innerHTML=`<small>${rows.length} matches</small>`+rows.map(userBtn).join('');
}
inputs.directory=el=>{
  if(!el)return;
  const init=!$('#directory-rows').childElementCount;
  term=el.value;
  if(init||!term.trim()){allMatches();if(init&&target)actions.person({id:target});return;}
  const box=$('#suggestions');box.hidden=false;
  box.innerHTML=matching(term).slice(0,6).map(userBtn).join('')||'<small>No matches</small>';
};
forms.directory=()=>{term=$('#directory').value;allMatches();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#suggestions'))$('#suggestions').hidden=true;});
document.addEventListener('click',e=>{if($('#suggestions')&&!e.target.closest('.finder'))$('#suggestions').hidden=true;});
actions.person=async({id})=>{
  if(!owner())return;
  const p=directory.find(row=>row.id===id);
  if(!p)return;
  target=id;const step=++ticket;
  $('#suggestions').hidden=true;
  const box=$('#person');
  box.innerHTML='<p>Opening member…</p>';
  const [card,list]=await Promise.all([profile(id,{displayName:p.name,username:p.handle},true),historyFor(id).catch(e=>({error:readable(e)}))]);
  if(step!==ticket||!box.isConnected)return;
  selected=card;history=list.error?[]:list;
  box.innerHTML=`<div class="row wrap">${avatar(card,'lg')}<div class="grow"><h2>${h(p.name)} ${tag(card)}</h2><p>@${h(p.handle)}</p></div>${card.id!==state.me.id?action('role','Role','UserCog','btn mild small'):''}</div>
    <div><p>${h(p.email)}</p><small>UID · ${h(p.id)}</small></div>
    ${card.leads.length?`<p>Leads ${cname(card.leads[0])}</p>`:''}
    ${state.data.backend?action('history','School activity','History','btn mild'):''}
    <h3>Club messages</h3>
    ${list.error?`<p>${h(list.error)}</p>`:`<div class="between history-tools">${searchInput('word','Search posts and replies')}<select id="order" aria-label="Order messages"><option value="new">Newest first</option><option value="old">Oldest first</option></select></div><div id="history" class="stack"></div>`}`;
  if(!list.error)inputs.word();
  if(innerWidth<=950)box.scrollIntoView({block:'start'});
};
inputs.order=inputs.word=()=>{
  const q=$('#word').value.trim().toLowerCase(),sign=$('#order').value==='new'?-1:1;
  const rows=history.filter(m=>m.text.toLowerCase().includes(q)).sort((a,b)=>sign*(a.created-b.created));
  $('#history').innerHTML=`<small>${rows.length} results</small>`+rows.map(m=>`<article><small>${fullDate(m.created)} · ${m.kind} ${m.removed?' · Removed':''}</small>
    <p class="preserve">${h(m.text)}</p>${m.club&&clubById(m.club)&&!m.removed?`<div class="buttons wrap">
      ${link('club/'+m.club+'/'+m.channel+'/'+m.id,cname(m.club)+' · #'+h(m.channel),'ArrowUpRight','btn quiet small')}
      ${action('moderateHistory',m.kind==='Reply'?'Delete reply':'Delete message','Trash2','btn quiet small reject',{id:m.id})}</div>`:''}</article>`).join('');
};
actions.moderateHistory=({id})=>{
  const row=history.find(m=>m.id===id),uid=target;
  if(!owner()||!row||row.removed||!clubById(row.club))return;
  const mine=uid===state.me.id;
  ask(row.kind==='Reply'?'Delete this reply?':'Delete this message?',
    row.kind==='Reply'?'This hides only this reply.':'This hides the message and its replies from the conversation.','Delete',
    async fields=>{
      await post('delete',{id,reason:mine?undefined:fields.reason});
      if(target===uid&&$('#history')){
        row.removed=true;
        for(const m of history)if(m.id.startsWith(id+'~'))m.removed=true;
        inputs.word();
      }
      close();
    },mine?'':'<label>Reason for the moderation log<textarea name="reason" required minlength="3" maxlength="250"></textarea></label>',true);
};
actions.role=()=>{
  const p=selected;
  const current=p.role==='teacher'?'teacher':p.leads.length?'leader':'student';
  show('School role',`<form data-form="role"><p>${h(p.name)} · @${h(p.handle)}</p>
   <label>Role<select id="role-choice" name="role">${[['student','Student'],['leader','Club leader'],['teacher','Teacher']].map(([k,title])=>`<option value="${k}" ${current===k?'selected':''}>${title}</option>`).join('')}</select></label>
   <label id="club-choice" ${current==='leader'?'':'hidden'}>Club<select name="club">${clubOptions(p.leads[0])}</select><small>Choose a club this member already belongs to.</small></label>
   ${submit('Review change')}</form>`);
  forms.role=b=>{
    if(b.role===current&&(b.role!=='leader'||p.leads[0]===b.club))throw Error('This member already has that role.');
    ask('Confirm role change',`Give ${p.name} the ${b.role} role${b.role==='leader'?' for '+clubById(b.club).name:''}? This changes their permissions in HC Club.`,'Change role',()=>commit('assign',{target:p.id,...b},'Role updated.'));
  };
};
inputs['role-choice']=el=>$('#club-choice').hidden=el.value!=='leader';
actions.history=async()=>{
  if(!owner()||!state.data.backend)return;
  const data=await callSchool({action:'history',scope:{type:'global'},target});
  show('School activity',data.entries.map(x=>`<section class="panel"><strong>${h(x.action)}</strong><p>${h(x.reason)}</p><small>${h(x.outcome)}</small></section>`).join('')||empty('History','No entries'));
};

actions.createClub=()=>{
  if(!owner())return;
  show('Create club',`<form data-form="createClub">
    <label>Club name<input name="name" required autofocus minlength="2" maxlength="30"></label>
    <div class="form-grid"><label>Icon<input name="icon" required maxlength="8" value="🌟"></label>
    <label>Category<select name="category">${['ACADEMIC','CREATIVE','SPORTS','TECHNOLOGY','OTHER'].map(k=>`<option value="${k}">${k[0]+k.slice(1).toLowerCase()}</option>`).join('')}</select></label></div>
    <label>Description<textarea name="description" required maxlength="180"></textarea></label>
    <p class="small">New clubs start with #general, #announcements and #resources. Creating a club adds it to the school directory.</p>
    ${submit('Review club')}</form>`);
};
forms.createClub=b=>{
  if(!owner())return;
  if(b.name.trim().length<2||!b.icon.trim()||!b.description.trim())throw Error('Fill in each field before continuing.');
  ask('Publish club?',b.name+' will appear in the school directory for signed-in members.','Create club',async()=>{
    const id=await createClub(b);
    await sync();go('club/'+id);
  });
};
