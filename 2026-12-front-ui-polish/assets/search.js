/* 新增：本次需求　搜尋面板的行為（放進 Scripts/layoutbase.js，取代 displaySearchContent、closeSearchContent、GetSearchConetnt、displayRanderBody）
   輸入一直在原本的搜尋框，點了框放大（body.search-open），面板從底下展開。用哪一個看當下哪個框看得到，不記開頁時的視窗寬 */
var newSearch=(function(){
  var boxes=[['.search-full','search-input'],['#search-mob .search-panel','search-input-mob']].map(function(b){
    var p=document.querySelector(b[0]), input=document.getElementById(b[1]);
    return {input:input,panel:p,title:p.querySelector('[data-typing]'),hot:p.querySelector('.search-hot'),list:p.querySelector('.search-suggest'),on:-1};
  });
  var mask=document.querySelector('.search-mask');
  function esc(s){ return s.replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function current(){ return boxes.filter(function(b){ return b.input.offsetWidth; })[0]||boxes[0]; }
  function fill(b){
    var q=b.input.value.trim(); b.on=-1;
    b.hot.hidden=!!q; b.list.hidden=!q;
    if(b.title) b.title.textContent=q?b.title.dataset.typing:b.title.dataset.hot;
    if(!q) return;
    var names=searchSuggest(q);
    b.list.innerHTML=names.length?names.map(function(n){ return '<div role="option"><a href="'+searchUrl(n)+'" data-name="'+esc(n)+'">'+esc(n).split(esc(q)).join('<b>'+esc(q)+'</b>')+'</a></div>'; }).join(''):'<div class="search-empty">沒有符合「'+esc(q)+'」的商品</div>';
  }
  function open(b){ b=b||current(); boxes.forEach(function(x){ x.panel.hidden=x!==b; }); mask.hidden=false; document.body.classList.add('search-open'); fill(b); }
  function close(){ boxes.forEach(function(b){ b.panel.hidden=true; }); mask.hidden=true; document.body.classList.remove('search-open'); }
  function move(b,d){
    var li=[].slice.call(b.list.querySelectorAll('[role=option]')); if(b.list.hidden||!li.length) return;
    b.on=(b.on+d+li.length+(b.on<0&&d<0?1:0))%li.length;
    li.forEach(function(x,i){ x.classList.toggle('is-on',i===b.on); }); li[b.on].scrollIntoView({block:'nearest'});
  }
  boxes.forEach(function(b){
    b.input.addEventListener('focus',function(){ if(isNew()) open(b); });
    b.input.addEventListener('input',function(){ if(isNew()) open(b); });
    b.input.addEventListener('keydown',function(e){
      if(!isNew()||e.isComposing) return;                     // 注音選字中的 Enter 不送出
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); move(b,e.key==='ArrowDown'?1:-1); }
      else if(e.key==='Escape'){ close(); b.input.blur(); }
      else if(e.key==='Enter'){ e.preventDefault(); var a=b.list.hidden?null:b.list.querySelector('.is-on a'); if(a) b.input.value=a.dataset.name; search(); }
    });
    b.list.addEventListener('click',function(e){ var a=e.target.closest('a'); if(a) b.input.value=a.dataset.name; });
  });
  document.querySelectorAll('.search-panel-close').forEach(function(x){ x.addEventListener('click',close); });
  // 點旁邊關閉：看「按下去」的位置，從框裡拖選文字到外面放開時才不會被當成點旁邊
  var down=null;
  document.addEventListener('pointerdown',function(e){ down=e.target; },true);
  document.addEventListener('click',function(e){ var from=down||e.target; down=null; if(isNew()&&!from.closest('.search-full,#search-web,#search-mob,.devpanel')) close(); });
  window.addEventListener('resize',function(){ if(isNew()&&current().panel.hidden) close(); });
  return {open:open,close:close,current:current};
})();
function searchUrl(k){ return '/Home/Search?key='+encodeURIComponent(k)+'&type=-1'; }
/* 以下 demo 用：現況與新版切換、點連結時顯示會連到哪 */
function isNew(){ return !document.querySelector('.hdr-fix').disabled; }
function demoWent(u){ var w=document.getElementById('went'); w.textContent='連到 '+decodeURIComponent(u); w.style.display='block'; }
function displaySearchContent(e){ if(isNew()){ newSearch.open(); newSearch.current().input.focus(); } else nowSearch.open(e); }
function closeSearchContent(){ if(isNew()) newSearch.close(); else nowSearch.close(); }
function search(){
  if(isNew()){
    var b=newSearch.current(), q=b.input.value.trim();
    if(!q){ newSearch.open(b); b.input.focus(); return; }     // 沒打字就打開搜尋，不跳警告視窗
    newSearch.close(); b.input.blur(); demoWent(searchUrl(q));
  }else{ var v=nowSearch.value(); if(v) demoWent(searchUrl(v)); else alert('請輸入關鍵字'); }
}
function demoVersion(v){
  newSearch.close(); nowSearch.reset(); jQuery('#search-input,#search-input-mob,#search-input-content').val('');
  document.querySelectorAll('.hdr-fix').forEach(function(l){ l.disabled=v==='now'; });
  nowSearch.ac(v==='now');
  document.querySelector('.top_member-wrap').style.minWidth=v==='now'?'600px':'';
  document.getElementById('went').style.display='none';
}
jQuery(function($){
  $('.sb-site-container,#search-content').on('click',function(e){ if(!isNew()&&!$(e.target).closest('#search-mob').length) nowSearch.close(); });
  $(document).on('keypress',function(e){ if(!isNew()&&e.which===13&&/^search-input/.test(e.target.id)) search(); });
  $(document).on('click','.search-full a,.search-panel a,#search-content a',function(e){ e.preventDefault(); demoWent(this.getAttribute('href')); });
});
