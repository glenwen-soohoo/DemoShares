/* demo 用：照正式站 initialPopWindow()（layoutbase.js）的順序把彈窗打開，並切換現況與新版 */
(function(){
  var P='https://fruitbox.blob.core.windows.net/pagematerials/shared/popup/', BABY=!!window.POP_BABY;
  var ADS={
    porridge:{pc:'PC_20261228150414.jpg',mb:'MB_20261228150415.jpg',color:'#F58787',link:'領券折200'},
    berry:{pc:'PC_20261217171014.png',mb:'MB_20261217171022.png',color:'#4ba83b',link:'點我去活動頁面'}
  };
  var state={v:'new',btn:BABY?'3':'4',ad:BABY?'porridge':'berry'};
  var modal=document.getElementById('layout-notification-modal'), fix=document.getElementById('popup-fix');
  var all=function(s){ return [].slice.call(modal.querySelectorAll(s)); };
  var show=function(s,on){ all(s).forEach(function(e){ if(e.dataset.d===undefined) e.dataset.d=e.style.display; e.style.display=on?e.dataset.d:'none'; }); };
  var COOKIE='demo-pop-'+(BABY?'baby':'home'), embed=/[?&]embed=1/.test(location.search);

  function initialPopWindow(){
    var d=ADS[state.ad], n=+state.btn, content=modal.querySelector('.modal-content');
    content.style.margin=''; modal.style.top='';
    if(state.v==='now'&&document.body.clientWidth<960){     // 現況：這兩行新版拿掉
      content.style.margin='22% 3% 0% 0%'; modal.style.top='-58px';
    }
    modal.querySelector('#pop-web-img').src=P+d.pc;
    modal.querySelector('#pop-mob-img').src=P+d.mb;
    all('.pop-btn-cus').forEach(function(b){ if(!/redirection2/.test(b.id)) b.textContent=d.link; b.style.backgroundColor=d.color; });
    all('[id^="btn-redirection2"]').forEach(function(b){ b.textContent='看全部商品'; });
    show('.pop-btn-cus',n>=3);                               // HaveLink
    show('[id^="btn-redirection2"]',n>=4);                   // HaveLink2
    show('.pop-save-cookie',n>=2);                           // HaveTodayNotShow
    open();
  }
  function open(){
    var b=modal.querySelector('.modal-backdrop');
    if(!b){ b=document.createElement('div'); b.className='modal-backdrop fade in'; modal.prepend(b); }
    modal.style.display='block';
    if(state.v==='now') b.style.height=modal.scrollHeight+'px';
    document.body.classList.add('modal-open'); modal.offsetWidth; modal.classList.add('in');
  }
  function close(){ modal.classList.remove('in'); modal.style.display='none'; document.body.classList.remove('modal-open'); }
  modal.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(e.target===modal||e.target.classList.contains('modal-backdrop')) close();       // 點旁邊關閉
    else if(a&&a.closest('.notification-content')){
      e.preventDefault();
      if(a.classList.contains('pop-save-cookie')) sessionStorage.setItem(COOKIE,'1');   // 今日不再顯示
      close();
    }
  });
  function apply(){
    fix.disabled=state.v==='now';
    document.documentElement.dataset.v=state.v;
    initialPopWindow();
  }
  var panel=demoPanel([
    {key:'v',label:'版本',options:[['now','現況'],['new','新版']]},
    {key:'btn',label:'按鈕數量',options:BABY?[['1','1'],['2','2'],['3','3']]:[['1','1'],['2','2'],['3','3'],['4','4']]},
    {key:'ad',label:'活動圖',options:BABY?[['porridge','粥寶寶領券'],['berry','草莓季']]:[['berry','草莓季'],['porridge','粥寶寶領券']]},
    {action:function(){ sessionStorage.removeItem(COOKIE); initialPopWindow(); },label:'重新打開彈窗'}
  ],state,apply);
  if(innerWidth<1200) panel.fold(true);
  fix.disabled=state.v==='now';
  if(embed||!sessionStorage.getItem(COOKIE)) apply();
})();
