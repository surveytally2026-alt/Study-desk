'use strict';
/* v6.7: date-header mapping, in-cell marker placement and release notices.
   The PDF, original subject anchor, and note payload are not modified by mapping. */
const SDLayout67 = (()=>{
  const validDate = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s+'T00:00:00Z')) && new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  const dateRange=(a,b)=>{if(!validDate(a)||!validDate(b)||a>b)return [];let dates=[],d=new Date(a+'T00:00:00Z');while(d.toISOString().slice(0,10)<=b&&dates.length<32){dates.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1)}return dates.length<=31&&dates.at(-1)===b?dates:[]};
  const validRect=r=>r&&['l','r','t','b'].every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1)&&r.r-r.l>.001&&r.b-r.t>.001;
  const overlaps=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
  function raster(canvas){const c=document.createElement('canvas'),k=Math.min(1,1800/canvas.width,2000/canvas.height);c.width=Math.max(1,Math.round(canvas.width*k));c.height=Math.max(1,Math.round(canvas.height*k));const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(canvas,0,0,c.width,c.height);const {data}=cx.getImageData(0,0,c.width,c.height),g=new Uint8Array(c.width*c.height);for(let i=0;i<g.length;i++)g[i]=Math.round((data[4*i]*.299+data[4*i+1]*.587+data[4*i+2]*.114)*(data[4*i+3]/255)+255*(1-data[4*i+3]/255));return grid(g,c.width,c.height)}
  function grid(g,w,h){
    const dark=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&g[y*w+x]<165;
    function groups(scores,threshold){let out=[],i=0;while(i<scores.length){if(scores[i]<threshold){i++;continue}let a=i,b=i,best=scores[i],bestAt=i;while(i<scores.length&&scores[i]>=threshold){if(scores[i]>best){best=scores[i];bestAt=i}b=i++}out.push(bestAt===a&&b>a?Math.round((a+b)/2):bestAt)}return out}
    const rowScores=new Float32Array(h);
    for(let y=0;y<h;y++){let n=0,run=0,longest=0,gap=0;for(let x=0;x<w;x++){if(dark(x,y)){n++;run+=gap+1;gap=0;longest=Math.max(longest,run)}else if(++gap>2){run=0;gap=0}}if(longest>=w*.14)rowScores[y]=n/w}
    const rows=groups(rowScores,.30);
    function band(y){const yy=y*h;for(let i=0;i<rows.length-1;i++)if(yy>rows[i]&&yy<rows[i+1])return {i,t:rows[i]/h,b:rows[i+1]/h};return null}
    const cache=new Map();
    function cuts(t,b){const y0=Math.max(0,Math.round(t*h)),y1=Math.min(h-1,Math.round(b*h)),key=y0+':'+y1;if(cache.has(key))return cache.get(key);if(y1-y0<4)return [];
      const scores=new Float32Array(w),pad=Math.max(1,Math.min(3,Math.floor((y1-y0)*.12))),a=y0+pad,z=y1-pad;
      for(let x=0;x<w;x++){let n=0,top=false,bottom=false;for(let y=a;y<=z;y++){if(dark(x,y)){n++;if(y<=a+pad)top=true;if(y>=z-pad)bottom=true}}if(top&&bottom)scores[x]=n/Math.max(1,z-a+1)}
      const c=groups(scores,.78).map(x=>x/w);cache.set(key,c);return c;
    }
    function colIndex(c,x){for(let i=0;i<c.length-1;i++)if(x>c[i]&&x<c[i+1])return i;return -1}
    function eventCell(dateCuts,i,eventBand){if(i<0||i>=dateCuts.length-1||!eventBand)return null;const l=dateCuts[i],r=dateCuts[i+1],c=cuts(eventBand.t,eventBand.b);if(c.length<2||l<c[0]-.006||r>c.at(-1)+.006)return null;let best=null;for(let j=0;j<c.length-1;j++){const ll=Math.max(l,c[j]),rr=Math.min(r,c[j+1]);if(rr>ll&&(!best||rr-ll>best.r-best.l))best={l:ll,r:rr,t:eventBand.t,b:eventBand.b}}return validRect(best)&&best.r-best.l>=(r-l)*.45?best:null}
    return {w,h,rows,band,cuts,colIndex,eventCell};
  }
  function vectorBoxes(vp,items){return items.filter(a=>a?.str?.trim()&&a.transform).map(a=>{const m=pdfjsLib.Util.transform(vp.transform,a.transform),height=Math.hypot(m[2],m[3]),width=Math.max(Math.abs(a.width*vp.scale),height*.35);return {text:a.str.normalize('NFKC').replace(/\s/g,''),x:(m[4]+width/2)/vp.width,y:(m[5]-height*.5)/vp.height,l:(m[4]-height*.12)/vp.width,r:(m[4]+width+height*.12)/vp.width,t:(m[5]-height*1.18)/vp.height,b:(m[5]+height*.3)/vp.height}}).filter(a=>Number.isFinite(a.x)&&Number.isFinite(a.y))}
  function auto(g,boxes,month){if(!/^\d{4}-\d{2}$/.test(month||''))return null;const monthNo=Number(month.slice(-2));let labels=boxes.filter(x=>x.x<.55&&x.y<.5&&x.text.includes('行事'));
    // Some PDF producers emit the two glyphs separately.
    if(!labels.length)for(const a of boxes.filter(x=>x.x<.55&&x.y<.5&&x.text==='行')){const b=boxes.find(b=>b.text==='事'&&Math.abs(b.y-a.y)<.012&&Math.abs(b.x-a.x)<.025);if(b)labels.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2})}
    for(const lab of labels){const event=g.band(lab.y);if(!event||event.i<2)continue;
      // Date row, weekday row, event row. Do not guess from classroom/lesson numbers.
      const t=g.rows[event.i-2]/g.h,b=g.rows[event.i-1]/g.h,c=g.cuts(t,b);if(c.length<3)continue;
      const inRow=boxes.filter(x=>x.y>t&&x.y<b&&x.x>lab.x);const monthLabels=boxes.filter(x=>x.y>t&&x.y<b&&/^\d{1,2}月$/.test(x.text));if(monthLabels.length&&monthLabels.some(x=>Number(x.text.slice(0,-1))!==monthNo))continue;
      const nums=inRow.filter(x=>/^\d{1,2}(日)?$/.test(x.text)).map(x=>({d:Number(x.text.replace('日','')),i:g.colIndex(c,x.x)})).filter(x=>x.d>=1&&x.d<=31&&x.i>=0).sort((a,b)=>a.i-b.i);
      if(!nums.length)continue;const byCol=new Map();let bad=false;for(const x of nums){if(byCol.has(x.i)&&byCol.get(x.i)!==x.d)bad=true;byCol.set(x.i,x.d)}const list=[...byCol].map(([i,d])=>({i,d}));if(bad||list.length<2&&!monthLabels.length)continue;
      if(list.some((x,i)=>i>0&&(x.i!==list[i-1].i+1||x.d!==list[i-1].d+1)))continue;
      // Last date should reach the final column; avoids partial text extraction silently misaligning days.
      if(list.at(-1).i!==c.length-2)continue;
      const cells={};for(const x of list){const key=month+'-'+String(x.d).padStart(2,'0'),rect=g.eventCell(c,x.i,event);if(!validDate(key)||!rect){bad=true;break}cells[key]=rect}
      if(!bad&&Object.keys(cells).length)return cells;
    }return null;
  }
  // v7.5: recover date rows independently on each page. Require a calendar-
  // consistent weekday sequence; never extrapolate into unverified columns.
  function auto75(g,boxes,month){
    if(!/^\d{4}-\d{2}$/.test(month||''))return null;
    const days='日月火水木金土', candidates=[];
    const weekday=x=>{const v=x.text.replace(/[()（）]/g,'').replace(/曜日$|曜$/g,'');return /^[日月火水木金土]$/.test(v)?days.indexOf(v):-1};
    for(let i=0;i+3<g.rows.length&&i<18;i++){
      const t=g.rows[i]/g.h,b=g.rows[i+1]/g.h,wb=g.rows[i+2]/g.h,eb=g.rows[i+3]/g.h;
      if(t>.45||b-t>.07||wb-b>.09||eb-wb>.19)continue;
      const cuts=g.cuts(t,b),event={i:i+2,t:wb,b:eb};if(cuts.length<4)continue;
      const dateRow=boxes.filter(x=>x.y>t&&x.y<b),weekRow=boxes.filter(x=>x.y>b&&x.y<wb);
      const months=dateRow.filter(x=>/^\d{1,2}月$/.test(x.text));if(months.some(x=>Number(x.text.slice(0,-1))!==Number(month.slice(-2))))continue;
      const dates=new Map(),weeks=new Map();let bad=false;
      for(const x of dateRow){if(!/^\d{1,2}日?$/.test(x.text))continue;const d=Number(x.text.replace('日','')),j=g.colIndex(cuts,x.x);if(j<0||d<1||d>31)continue;if(dates.has(j)&&dates.get(j)!==d)bad=true;dates.set(j,d)}
      for(const x of weekRow){const d=weekday(x),j=g.colIndex(cuts,x.x);if(d<0||x.text.length>3||j<0)continue;if(weeks.has(j)&&weeks.get(j)!==d)bad=true;weeks.set(j,d)}
      if(bad||dates.size<2||weeks.size<3)continue;
      const entries=[...dates].filter(([j])=>weeks.has(j)).sort((a,b)=>a[0]-b[0]);if(entries.length<2)continue;
      const [first,day]=entries[0], [last,end]=entries.at(-1);if(last-first!==end-day||end-day<2)continue;
      if(entries.some(([j,d])=>d!==day+j-first))continue;
      const cells={};let verified=0;
      for(let j=first;j<=last;j++){const d=day+j-first,key=month+'-'+String(d).padStart(2,'0');if(!validDate(key)||!weeks.has(j)||new Date(key+'T00:00:00Z').getUTCDay()!==weeks.get(j)||(dates.has(j)&&dates.get(j)!==d)){bad=true;break}const r=g.eventCell(cuts,j,event);if(!r){bad=true;break}cells[key]=r;verified++}
      if(!bad&&verified>=3)candidates.push(cells);
    }
    if(candidates.length!==1)return null;return candidates[0];
  }
  function calibrate(g,points,dates){if(points.length!==3||!dates.length)return null;const a=g.band(points[0].y),b=g.band(points[1].y),ev=g.band(points[2].y);if(!a||!b||!ev||a.i!==b.i||ev.i!==a.i+2)return null;const c=g.cuts(a.t,a.b),first=g.colIndex(c,points[0].x),last=g.colIndex(c,points[1].x);if(first<0||last<first||last-first+1!==dates.length)return null;const cells={};for(let i=first;i<=last;i++){const r=g.eventCell(c,i,ev);if(!r)return null;cells[dates[i-first]]=r}return cells}
  // Conservative blank-space fitting against the actual PDF pixels. An undetectable
  // or fully occupied cell is omitted rather than moving an icon over the text.
  function blankMask(canvas,rect){if(!validRect(rect))return null;const W=canvas.width,H=canvas.height,x0=Math.ceil(rect.l*W)+1,y0=Math.ceil(rect.t*H)+1,x1=Math.floor(rect.r*W)-1,y1=Math.floor(rect.b*H)-1,w=x1-x0,h=y1-y0;if(w<4||h<4||w*h>4e6)return null;
    const raw=canvas.getContext('2d').getImageData(x0,y0,w,h).data,hist=new Uint32Array(4096);for(let p=0;p<raw.length;p+=4){const r=raw[p]>>4,g=raw[p+1]>>4,b=raw[p+2]>>4;hist[(r<<8)|(g<<4)|b]++}let max=0,key=0;for(let i=0;i<hist.length;i++)if(hist[i]>max){max=hist[i];key=i}const bg=[(key>>8)*16+7,((key>>4)&15)*16+7,(key&15)*16+7];
    if(Math.min(...bg)<100)return null;const stride=w+1,sums=new Uint32Array((w+1)*(h+1));for(let y=0;y<h;y++){let acc=0;for(let x=0;x<w;x++){let p=(y*w+x)*4;const diff=Math.max(Math.abs(raw[p]-bg[0]),Math.abs(raw[p+1]-bg[1]),Math.abs(raw[p+2]-bg[2]));acc+=diff>22||raw[p+3]<250?1:0;sums[(y+1)*stride+x+1]=sums[y*stride+x+1]+acc}}
    return {x0,y0,x1,y1,w,h,empty(a,b,c,d){const l=Math.floor(a*W)-x0,r=Math.ceil(c*W)-x0,t=Math.floor(b*H)-y0,bt=Math.ceil(d*H)-y0;if(l<0||t<0||r>w||bt>h||r<=l||bt<=t)return false;return sums[bt*stride+r]-sums[t*stride+r]-sums[bt*stride+l]+sums[t*stride+l]===0}};
  }
  function fit(info,rect,used,label,scale,preferred){const layer=info.layer,LW=layer.clientWidth,LH=layer.clientHeight;if(!LW||!LH||!validRect(rect))return null;let key=['l','r','t','b'].map(k=>rect[k].toFixed(5)).join('|'),mask=info.masks.get(key);if(mask===undefined){try{mask=blankMask(info.canvas,rect)}catch{mask=null}info.masks.set(key,mask)}if(!mask)return null;
    const limit=scale>=1.5?Math.max(9,12-Math.min(3,Math.max(0,scale-1.4)*2)):12,avoid=info.boxes.filter(b=>overlaps(rect,b));const prefer=preferred||{x:(rect.l+rect.r)/2,y:(rect.t+rect.b)/2};
    for(let font=Math.floor(limit);font>=9;font--){const w=Math.ceil(label.length*font+8),h=Math.ceil(font+9),pad=1.6,hw=(w/2+pad)/LW,hh=(h/2+pad)/LH,loX=rect.l+hw,hiX=rect.r-hw,loY=rect.t+hh,hiY=rect.b-hh;if(loX>hiX||loY>hiY)continue;
      const clamp=(x,l,r)=>Math.max(l,Math.min(r,x)),points=[{x:clamp(prefer.x,loX,hiX),y:clamp(prefer.y,loY,hiY)}];const dx=Math.max(2,(hiX-loX)*LW/120)/LW,dy=Math.max(2,(hiY-loY)*LH/90)/LH;
      for(let y=loY;y<=hiY+1e-9;y+=dy)for(let x=loX;x<=hiX+1e-9;x+=dx)points.push({x,y});points.push({x:hiX,y:hiY},{x:hiX,y:loY},{x:loX,y:hiY});points.sort((a,b)=>Math.hypot((a.x-prefer.x)*LW,(a.y-prefer.y)*LH)-Math.hypot((b.x-prefer.x)*LW,(b.y-prefer.y)*LH));
      for(const p of points){const area={l:p.x-hw,r:p.x+hw,t:p.y-hh,b:p.y+hh};if(used.some(r=>overlaps(area,r))||avoid.some(r=>overlaps(area,r)))continue;if(mask.empty(area.l,area.t,area.r,area.b))return {x:p.x,y:p.y,w,h,font,area}}
    }return null;
  }
  return {validDate,dateRange,validRect,overlaps,grid,raster,vectorBoxes,auto,auto75,calibrate,fit};
})();
const validDate67=SDLayout67.validDate;
function markerDoc67(n){if(n.kind!=='課題')return n.doc;if(!validDate67(n.due))return null;const d=docs.find(d=>d.id===n.doc);if(!d)return null;const m=n.due.slice(0,7);if(monthOf(d)===m)return d.id;const matches=docs.filter(d=>monthOf(d)===m);return matches.length===1?matches[0].id:null}
function noteMonth67(n){if(n.kind==='課題'&&validDate67(n.due))return n.due.slice(0,7);const d=docs.find(d=>d.id===n.doc);return d?monthOf(d):null}
let pageInfo67=new WeakMap(), context67=null, calibration67=null;
const localLayoutKey67=(doc,hash)=>'sd-layout67:'+doc+':'+hash;
function normalizeCells67(cells){if(!cells||typeof cells!=='object'||Array.isArray(cells))return null;let entries=Object.entries(cells);if(!entries.length||entries.length>31||entries.some(([k,r])=>!validDate67(k)||!SDLayout67.validRect(r)))return null;return Object.fromEntries(entries.map(([k,r])=>[k,{l:r.l,r:r.r,t:r.t,b:r.b}]))}
async function prepareRender67(d,bytes,token){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');const c={doc:d.id,month:monthOf(d),hash,token,layouts:new Map(),pages:[],complete:false,error:false};
  if(shared&&role&&memberId){try{const rows=check(await client.from('sd_timetable_layout').select('page_no,cells').eq('doc_id',d.id).eq('pdf_hash',hash));for(const r of rows||[]){const cells=normalizeCells67(r.cells);if(cells)c.layouts.set(r.page_no,cells)}}catch(e){c.error=true;console.warn('日付欄設定の取得',e)}}else if(!shared){try{const rows=JSON.parse(localStorage.getItem(localLayoutKey67(d.id,hash))||'{}');for(const [p,v] of Object.entries(rows)){const cells=normalizeCells67(v);if(cells)c.layouts.set(Number(p),cells)}}catch{}}
  if(token!==seq)return c;context67=c;pageInfo67=new WeakMap();if(calibration67&&(calibration67.doc!==c.doc||calibration67.hash!==c.hash))cancelCalibration67('PDFが切り替わったため日付欄設定を中止しました。');return c;
}
function registerPage67(wrap,canvas,vp,items,page,c){if(c!==context67||c.token!==seq)return;const layer=wrap.querySelector('.layer'),info={page,wrap,canvas,layer,boxes:[],cells:null,grid:null,masks:new Map(),anchors:new Map()};try{info.boxes=SDLayout67.vectorBoxes(vp,items);info.grid=SDLayout67.raster(canvas);info.cells=c.layouts.get(page)||SDLayout67.auto(info.grid,info.boxes,c.month)||SDLayout67.auto75(info.grid,info.boxes,c.month)}catch(e){console.warn('日付欄認識',e);info.cells=c.layouts.get(page)||null}pageInfo67.set(wrap,info);c.pages.push(info);
  const previous=layer.onclick;layer.onclick=e=>{if(calibration67){e.preventDefault();e.stopPropagation();if(role==='admin')calibrationTap67(info,e);return}previous?.(e)};
}
function finishRender67(c){if(c===context67&&c.token===seq){c.complete=true;pins();updateLayoutStatus67()}}
function resetRender67(){context67=null;pageInfo67=new WeakMap();updateLayoutStatus67()}
function cellForAnchor67(info,n){const key=n.x+':'+n.y;if(info.anchors.has(key))return info.anchors.get(key);let rect=null;try{if(Number.isFinite(n.x)&&Number.isFinite(n.y))rect=findCell(info.canvas,n.x,n.y)}catch{}info.anchors.set(key,rect);return rect}
function dateLocation67(date,c=context67){if(!c)return null;const matches=c.pages.filter(p=>p.cells&&Object.hasOwn(p.cells,date));return matches.length===1?{info:matches[0],rect:matches[0].cells[date]}:null}
let missingDate67=0,missingSpace67=0;
// PDF markers are independent of the collapsed sidebar (three items per kind).
function openMarkerGroup74(entries){let d=document.getElementById('markerGroup74');if(!d)d=modal64('markerGroup74','この位置の登録一覧');d.querySelectorAll('.markerGroupEntry74').forEach(e=>e.remove());for(const e of entries){const b=document.createElement('button');b.type='button';b.className='markerGroupEntry74';b.textContent=e.m.label+'　'+subjectOf(e.n)+' '+e.n.title;b.onclick=()=>{d.close();if(grouped89()&&e.n.kind==='課題')openDay89(e.n);else openEdit(e.n)};d.append(b)}d.showModal()}
function makeMarker74(entry,placement,info){const {n,m,prefer}=entry;const b=document.createElement('button');b.type='button';b.className='pin '+({'課題':'pin-task','予定':'pin-plan','コメント':'pin-comment'}[m.kind])+(n.changed?' changed':'')+(m.past?' pin-expired':'')+(placement?' pin67-fit':'');b.textContent=m.label;b.title=(n.changed?'更新：':'')+stripRich89(subjectOf(n)+' '+n.title)+(n.due?'／'+n.due:'');b.setAttribute('aria-label',m.label+' '+b.title);b.dataset.noteId=n.id;b.onclick=e=>{e.stopPropagation();if(!calibration67)(grouped89()&&n.kind==='課題'?openDay89(n):openEdit(n))};b.style.left=(placement?.x??prefer.x)*100+'%';b.style.top=(placement?.y??prefer.y)*100+'%';if(placement){b.style.width=placement.w+'px';b.style.height=placement.h+'px';b.style.fontSize=placement.font+'px'}info.layer.append(b);return b}
function compactGroup74(info,rect,entries){const W=info.layer.clientWidth,H=info.layer.clientHeight,w=(rect.r-rect.l)*W,h=(rect.b-rect.t)*H;let best=null;for(let cols=1;cols<=entries.length;cols++){const rows=Math.ceil(entries.length/cols),bw=Math.floor(w/cols)-1,bh=Math.floor(h/rows)-1,font=Math.min(12,Math.floor((bw-2)/Math.max(...entries.map(e=>e.m.label.length))),bh-2);if(font>=8&&(!best||font>best.font))best={cols,rows,bw,bh,font}}if(!best)return false;entries.forEach((e,i)=>makeMarker74(e,{x:rect.l+(i%best.cols+.5)*(rect.r-rect.l)/best.cols,y:rect.t+(Math.floor(i/best.cols)+.5)*(rect.b-rect.t)/best.rows,w:best.bw,h:best.bh,font:best.font},info));return true}
function groupButton74(info,rect,entries,placement){const b=makeMarker74(entries[0],placement,info);b.textContent='+'+entries.length;b.title=entries.map(e=>e.m.label+' '+e.n.title).join('／');b.setAttribute('aria-label',b.title);b.onclick=e=>{e.stopPropagation();if(!calibration67)openMarkerGroup74(entries)};return b}
pins=function(){document.querySelectorAll('.pin,.pinRail64').forEach(e=>e.remove());const prefs=markerPrefs(),toggle=$('markerToggle');toggle.textContent='アイコン：'+(prefs.off?'OFF':'ON');toggle.setAttribute('aria-pressed',String(!prefs.off));missingDate67=missingSpace67=0;if(prefs.off||gesture||!context67||context67.doc!==current||context67.token!==seq){updateLayoutStatus67();return}
 const map=noteMarkerMap(),hidden=new Set(prefs.hidden),used=new Map(),groups=new Map();
 const list=notes.filter(n=>map.has(n.id)&&markerDoc67(n)===current&&!hidden.has(n.id)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||String(a.id).localeCompare(String(b.id)));
 const seen89=new Set();for(const n of list){const m=map.get(n.id);if(grouped89()&&n.kind==='課題'){const k=groupKey89(n);if(seen89.has(k))continue;seen89.add(k)}let info,rect,prefer;if(n.kind==='課題'){const loc=dateLocation67(n.due);if(!loc){if(context67.complete)missingDate67++;continue}info=loc.info;rect=loc.rect;prefer={x:(rect.l+rect.r)/2,y:(rect.t+rect.b)/2}}else{info=context67.pages.find(p=>p.page===n.page);if(!info||!Number.isFinite(n.x)||!Number.isFinite(n.y))continue;prefer={x:n.x,y:n.y};rect=cellForAnchor67(info,n)}if(!info?.layer?.isConnected)continue;const key=info.page+':'+(rect?['l','r','t','b'].map(k=>rect[k].toFixed(4)).join(':'):n.x+':'+n.y);if(!groups.has(key))groups.set(key,{info,rect,entries:[]});groups.get(key).entries.push({n,m,prefer})}
 for(const {info,rect,entries} of groups.values()){let reserved=used.get(info.page);if(!reserved){reserved=[];used.set(info.page,reserved)}const fits=[],trial=reserved.slice();if(rect){for(const e of entries){let p=null;try{p=SDLayout67.fit(info,rect,trial,e.m.label,scale,e.prefer)}catch{}if(!p)break;fits.push(p);trial.push(p.area)}}if(fits.length===entries.length){entries.forEach((e,i)=>makeMarker74(e,fits[i],info));reserved.push(...fits.map(p=>p.area));continue}
 if(scale<=1.5){if(rect&&compactGroup74(info,rect,entries)){reserved.push(rect);continue}if(entries.length===1){makeMarker74(entries[0],null,info);continue}groupButton74(info,rect,entries,null);continue}
 // At high zoom never cover PDF text. Prefer an in-cell group marker when individual markers cannot fit.
 let p=null;if(rect)try{p=SDLayout67.fit(info,rect,reserved,'+'+entries.length,scale,entries[0].prefer)}catch{}if(p){groupButton74(info,rect,entries,p);reserved.push(p.area)}else if(fits.length){groupButton74(info,rect,entries,fits[0]);reserved.push(fits[0].area)}else missingSpace67+=entries.length;
 }updateLayoutStatus67();
};
// No position-mode button is necessary for normal registrations; calibration is
// a separate admin-only fallback for PDFs with no usable date text.
function updateLayoutStatus67(){const s=$('layoutStatus67'),btn=$('layoutButton67');if(!s||!btn)return;btn.hidden=role!=='admin'||!context67?.complete||context67.doc!==current;btn.disabled=!!calibration67;if(calibration67){s.textContent=['① 対象ページの最初の日付の数字をタップ','② 同じページの最後の日付の数字をタップ','③ 同じページの行事欄の空いている箇所をタップ'][calibration67.points.length]||'日付欄を保存中…';$('cancelLayout67').hidden=false;return}$('cancelLayout67').hidden=true;
  if(!context67||context67.doc!==current||!context67.complete){s.textContent='';return}const count=context67.pages.filter(p=>p.cells).length,all=context67.pages.length,parts=[];if(count<all)parts.push(`日付欄未認識：${all-count}ページ。${role==='admin'?'「日付欄設定」で登録できます。':'管理者が日付欄を設定できます。'}`);if(missingDate67)parts.push(`提出日の欄を特定できない課題 ${missingDate67}件（右の一覧から確認できます）`);if(missingSpace67)parts.push(`文字を避ける空き領域がないアイコン ${missingSpace67}件（右の一覧に表示）`);if(context67.error&&role==='admin')parts.push('日付欄共有設定を取得できません。v6.7追加SQLと通信状態を確認してください。');s.textContent=parts.join(' ／ ')}
