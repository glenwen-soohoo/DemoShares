/* demo 共用：頁首位置、回頂端、情境面板。工程不用抄 */
(function(){
  // 嵌在對照頁裡時不顯示捲軸
  if(/[?&]embed=1/.test(location.search)){ var es=document.createElement('style'); es.textContent='*{scrollbar-width:none!important}'; document.head.appendChild(es); }

  // 頁首右側會員區的位置（layoutbase.js 開頭那段）
  function placeHeaderTop(){
    var el=document.getElementById('header-top'); if(!el) return;
    var c=[].filter.call(document.querySelectorAll('.container:not(#search-plus)'),function(e){ return getComputedStyle(e).display!=='none'; })[0];
    var cs=c?getComputedStyle(c):null;
    var from=+(new URLSearchParams(location.search).get('from')||0), W=from?from-15:document.documentElement.clientWidth;
    var cw=from>=1200?1050:c?c.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight):0;
    el.style.right=(c?(W-6-cw)/2:40)+'px';
  }
  if(!window.DEMO_KEEP_HEADER){ placeHeaderTop(); window.addEventListener('load',placeHeaderTop); if(!window.DEMO_HEADER_ONCE) window.addEventListener('resize',placeHeaderTop); }
  var top=document.getElementById('All-Page-BackTop');
  if(top) top.addEventListener('click',function(){ window.scrollTo({top:0,behavior:'smooth'}); });

  // 情境面板：rows=[{key,label,options:[[值,字]…]}|{action,label}]；切換後呼叫 onChange(state,key)
  window.demoPanel=function(rows,state,onChange){
    var q=new URLSearchParams(location.search);
    rows.forEach(function(r){ if(r.key&&q.has(r.key)&&r.options.some(function(o){return String(o[0])===q.get(r.key);})) state[r.key]=q.get(r.key); });
    var box=document.createElement('div'); box.className='devpanel';
    box.innerHTML='<div class="devpanel-hd"><span>情境切換</span><button type="button" id="devToggle">收合</button></div><div class="devpanel-bd"></div>';
    var bd=box.querySelector('.devpanel-bd');
    rows.forEach(function(r){
      var d=document.createElement('div'); d.className='devrow';
      if(r.action){ var b=document.createElement('button'); b.type='button'; b.className='devact'; b.textContent=r.label; b.addEventListener('click',r.action); d.appendChild(b); }
      else{
        d.innerHTML='<label>'+r.label+'</label><div class="devseg" data-key="'+r.key+'"></div>';
        r.options.forEach(function(o){
          var b=document.createElement('button'); b.type='button'; b.textContent=o[1]; b.dataset.v=o[0];
          b.addEventListener('click',function(){ state[r.key]=String(o[0]); sync(); onChange(state,r.key); });
          d.lastChild.appendChild(b);
        });
      }
      bd.appendChild(d);
    });
    function sync(){ box.querySelectorAll('.devseg').forEach(function(s){ s.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b.dataset.v===String(state[s.dataset.key])); }); }); }
    function fold(c){ box.classList.toggle('collapsed',c); box.querySelector('#devToggle').textContent=c?'展開':'收合'; }
    box.querySelector('#devToggle').addEventListener('click',function(){ fold(!box.classList.contains('collapsed')); });
    document.body.appendChild(box); sync();
    if(window.innerWidth<768) fold(true);
    if(q.get('embed')==='1') box.style.display='none';
    return {sync:sync,fold:fold};
  };
})();
