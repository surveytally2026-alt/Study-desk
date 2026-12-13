/* Personal, device-local layout. Never changes membership/permissions or PDF coordinates. */
(()=>{
'use strict';
const $92=id=>document.getElementById(id), root=$92('workspace'), account=$92('accountTools'), nav=root.querySelector(':scope > nav');
const defaults=()=>({side:'right',pdf:68,mobileHeight:55,button:'normal',font:'normal',theme:'light',chatSide:'center',chatSize:'normal',limit:3,groups:['課題','予定','コメント'],account:[],nav:[],hidden:[]});
let state=defaults(), activeKey='', draft=null, saved=null;
const key=()=>memberId&&role?'study-desk-layout92:'+memberId:'';
const copy=x=>JSON.parse(JSON.stringify(x));
const unique=x=>Array.isArray(x)?[...new Set(x.filter(y=>typeof y==='string'))]:[];
const choice=(x,options,d)=>options.includes(x)?x:d;
const integer=(x,min,max,d)=>Number.isInteger(x)?Math.max(min,Math.min(max,x)):d;
function sanitize(x){x=x&&typeof x==='object'?x:{};let d=defaults();return {...d,side:choice(x.side,['left','right'],d.side),pdf:integer(x.pdf,45,85,d.pdf),mobileHeight:integer(x.mobileHeight,40,75,d.mobileHeight),button:choice(x.button,['small','normal','large'],d.button),font:choice(x.font,['small','normal','large'],d.font),theme:choice(x.theme,['light','dark'],d.theme),chatSide:choice(x.chatSide,['left','center','right'],d.chatSide),chatSize:choice(x.chatSize,['small','normal','large'],d.chatSize),limit:integer(x.limit,1,10,d.limit),groups:[...unique(x.groups).filter(y=>d.groups.includes(y)),...d.groups.filter(y=>!unique(x.groups).includes(y))],account:unique(x.account),nav:unique(x.nav),hidden:unique(x.hidden)};}
const optional=new Set(['checkWork','testPrep','chatNav64','inquiryNav64','label:ダッシュボード','label:全体検索','label:検索','label:お気に入り','label:試験管理','label:カレンダー出力','label:カレンダー連携']);
const controls={account:[],nav:[]};
for(const [group,parent] of [['account',account],['nav',nav]]){
 const seen=new Set();for(const e of parent.children){if(!e.matches('button,label.upload,input,select'))continue;let id=e.id||e.querySelector('input')?.id||'label:'+e.textContent.trim();if(seen.has(id))continue;seen.add(id);e.dataset.layout92Key=id;controls[group].push({id,e,label:e.getAttribute('aria-label')||e.textContent.trim()||({month:'年月',doc:'PDF選択',prevMonth:'前月',nextMonth:'翌月'}[id]||id)});}
}
function ordered(group,ids){const rows=controls[group];return [...ids.map(id=>rows.find(x=>x.id===id)).filter(Boolean),...rows.filter(x=>!ids.includes(x.id))];}
function apply(p){state=sanitize(p);root.dataset.layout92Side=state.side;root.dataset.layout92Button=state.button;root.dataset.layout92Font=state.font;document.documentElement.dataset.layout92Theme=state.theme;document.documentElement.dataset.layout92ChatSide=state.chatSide;document.documentElement.dataset.layout92ChatSize=state.chatSize;root.style.setProperty('--pdf92',state.pdf+'%');root.style.setProperty('--mobile92',state.mobileHeight+'dvh');for(const group of ['account','nav'])ordered(group,state[group]).forEach((x,i)=>{x.e.style.order=String(i+1);x.e.classList.toggle('layout92Hide',group==='account'&&optional.has(x.id)&&state.hidden.includes(x.id));});}
function load(){const k=key();if(k===activeKey)return;activeKey=k;let p;try{p=k?JSON.parse(localStorage.getItem(k)||'null'):null}catch{}apply(p||defaults());}
window.sdLayout92Groups=()=>state.groups.slice();window.sdLayout92Limit=()=>state.limit;
function refresh(){if(role&&memberId&&typeof renderList==='function')renderList();}
function make(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(text,fn){const b=make('button',text);b.type='button';b.onclick=fn;return b;}
const dialog=make('dialog');dialog.id='personalLayout92';dialog.setAttribute('aria-labelledby','layout92Title');const title=make('h2','レイアウト設定');title.id='layout92Title';const status=make('p');status.setAttribute('role','status');const body=make('div');dialog.append(title,make('p','このアカウント・端末だけに保存されます。他のメンバーには影響しません。'),body,status);document.body.append(dialog);
function field(label,prop,opts){const l=make('label',label);l.className='field';const s=make('select');for(const [v,t] of opts){const o=make('option',t);o.value=v;s.append(o)}s.value=draft[prop];s.onchange=()=>{draft[prop]=s.value};l.append(s);body.append(l);}
function range(label,prop,min,max,unit){const l=make('label',label+'：');l.className='field';const value=make('output',draft[prop]+unit);const input=make('input');input.type='range';input.min=min;input.max=max;input.value=draft[prop];input.oninput=()=>{draft[prop]=Number(input.value);value.textContent=input.value+unit};l.append(value,input);body.append(l);}
function list(group,label){body.append(make('h3',label));const rows=group==='groups'?draft.groups.map(x=>({id:x,label:x})):ordered(group,draft[group]);if(group!=='groups')draft[group]=rows.map(x=>x.id);rows.forEach((x,i)=>{const r=make('div');r.className='layout92Row';const name=make('span',x.label);r.append(name);const up=button('↑',()=>move(group,i,-1)),down=button('↓',()=>move(group,i,1));up.disabled=i===0;down.disabled=i===rows.length-1;up.setAttribute('aria-label',x.label+'を上へ');down.setAttribute('aria-label',x.label+'を下へ');r.append(up,down);if(group==='account'&&optional.has(x.id)){const l=make('label','表示');const c=make('input');c.type='checkbox';c.checked=!draft.hidden.includes(x.id);c.onchange=()=>{draft.hidden=draft.hidden.filter(v=>v!==x.id);if(!c.checked)draft.hidden.push(x.id)};l.prepend(c);r.append(l)}body.append(r)});}
function move(group,i,delta){const a=draft[group];[a[i],a[i+delta]]=[a[i+delta],a[i]];const scroll=dialog.scrollTop;draw();dialog.scrollTop=scroll;}
function draw(){body.replaceChildren();field('課題一覧の配置（広い画面）','side',[['right','右側'],['left','左側']]);range('PDF表示領域の横幅（広い画面）','pdf',45,85,'%');range('PDF表示領域の高さ（狭い画面）','mobileHeight',40,75,'%');field('操作ボタンのサイズ','button',[['small','小'],['normal','標準'],['large','大']]);field('画面の文字サイズ','font',[['small','小'],['normal','標準'],['large','大']]);field('画面テーマ','theme',[['light','ライト'],['dark','ダーク']]);field('チャット欄の配置（広い画面）','chatSide',[['left','左'],['center','中央'],['right','右']]);field('チャット欄の大きさ','chatSize',[['small','小'],['normal','標準'],['large','大']]);range('課題・予定・コメントの折りたたみ表示件数','limit',1,10,'件');list('groups','課題・予定・コメントの順番');list('account','上部ボタンの順番・表示');list('nav','PDF操作ボタンの順番');}
const actions=make('div');actions.className='toolbar';const save=button('保存',()=>{if(key()!==activeKey||!activeKey){status.textContent='ログイン状態が変わりました。';return}try{localStorage.setItem(activeKey,JSON.stringify(sanitize(draft)));apply(draft);refresh();saved=null;dialog.close();}catch{status.textContent='端末への保存ができませんでした。設定は保存されていません。';}});save.className='primary';actions.append(save,button('初期配置に戻す',()=>{draft=defaults();draw();}),button('閉じる（保存しない）',()=>dialog.close()));dialog.append(actions);dialog.onclose=()=>{draft=null;saved=null;status.textContent='';};
const open=()=>{if(!key())return;load();draft=copy(state);saved=copy(state);draw();status.textContent='';dialog.showModal();};
const entry=button('レイアウト設定',open);entry.id='personalLayoutButton92';$92('profileForm').append(entry);
const previousEnter=enter;enter=async function(){const r=await previousEnter();load();refresh();return r;};
const previousClear=clearWorkspace;clearWorkspace=function(){if(dialog.open)dialog.close();previousClear();activeKey='';apply(defaults());};
load();
})();