function cancelCalibration67(message='日付欄設定を中止しました。'){calibration67=null;updateLayoutStatus67();if(message)$('layoutStatus67').textContent=message;pins()}
$('layoutButton67').onclick=()=>{if(role!=='admin'||!context67?.complete)return;const m=context67.month;$('layoutFirst67').value=m+'-01';const start=new Date(m+'-01T00:00:00Z');start.setUTCMonth(start.getUTCMonth()+1,0);$('layoutLast67').value=start.toISOString().slice(0,10);$('layoutFormError67').textContent='';$('layoutDialog67').showModal()};
$('layoutForm67').onsubmit=e=>{e.preventDefault();if(role!=='admin'||!context67?.complete)return;const dates=SDLayout67.dateRange($('layoutFirst67').value,$('layoutLast67').value);if(!dates.length){$('layoutFormError67').textContent='同じページ内の連続した日付を、最大31日で指定してください。';return}calibration67={doc:current,hash:context67.hash,dates,points:[],page:null,saving:false};$('layoutDialog67').close();updateLayoutStatus67()};
$('layoutClose67').onclick=()=>$('layoutDialog67').close();$('cancelLayout67').onclick=()=>{if(!calibration67?.saving)cancelCalibration67()};
async function calibrationTap67(info,e){const c=calibration67;if(!c||c.saving||role!=='admin'||c.doc!==current||c.hash!==context67?.hash)return;if(c.page!==null&&c.page!==info.page){alert('3か所とも同じページをタップしてください。');return}const r=info.layer.getBoundingClientRect();c.page=info.page;c.points.push({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});if(c.points.length<3){updateLayoutStatus67();return}const cells=info.grid&&SDLayout67.calibrate(info.grid,c.points,c.dates);if(!cells){c.points=[];c.page=null;updateLayoutStatus67();alert('日付欄の罫線、行事欄、または日数が一致しません。最初・最後の日付の数字と行事欄を再度タップしてください。');return}
  c.saving=true;updateLayoutStatus67();try{if(shared){check(await client.from('sd_timetable_layout').upsert({doc_id:c.doc,pdf_hash:c.hash,page_no:c.page,cells},{onConflict:'doc_id,pdf_hash,page_no'}))}else{const k=localLayoutKey67(c.doc,c.hash),rows=JSON.parse(localStorage.getItem(k)||'{}');rows[c.page]=cells;localStorage.setItem(k,JSON.stringify(rows))}if(context67?.doc===c.doc&&context67.hash===c.hash){context67.layouts.set(c.page,cells);const p=context67.pages.find(p=>p.page===c.page);if(p)p.cells=cells}calibration67=null;pins();updateLayoutStatus67();const s=$('layoutStatus67');s.textContent='日付欄を保存しました。'+(s.textContent?' ／ '+s.textContent:'')}
  catch(err){c.saving=false;c.points=[];c.page=null;updateLayoutStatus67();alert('日付欄設定を保存できません：'+(err.message||err))}}
