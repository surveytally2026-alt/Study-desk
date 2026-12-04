/* Aggregate-only task progress. No member identities are returned. */
(()=>{
 const dialog=$('editor'), panel=document.createElement('section');
 panel.id='groupProgress65';panel.hidden=true;
 $('personalSave').after(panel);
 const statuses=['未着手','作業中','完了','提出済み'], colors=['#9aa5ae','#e5a23c','#37936b','#3478b8'];
 let generation=0, timer=null, active=null, pending=false;
 function stop(){generation++;clearInterval(timer);timer=null;active=null;pending=false;panel.hidden=true;panel.replaceChildren()}
 function draw(counts){
  const total=counts.reduce((a,b)=>a+b,0), done=counts[2]+counts[3];
  const h=document.createElement('h3');h.textContent='参加者全体の課題進捗';
  const summary=document.createElement('p');summary.textContent=`参加者 ${total}人 ／ 完了・提出済み ${done}人（${total?Math.round(done/total*100):0}%）`;
  const pie=document.createElement('div');pie.className='progressPie65';pie.setAttribute('role','img');pie.setAttribute('aria-label',statuses.map((s,i)=>`${s} ${counts[i]}人`).join('、'));
  let angle=0;const segments=counts.map((n,i)=>{const start=angle;angle+=total?n/total*360:0;return `${colors[i]} ${start}deg ${angle}deg`});pie.style.background=total?`conic-gradient(${segments.join(',')})`:'#e5e7eb';
  const list=document.createElement('div');list.className='progressLegend65';statuses.forEach((s,i)=>{const row=document.createElement('div'),dot=document.createElement('span');dot.style.background=colors[i];dot.className='progressDot65';row.append(dot,document.createTextNode(`${s}：${counts[i]}人（${total?(counts[i]/total*100).toFixed(1):'0.0'}%）`));list.append(row)});
  const hint=document.createElement('small');hint.textContent='未選択は未着手として集計。全参加者（管理者を含む）が閲覧可能。約5秒ごとに更新。';
  panel.replaceChildren(h,summary,pie,list,hint);
 }
 async function load(){if(!active||pending||!dialog.open||!role||!memberId)return;const g=generation,id=active,member=memberId;pending=true;try{const result=await client.rpc('sd_task_progress_summary',{p_note_id:id});if(result.error)throw result.error;if(g!==generation||!dialog.open||memberId!==member||!role)return;const counts=statuses.map(s=>Number(result.data?.[s]));if(counts.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('集計形式が不正です');draw(counts)}catch(e){if(g===generation&&dialog.open){panel.textContent='全体進捗を取得できません。接続・追加SQLを確認してください。'}}finally{if(g===generation)pending=false}}
 const original=openEdit;openEdit=function(n){stop();original(n);if(shared&&role&&memberId&&n.id&&n.kind==='課題'){active=n.id;panel.hidden=false;panel.textContent='全体進捗を取得中…';load();timer=setInterval(load,5000)}};
 dialog.addEventListener('close',()=>{if(!dialog.open)stop()});
 const originalClear=clearWorkspace;clearWorkspace=function(){stop();return originalClear()};
})();
