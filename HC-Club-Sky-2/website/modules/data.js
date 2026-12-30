import {fetchState,profile,lookup,accountAction,callSchool,walletAction,friendCode,assign,leave,connectFriend,workflow,readable} from './firebase.js';
import {attach,messages,participants,mutate} from './threads.js';

async function route(name,b){
  if(name==='state')return attach(await fetchState());
  if(name==='messages')return messages(b);
  if(name==='members')return participants(b.club);
  if(name==='profile')return profile(b.id,{},true);
  if(name==='lookup')return lookup(b.code);
  if(name==='friend')return connectFriend(b);
  if(name==='code')return friendCode();
  if(name==='assign')return assign(b);
  if(name==='leave')return leave(b.club);
  if(['claim','buy','wear','wearSet'].includes(name))return walletAction(name,b);
  if(['login','register','finish','profileUpdate','verify','resend','reset','logout','password'].includes(name))return accountAction(name==='profileUpdate'?'profile':name,b);
  if(['invite','roster','review','goal','progress','accept','apply'].includes(name))return workflow(name,b);
  if(name==='report'||name==='pin'){
    const [postId,replyId]=b.id.split('~');
    const payload={postId,...(replyId?{replyId}:{}),...(name==='pin'?{enabled:b.pin}:{})};
    return callSchool({action:name==='pin'?'pinPost':'submitReport',reason:b.reason.trim(),payload,requestId:crypto.randomUUID(),scope:{type:'channel',communityId:b.club,channelId:b.channel}});
  }
  return mutate(name,b);
}
export async function get(name,b={}){
  try{return await route(name,b);}catch(e){throw Error(readable(e));}
}
export const post=get;
