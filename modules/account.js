import {languages,lang} from './language.js';
import {burst,badge} from './effects.js?v=daylight2';
import {$,state,h,action,icon,ico,link,avatar,tag,display,banner,orbs,show,close,ask,post,get,commit,forms,actions,inputs,preferences,applyPrefs,copyText,submit,go,date,toast} from './core.js';
import {clubById} from './catalog.js';

import {phase,auth,accountError} from './firebase.js';
const passwordInput=(name,label,autocomplete)=>`<label>${label}<input type="password" name="${name}" required ${autocomplete==='new-password'?'minlength="8" placeholder="At least 8 characters"':''} autocomplete="${autocomplete}"></label>`;
const fields=(p={})=>`<label>Name<input name="name" required autocomplete="name" value="${h(p.name)}" ${p.name?'readonly':''} minlength="2" maxlength="50"></label>
  <label>Username<input name="handle" value="${h(p.handle)}" autocomplete="username" required maxlength="32"></label>`;
const email=`<label>School email<input type="email" required name="email" autocomplete="username" autofocus></label>`;
const exit=()=>action('logout','Use another account','LogOut','btn quiet full');
export function showPhase(){
  if(phase==='guest'||phase==='member')return false;
  if(phase==='error')show('We couldn’t open your profile',`<p>${h(accountError)}</p>${action('reload','Try again','RefreshCw','btn primary full')}${exit()}`);
  if(phase==='verify')show('Check your email',`<p>Open the verification link sent to ${h(auth.currentUser.email)}, then return here.</p>${sessionStorage.getItem('verify-warning')?'<p>We couldn’t send the first email. Please resend it.</p>':''}
    ${action('verified','I verified my email','Check','btn primary full')}${action('resend','Resend email','Mail','btn mild full')}${exit()}`);
  if(phase==='finish')show('Finish your profile',`<form data-form="finish"><p>${h(auth.currentUser.email)}</p>${fields()}
    <div class="form-grid"><label>Grade<select name="grade" required>${[6,7,8,9,10,11,12].map(g=>'<option>'+g+'</option>').join('')}</select></label>
    <label>Class<input name="className" required maxlength="30" placeholder="Class"></label></div>${submit('Create profile')}</form>${exit()}`);
  return true;
}
function enter(signup) {
  if(showPhase())return;
  show(signup?'Join HC Club':'Welcome back',`<div class="login-art"></div>
    <form data-form="${signup?'register':'login'}">
      ${email}${passwordInput('password','Password',signup?'new-password':'current-password')}
      ${signup?`<label class="row"><input type="checkbox" name="rules" required>I agree to follow the ${action('authRules','student rules','','text-link')}</label>`:
        action('forgot','Forgot your password?','','text-link start')}
      ${submit(signup?'Create account':'Log in')}
    </form>
    <div class="auth-alt">${signup?'Already a member?':'New to HC Club?'} ${action(signup?'login':'signup',signup?'Log in':'Sign up','','text-link')}</div>`,'login-modal');
}
actions.authRules=()=>{
  const existing=$('#consent-rules');
  if(existing){existing.hidden=!existing.hidden;return;}
  $('[name=rules]').closest('label').insertAdjacentHTML('afterend','<p class="notice" id="consent-rules">Respect others. Protect personal details, ask before sharing photos and give credit. Stay on topic. Report harassment to a teacher. The developer can review club discussions.</p>');
};
actions.login=()=>enter(false);
actions.signup=()=>enter(true);
actions.forgot=()=>show('Reset password',`<form data-form="reset">${email}${submit('Send reset link')}</form>${action('login','Back to log in','ArrowLeft','btn quiet full')}`);
forms.reset=async b=>{await post('reset',b);show('Check your inbox',`<p>If this email has an account, use the link in the email to reset your password.</p>${action('login','Back to log in','','btn primary full')}`);};
actions.resend=async()=>{await post('resend');sessionStorage.removeItem('verify-warning');show('Check your email',`<p>A new link is on its way.</p>${action('verified','I verified my email','Check','btn primary full')}${exit()}`);};
actions.verified=async()=>{await post('verify');location.reload();};
async function authenticate(mode,data){
  await post(mode,data);
  if(state.joinAfter)sessionStorage.setItem('open-club',state.joinAfter);
  history.replaceState(null,'','#'+(state.afterAuth||'home'));
  location.reload();
}
forms.login=data=>authenticate('login',data);
forms.register=data=>authenticate('register',data);
forms.finish=async b=>{await post('finish',b);location.reload();};
export function identityCard(p){
  return `<div class="identity frame-${p.look?.[2]||'none'}">${badge(p.look?.[2])}${burst(p.look?.[0])}
    ${banner(p)}<div class="id-info">${avatar(p,'xl')}
      <div class="between"><div class="row wrap"><h2>${display(p)}</h2>${tag(p)}</div>${p.mascot?'':orbs(p.balance)}</div>
      <p>@${h(p.handle)}</p>${p.bio?`<p class="bio">${h(p.bio)}</p>`:''}
    </div></div>`;
}
let profileTicket=0;
actions.profile=async ({id})=>{
  const ticket=++profileTicket;
  const p=id===state.me.id?state.me:await get('profile',{id});
  if(ticket!==profileTicket)return;
  const connected=state.data.friends.some(f=>f.id===p.id&&f.accepted);
  show('Member profile',`${identityCard(p)}
    ${p.joined?`<p class="small profile-time">Joined ${date(p.joined,{month:'long',year:'numeric'})}</p>`:''}
    ${p.leads.map(id=>link('club/'+id,h(clubById(id)?.name||id)+' · Leader','Crown','choice')).join('')}
    ${state.me.id===p.id?action('settings','Edit profile','Settings','btn mild full'):connected?link('friends/'+p.id,'Send message','MessageCircle','btn primary full'):link('friends','Add by friend code','UserRoundPlus','btn mild full')}`);
};
let newPhoto,newEmoji,avatarRevision=0;
actions.settings=({tab='profile'}={})=>{
  const p=state.me, prefs=preferences();document.body.classList.remove('menu-open');
  newPhoto=undefined;newEmoji=p.emoji||'';avatarRevision++;
  const tabs=['profile','appearance','security'].map(k=>action('settings',k[0].toUpperCase()+k.slice(1),'',k===tab?'active':'',{tab:k})).join('');
  let view;
  if(tab==='profile')view=`<form data-form="profile">
    <div class="row"><span id="edit-avatar">${avatar(p,'lg')}</span>${action('pickPhoto','Upload photo','Camera','btn mild small')}${ico('removePhoto','Reset photo','Trash2')}<input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></div>
    <div class="icon-presets" aria-label="Profile icons">${['🦊','🐼','🦉','🌙','🎨','🚀','🎵','⚡'].map(e=>action('selectIcon',e,'','ico'+(p.emoji===e?' active':''),{emoji:e})).join('')}</div>
    ${fields(p)}
    <div class="between"><span class="small">Friend code</span>${action('copyCode',p.code||'Create code','Copy','btn mild small')}</div>
    ${submit('Save profile')}</form>`;
  if(tab==='appearance')view=`<form data-form="appearance">
    <label>Interface language<select name="lang">${languages.map(([value,label])=>`<option value="${value}" ${value===lang?'selected':''}>${label}</option>`).join('')}</select></label>
    <label>Theme<select name="theme">${[['night','Midnight'],['day','Daylight'],['auto','Use device theme']].map(([id,title])=>`<option value="${id}" ${prefs.theme===id?'selected':''}>${title}</option>`).join('')}</select></label>
    <label class="row"><input type="checkbox" name="compact" ${prefs.compact?'checked':''}>Compact message spacing</label>
    <label class="row"><input type="checkbox" name="badges" ${prefs.badges!==false?'checked':''}>Show notification counts</label>
    <label class="row"><input type="checkbox" name="still"  ${prefs.still?'checked':''}>Reduce motion</label>
    ${link('shop','Personalize your profile and wallpaper','Palette','choice')}
    ${submit('Save appearance')}</form>`;
  if(tab==='security')view=`<form data-form="password"><div class="small">Sign-in email<br><strong>${h(p.email)}</strong></div>
    ${passwordInput('current','Current password','current-password')}${passwordInput('password','New password','new-password')}${passwordInput('confirm','Repeat new password','new-password')}${submit('Change password')}</form>`;
  show('Settings',`<div class="filters">${tabs}</div>${view}<div class="right-links">${action('guide','Student rules','ShieldCheck','btn quiet')}${action('logout','Log out','LogOut','btn quiet reject')}</div>`);
};
actions.copyCode=async(_,button)=>{if(!state.me.code){state.me.code=await post('code');button.textContent=state.me.code;return;}await copyText(state.me.code,'Code copied');button.textContent='Copied · '+state.me.code;};
actions.pickPhoto=()=>$('#photo-file').click();
actions.selectIcon=({emoji})=>{
  avatarRevision++;newPhoto='';newEmoji=emoji;
  $('#edit-avatar').innerHTML=avatar({...state.me,photo:'',emoji},'lg');
  document.querySelectorAll('.icon-presets button').forEach(btn=>btn.classList.toggle('active',btn.dataset.emoji===emoji));
};
actions.removePhoto=()=>actions.selectIcon({emoji:''});
inputs['photo-file']=async input=>{
  const file=input.files[0];
  if(!file)return;
  if(file.size>8388608||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP up to 8 MB.');
  const revision=++avatarRevision;
  const img=await createImageBitmap(file);
  const side=Math.min(img.width,img.height);
  const c=document.createElement('canvas');c.width=c.height=160;
  c.getContext('2d').drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,160,160);
  img.close();
  if(!input.isConnected||revision!==avatarRevision)return;
  newEmoji='';document.querySelectorAll('.icon-presets button').forEach(btn=>btn.classList.remove('active'));
  newPhoto=c.toDataURL('image/jpeg',.84);
  $('#edit-avatar').innerHTML=avatar({...state.me,photo:newPhoto},'lg');
};
forms.profile=b=>commit('profileUpdate',{...b,photo:newPhoto,emoji:newEmoji,publish:true},'Profile saved.');
forms.appearance=async b=>{
  localStorage.setItem('hcSky.interface',JSON.stringify(b));applyPrefs();close();if(lang!==b.lang){location.reload();return;}toast('Appearance saved on this device.');
};
forms.password=async b=>{
  if(b.confirm!==b.password)throw Error('Passwords do not match.');
  await post('password',b);close();toast('Password changed.');
};
actions.logout=async()=>{
  history.replaceState(null,'',location.pathname);await post('logout',{});location.reload();
};
