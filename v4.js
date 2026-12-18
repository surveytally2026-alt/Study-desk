'use strict';
let myProfile=null, avatarDraft='', profileRequired=false, chatNote=null, chatGeneration=0, chatEdit=null, chatBusy=false;
const graphemes=s=>[...s].length;
function cleanSubject(s){let raw=String(s||'').trim();let course=raw.match(/^(.{1,45}?(?:看護学概論|看護学方法論|看護学援助論|看護学実習|看護学|疾病治療論|解剖生理学|生化学|薬理学|病理学|微生物学|心理学|栄養学|社会学|公衆衛生学|フィジカルアセスメント))(?=$|[\s（(①-㊿0-9０-９])/u);if(course)return course[1].trim();return raw.replace(/\s*[（(]?(?:第\s*)?[0-9０-９]+\s*(?:回|限|コマ)[）)]?.*$/u,'').replace(/[①-㊿].*$/u,'').replace(/\s+[（(][^）)]*[）)]\s*$/u,'').replace(/\s+(?:担当|講師|教員)[:：]?.*$/u,'').trim()}
function inferSubject(t,items){let raw=t.str.trim(),base=cleanSubject(raw);if(/(?:看護学|概論|方法論|援助論|治療論|生理学|生化学|薬理学|病理学|実習|心理学|栄養学|社会学|衛生学)$/.test(base))return base;let x=t.transform[4],y=t.transform[5],h=Math.max(1,Math.hypot(t.transform[2],t.transform[3]));let nearby=items.filter(a=>a.str?.trim()&&a.transform&&Math.abs(a.transform[5]-y)<h*.5).sort((a,b)=>a.transform[4]-b.transform[4]);let i=nearby.indexOf(t);if(i<0)return base;let group=[t];for(let j=i-1;j>=0&&group.length<4;j--){let a=nearby[j],b=group[0];if(b.transform[4]-(a.transform[4]+a.width)>h*.6)break;group.unshift(a)}for(let j=i+1;j<nearby.length&&group.length<5;j++){let a=nearby[j],b=group[group.length-1];if(a.transform[4]-(b.transform[4]+b.width)>h*.6)break;group.push(a)}let joined=cleanSubject(group.map(a=>a.str.trim()).join(''));return /(?:看護学|概論|方法論|援助論|治療論|生理学|生化学|薬理学|病理学|実習|心理学|栄養学|社会学|衛生学)$/.test(joined)?joined:base}
function subjectOf(n){return n.subject||cleanSubject(n.anchor||n.title)||'科目未設定'}
function avatarElement(p){let a=document.createElement('span');a.className='avatar';if(p?.avatar&&/^data:image\/(jpeg|png|webp);base64,/.test(p.avatar)){let img=document.createElement('img');img.src=p.avatar;img.alt='';a.append(img)}else a.textContent=(p?.nickname||'？').slice(0,2);return a}
async function loadProfile(){myProfile=check(await client.from('sd_profiles').select('id,nickname,avatar').eq('id',memberId).maybeSingle());$('profileButton').textContent='設定';if(!myProfile)showProfile(true)}
function showProfile(required=false){profileRequired=required;avatarDraft=myProfile?.avatar||'';$('nickname').value=myProfile?.nickname||'';$('avatarFile').value='';$('profileCancel').hidden=required;$('profileHint').textContent=required?'最初にプロフィールを設定してください。':'名前とアイコンを変更できます。';previewAvatar();if(!$('profileDialog').open)$('profileDialog').showModal()}
function previewAvatar(){$('avatarPreview').replaceChildren(avatarElement({avatar:avatarDraft,nickname:$('nickname').value}));$('nicknameCount').textContent=graphemes($('nickname').value)+'/20'}
$('nickname').oninput=previewAvatar;$('profileButton').onclick=()=>showProfile();$('profileCancel').onclick=()=>$('profileDialog').close();$('profileDialog').oncancel=e=>{if(profileRequired)e.preventDefault()};$('avatarClear').onclick=()=>{avatarDraft='';previewAvatar()};
// Decode pixels locally, re-encode, then remove every JPEG APP/COM segment.
// Never send the original photo or fall back to it on failure.
function stripAvatarMetadata(data){
 const prefix='data:image/jpeg;base64,';
 if(!data.startsWith(prefix))throw Error('画像の変換に失敗しました');
 const bytes=Uint8Array.from(atob(data.slice(prefix.length)),c=>c.charCodeAt(0));
 if(bytes[0]!==255||bytes[1]!==216)throw Error('JPEG形式が不正です');
 const out=[255,216];let i=2,scan=false,seenScan=false;
 while(i<bytes.length){
  if(scan&&bytes[i]!==255){out.push(bytes[i++]);continue}
  if(bytes[i]!==255)throw Error('JPEG構造が不正です');
  let start=i;while(i<bytes.length&&bytes[i]===255)i++;
  if(i>=bytes.length)break;let marker=bytes[i++];
  if(scan&&(marker===0||(marker>=208&&marker<=215))){for(let j=start;j<i;j++)out.push(bytes[j]);continue}
  scan=false;
  if(marker===217){if(!seenScan)throw Error('JPEG画像データがありません');out.push(255,217);let binary='';for(let j=0;j<out.length;j+=8192)binary+=String.fromCharCode(...out.slice(j,j+8192));return prefix+btoa(binary)}
  if(marker===0||marker===216||marker===1||(marker>=208&&marker<=215)||i+2>bytes.length)throw Error('JPEGマーカーが不正です');
  let length=bytes[i]*256+bytes[i+1],end=i+length;
  if(length<2||end>bytes.length)throw Error('JPEGサイズが不正です');
  if(!(marker>=224&&marker<=239)&&marker!==254){out.push(255,marker);for(let j=i;j<end;j++)out.push(bytes[j])}
  i=end;if(marker===218){scan=true;seenScan=true}
 }
 throw Error('JPEGの終端が不正です');
}
async function privateAvatar(source){
 let im=new Image();im.src=source;await im.decode();
 let c=document.createElement('canvas');c.width=c.height=256;
 let side=Math.min(im.naturalWidth,im.naturalHeight),ctx=c.getContext('2d');
 if(!side||!ctx)throw Error('画像を読み込めません');
 ctx.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,256,256);
 let clean=stripAvatarMetadata(c.toDataURL('image/jpeg',.88));
 if(clean.length>300000)throw Error('アイコンの容量が大きすぎます');return clean;
}
let avatarPending=false;
$('avatarFile').onchange=async e=>{let f=e.target.files[0];if(!f||avatarPending)return;avatarPending=true;let u;try{u=URL.createObjectURL(f);avatarDraft=await privateAvatar(u);previewAvatar()}catch(e){$('avatarFile').value='';error(e)}finally{if(u)URL.revokeObjectURL(u);avatarPending=false}};
$('profileForm').onsubmit=async e=>{e.preventDefault();if(avatarPending)return alert('画像処理中です');let name=$('nickname').value.trim();if(!name||graphemes(name)>20)return alert('ニックネームは1〜20文字にしてください');try{if(avatarDraft)avatarDraft=await privateAvatar(avatarDraft);let p={id:memberId,nickname:name,avatar:avatarDraft};if(myProfile)check(await client.from('sd_profiles').update({nickname:name,avatar:avatarDraft}).eq('id',memberId).select('id').single());else check(await client.from('sd_profiles').insert(p).select('id').single());myProfile=p;profileRequired=false;$('profileButton').textContent='設定';$('profileDialog').close()}catch(e){error(e)}};
async function renamePdf(){if(!canEdit())return;let d=docs.find(d=>d.id===current);if(!d)return;let name=prompt('PDFの表示名',d.name);if(!name?.trim())return;if([...name.trim()].length>250)return alert('PDF名は250文字以内にしてください');try{await rpc('sd_rename_pdf',{p_id:d.id,p_name:name.trim()});await refresh()}catch(e){error(e)}}$('renamePdf').onclick=renamePdf;
function chatButton(n){let b=document.createElement('button');b.type='button';b.textContent='課題チャット';b.onclick=e=>{e.stopPropagation();openChat(n)};return b}
function openChat(n){if(!role||!myProfile){if(role)showProfile(true);return}chatNote=n.id;chatGeneration++;chatEdit=null;$('chatHeading').textContent=subjectOf(n)+' のチャット';$('chatInput').value='';$('chatSend').textContent='送信';$('chatCancelEdit').hidden=true;$('chatMessages').replaceChildren();$('chatDialog').showModal();loadChat(true)}
async function loadChat(bottom=false){if(!chatNote||!$('chatDialog').open||chatBusy)return;let gen=chatGeneration,id=chatNote;chatBusy=true;try{let rows=check(await client.from('sd_chat').select('id,author_id,body,created_at,edited_at,sd_profiles(nickname,avatar)').eq('note_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(200)).reverse();if(gen!==chatGeneration||!role)return;let h=$('chatMessages'),atBottom=h.scrollHeight-h.scrollTop-h.clientHeight<45,old=h.scrollTop;h.replaceChildren();for(let m of rows){let p=m.sd_profiles||{},line=document.createElement('div');line.className='chatLine'+(m.author_id===memberId?' mine':'');let content=document.createElement('div');content.className='bubble';let name=document.createElement('strong');name.textContent=p.nickname||'参加者';let text=document.createElement('div');text.className='chatText';renderChatBody(text,m.body);let stamp=document.createElement('small');stamp.textContent=new Date(m.created_at).toLocaleString('ja-JP')+(m.edited_at?' · 編集済み':'');content.append(name,text,stamp);if(m.author_id===memberId||role==='admin'){let edit=document.createElement('button');edit.textContent='編集';edit.onclick=()=>{chatEdit=m.id;$('chatInput').value=m.body;$('chatSend').textContent='更新';$('chatCancelEdit').hidden=false;$('chatInput').focus()};let del=document.createElement('button');del.textContent='削除';del.onclick=async()=>{if(!confirm('このコメントを削除しますか？'))return;try{check(await client.from('sd_chat').delete().eq('id',m.id).select('id').single());await loadChat()}catch(e){error(e)}};if(m.author_id===memberId&&!/^\[SD-STICKER:[a-z]+\]$/.test(m.body))content.append(edit);content.append(del)}line.append(avatarElement(p),content);h.append(line)}if(!rows.length)h.textContent='まだコメントはありません。';h.scrollTop=bottom||atBottom?h.scrollHeight:old}catch(e){if(gen===chatGeneration)$('chatStatus').textContent=e.message}finally{chatBusy=false}}
function cancelChatEdit(){chatEdit=null;$('chatInput').value='';$('chatSend').textContent='送信';$('chatCancelEdit').hidden=true}$('chatCancelEdit').onclick=cancelChatEdit;$('chatClose').onclick=()=>$('chatDialog').close();$('chatDialog').onclose=()=>{chatGeneration++;chatNote=null;cancelChatEdit();$('chatMessages').replaceChildren();$('chatStatus').textContent=''};
$('chatForm').onsubmit=async e=>{e.preventDefault();let body=$('chatInput').value.trim();if(!body||!chatNote||!myProfile)return;$('chatSend').disabled=true;try{if(chatEdit)check(await client.from('sd_chat').update({body}).eq('id',chatEdit).select('id').single());else check(await client.from('sd_chat').insert({note_id:chatNote,body}).select('id').single());cancelChatEdit();$('chatStatus').textContent='';await loadChat(true)}catch(e){$('chatStatus').textContent=e.message}finally{$('chatSend').disabled=false}};
setInterval(()=>{if(role&&chatNote)loadChat()},5000);
// Resize actual page boxes, not CSS transforms: full scrollable extents, including left/right edges.
let gesture=null,suppressClickUntil=0,zoomTimer;function sharpen(){clearTimeout(zoomTimer);zoomTimer=setTimeout(()=>{if(role&&current&&!gesture)render()},350)}const pageHost=$('pages');
function zoomTo(next,cx,cy){let old=scale;next=Math.max(.6,Math.min(4,next));if(!Number.isFinite(next)||next===old)return;let r=pageHost.getBoundingClientRect();let pages=[...pageHost.querySelectorAll('.page')],anchor=pages.find(p=>{let q=p.getBoundingClientRect();return cy>=q.top&&cy<=q.bottom})||pages[0];let ax=0,ay=0;if(anchor){let q=anchor.getBoundingClientRect();ax=(cx-q.left)/q.width;ay=(cy-q.top)/q.height}scale=next;$('zoom').textContent=Math.round(scale*100)+'%';for(let p of pages){p.style.width=(Number(p.dataset.baseWidth)||p.offsetWidth/old)*scale+'px'}if(anchor){let q=anchor.getBoundingClientRect();pageHost.scrollLeft+=q.left+ax*q.width-cx;window.scrollBy(0,q.top+ay*q.height-cy)}}
function midpoint(t){return [(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2]}function distance(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
pageHost.addEventListener('touchstart',e=>{if(e.touches.length===2){e.preventDefault();gesture={distance:distance(e.touches),scale};suppressClickUntil=Date.now()+700}},{passive:false});pageHost.addEventListener('touchmove',e=>{if(gesture&&e.touches.length===2){e.preventDefault();let [x,y]=midpoint(e.touches);zoomTo(gesture.scale*distance(e.touches)/gesture.distance,x,y);suppressClickUntil=Date.now()+700}},{passive:false});for(let type of ['touchend','touchcancel'])pageHost.addEventListener(type,e=>{if(gesture&&e.touches.length<2){gesture=null;suppressClickUntil=Date.now()+500;sharpen()}});pageHost.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.stopImmediatePropagation();e.preventDefault()}},true);for(let [id,delta] of [['plus',.2],['minus',-.2]])$(id).onclick=()=>{let r=pageHost.getBoundingClientRect();zoomTo(scale+delta,r.left+r.width/2,Math.max(r.top,0)+Math.min(r.height,window.innerHeight)/2);sharpen()};
