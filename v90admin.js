(()=>{
'use strict';
const link=$('inviteLink90'), copy=$('copyInvite90'), status=$('copyStatus90');
const url=location.origin+location.pathname; link.href=url;link.textContent=url;
copy.onclick=async()=>{if(role!=='admin')return;try{await navigator.clipboard.writeText(url);status.textContent='コピーしました。'}catch{status.textContent='コピーできませんでした。URLを長押ししてコピーしてください。'}};
let lastUser=null,lastTick=0,busy=false;
async function touch(force=false){if(!shared||!client||!role||!memberId||document.hidden||$('workspace').hidden||!navigator.onLine||busy)return;const u=memberId;if(!force&&u===lastUser&&Date.now()-lastTick<55000)return;busy=true;try{check(await client.rpc('sd_touch90'));if(memberId===u){lastUser=u;lastTick=Date.now()}}catch(e){console.warn('Access timestamp unavailable',e?.code)}finally{busy=false}}
const oldShow=showMembers;showMembers=async function(){const u=memberId;await oldShow();if(role!=='admin'||u!==memberId)return;const host=$('memberList');let rows;try{rows=check(await client.from('sd_access90').select('member_id,last_seen'))}catch{if(role==='admin'&&u===memberId)host.append(tEl('p','最終閲覧日時を取得できません。追加SQLを確認してください。','muted'));return}if(role!=='admin'||u!==memberId)return;const map=new Map(rows.map(r=>[r.member_id,r.last_seen]));for(const row of host.querySelectorAll('[data-member90]')){const time=map.get(row.dataset.member90),el=tEl('small','','muted');el.dataset.access90=time||'';el.style.flexBasis='100%';row.append(el)}paint()};
function paint(){if(role!=='admin')return;for(const el of $('memberList').querySelectorAll('[data-access90]')){const date=new Date(el.dataset.access90);if(!el.dataset.access90||!Number.isFinite(+date)){el.textContent='最終閲覧：記録なし';continue}const mins=Math.max(0,Math.floor((Date.now()-date)/60000));const ago=mins===0?'1分未満前':mins<60?mins+'分前':mins<1440?Math.floor(mins/60)+'時間前':Math.floor(mins/1440)+'日前';el.textContent='最終閲覧：'+date.toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'（'+ago+'）'}}
setInterval(()=>{touch();paint()},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)touch(true)});window.addEventListener('online',()=>touch(true));window.addEventListener('pageshow',()=>touch(true));
})();
