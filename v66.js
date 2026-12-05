'use strict';
(function(){
 const toggle=$('markerToggle'), hide=$('hideMarker66');
 toggle.onclick=()=>{const p=markerPrefs();p.off=!p.off;if(storeMarkerPrefs(p))pins()};
 const previous=openEdit;
 openEdit=function(n){previous(n);hide.hidden=!n.id||!n.page||!noteMarkerMap().has(n.id);hide.textContent=markerPrefs().hidden.includes(n.id)?'再表示':'非表示';};
 hide.onclick=()=>{if(!editing?.id)return;const p=markerPrefs(),id=editing.id;const hidden=p.hidden.includes(id);p.hidden=hidden?p.hidden.filter(x=>x!==id):[...p.hidden,id];if(storeMarkerPrefs(p)){hide.textContent=hidden?'非表示':'再表示';pins()}};
 let day=today();function updateDay(){const d=today();if(d!==day){day=d;renderList();renderUpcoming();pins()}}
 setInterval(updateDay,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateDay()});
})();
