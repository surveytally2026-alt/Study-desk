(()=>{
'use strict';
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const button=(s,fn)=>{const b=make('button',s);b.type='button';b.onclick=fn;return b};
const banner=make('div');banner.className='notice';banner.hidden=true;$('workspace').prepend(banner);
const gateNotice=make('p');gateNotice.className='notice';gateNotice.hidden=true;$('gate').prepend(gateNotice);
const dialog=make('dialog'),mode=make('select'),message=make('textarea'),start=make('input'),status=make('p');
for(const [value,label] of [['normal','通常運用'],['readonly','閲覧のみ'],['stop','利用停止']]){const o=make('option',label);o.value=value;mode.append(o)}
message.maxLength=500;start.type='datetime-local';
const save=button('保存',async()=>{if(role!=='admin')return;if(!confirm('メンテナンス設定を変更しますか？'))return;save.disabled=true;try{await rpc('sd_maintenance_set91',{p_mode:mode.value,p_message:message.value,p_start:mode.value==='normal'||!start.value?null:new Date(start.value).toISOString()});await poll();status.textContent='保存しました。解除は手動です。'}catch(e){status.textContent=e.message}finally{save.disabled=false}});
dialog.append(make('h2','メンテナンス設定'),make('p','自動解除はありません。通常運用に戻すには管理者が手動で変更してください。'),make('label','運用モード'),mode,make('label','表示メッセージ'),message,make('label','開始日時（空欄なら即時・端末時刻）'),start,save,status,button('閉じる',()=>dialog.close()));document.body.append(dialog);
const adminBtn=button('メンテナンス設定',async()=>{if(role!=='admin')return;try{const s=await rpc('sd_maintenance_status91');mode.value=s.configured_mode;message.value=s.message||'';const d=new Date(s.starts_at);start.value=+d>Date.now()?new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16):'';status.textContent='';dialog.showModal()}catch(e){alert(e.message)}});adminBtn.hidden=true;$('accountTools').append(adminBtn);
let polling=false;async function poll(){if(!client||!navigator.onLine||polling)return;polling=true;try{const s=await rpc('sd_maintenance_status91');adminBtn.hidden=role!=='admin';const active=s.mode!=='normal';const label=(s.mode==='readonly'?'メンテナンス中：閲覧のみ可能です。':'メンテナンス中：利用を停止しています。')+(s.message?' '+s.message:'');banner.hidden=!active;banner.textContent=label;gateNotice.hidden=!active;gateNotice.textContent=label;if(s.mode==='stop'&&role&&role!=='admin'){role=null;clearWorkspace();$('gateMsg').textContent=label}if(role==='admin'&&active)banner.textContent='管理者：'+label}catch(e){console.warn('maintenance status unavailable',e?.code)}finally{polling=false}}
setInterval(poll,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
const oldApply=applyRole;applyRole=function(){oldApply();adminBtn.hidden=role!=='admin';poll()};
const oldClear=clearWorkspace;clearWorkspace=function(){if(dialog.open)dialog.close();adminBtn.hidden=true;oldClear()};
// Bulk invitation and activity sorting use the existing admin-only RPC and timestamps.
const bulk=make('textarea');bulk.placeholder='メールアドレス（改行・カンマ区切り）';bulk.rows=4;const bulkStatus=make('p');
const bulkBtn=button('一括参加許可',async()=>{if(role!=='admin')return;const list=[...new Set(bulk.value.split(/[\s,;、]+/).map(x=>x.trim().toLowerCase()).filter(Boolean))];if(!list.length||list.length>100){bulkStatus.textContent='1〜100件を入力してください。';return}if(!confirm(list.length+'件を一括で許可しますか？'))return;bulkBtn.disabled=true;const failed=[];let count=0;try{for(const addr of list){if(role!=='admin')break;try{await rpc('sd_allow87',{p_email:addr,p_role:$('inviteRole').value});count++}catch(e){failed.push(addr)}}bulk.value=failed.join('\n');bulkStatus.textContent=count+'件成功、'+failed.length+'件失敗';await showMembers()}finally{bulkBtn.disabled=false}});
$('makeInvite').after(make('p','一括招待（上の権限を共通適用）'),bulk,bulkBtn,bulkStatus);
const sort=button('最終閲覧が古い順',()=>{if(role!=='admin')return;const host=$('memberList'),rows=[...host.querySelectorAll('[data-member90]')];if(!rows.length)return;const slot=document.createComment('sort');rows[0].before(slot);rows.sort((a,b)=>(Date.parse(a.querySelector('[data-access90]')?.dataset.access90)||0)-(Date.parse(b.querySelector('[data-access90]')?.dataset.access90)||0));for(const r of rows){slot.before(r)}slot.remove()});$('memberList').before(sort);
})();