const priorZoom67=zoomTo;zoomTo=function(next,x,y){const old=scale;priorZoom67(next,x,y);if(old!==scale)document.querySelectorAll('.pin').forEach(b=>b.remove())};
const clearBefore67=clearWorkspace;clearWorkspace=function(){calibration67=null;context67=null;pageInfo67=new WeakMap();if($('layoutDialog67').open)$('layoutDialog67').close();const r=clearBefore67();updateLayoutStatus67();return r};
// Release checks are separate from shared data synchronization. No sensitive data
// is sent in these requests; only the public release manifest is fetched.
(()=>{
 const build=Number(document.documentElement.dataset.build),banner=$('releaseBanner67'),text=$('releaseText67'),now=$('releaseNow67'),later=$('releaseLater67'),button=$('releaseButton67');let available=null,dismissed=0,checking=false,reg=null;
 function renderNotice(force=false){button.hidden=!available;if(!available){banner.hidden=true;return}if(!force&&dismissed===available.build){banner.hidden=true;return}text.textContent=`Study Desk v${available.version} が利用可能です。現在 v${document.querySelector('.versionLabel')?.textContent.replace(/^v/,'')||build}。`+(available.message?' '+available.message:'');now.hidden=false;later.textContent='あとで';banner.hidden=false}
 async function checkRelease(){if(checking||!navigator.onLine)return;checking=true;try{const u=new URL('version.json',location.href);u.searchParams.set('t',Date.now().toString());const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error('release manifest');const v=await r.json();if(Number.isSafeInteger(v.build)&&v.build>build&&typeof v.version==='string'&&/^\d+(\.\d+){1,3}$/.test(v.version)){available={build:v.build,version:v.version,message:typeof v.message==='string'?v.message.slice(0,200):''};renderNotice()}}catch(e){console.debug('version check unavailable')}finally{checking=false}}
 now.onclick=async()=>{if((document.querySelector('dialog[open]')||calibration67)&&!confirm('未保存の入力は失われます。保存してからの更新をおすすめします。今すぐ更新しますか？'))return;now.disabled=true;try{reg=reg||await navigator.serviceWorker?.getRegistration();await reg?.update()}catch(e){console.debug('worker update',e)}const u=new URL(location.href);u.searchParams.set('__sd_update',String(available?.build||build)+'-'+Date.now());location.replace(u.href)};later.onclick=()=>{dismissed=available?.build||0;banner.hidden=true};button.onclick=()=>renderNotice(true);const manual=document.createElement('button');manual.type='button';manual.id='manualUpdate68';manual.textContent='アプリ更新';$('accountTools').insertBefore(manual,$('inquiryNav64'));manual.onclick=()=>now.onclick();$('gateUpdate68').onclick=()=>now.onclick();
 window.addEventListener('DOMContentLoaded',()=>{if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r}).catch(e=>console.warn('service worker',e));checkRelease();try{const k='study-desk-last-build',old=Number(localStorage.getItem(k)||0);if(old&&old<build&&!available){text.textContent=`Study Desk v${document.querySelector('.versionLabel')?.textContent.replace(/^v/,'')||build} に更新されました。`;now.hidden=true;later.textContent='閉じる';banner.hidden=false}localStorage.setItem(k,String(build))}catch{}});setInterval(()=>{if(!document.hidden)checkRelease()},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRelease()});window.addEventListener('online',checkRelease);
})();

let resizeTimer68;window.addEventListener('resize',()=>{clearTimeout(resizeTimer68);resizeTimer68=setTimeout(()=>{if(role&&current&&!gesture&&!$('workspace').hidden)render()},300)});
