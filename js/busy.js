// ================================================================
// BUSY FEEDBACK (Dec 2026). The app talks to the database and Blackbird a lot,
// and on a slow connection a tap looked like it did nothing. Every request to
// Supabase or Blackbird is counted here:
//  - after 250ms a thin animated bar runs across the top of the screen;
//  - the button that started it dims and shows a small spinner until done;
//  - anything still going after 3s shows "Still working…" so nobody re-taps.
// Loaded first, before any other script makes a request.
// ================================================================
(function(){
  let pending=0,barTimer=null,slowTimer=null,lastBtn=null,lastBtnAt=0;
  const busyBtns=new Set();
  function bar(){let b=document.getElementById('bc-busy');
    if(!b){b=document.createElement('div');b.id='bc-busy';b.innerHTML='<i></i>';document.body.appendChild(b);}return b;}
  function slow(){let s=document.getElementById('bc-slow');
    if(!s){s=document.createElement('div');s.id='bc-slow';s.textContent='Still working…';document.body.appendChild(s);}return s;}
  function start(){
    pending++;
    if(pending===1){
      clearTimeout(barTimer);barTimer=setTimeout(()=>{if(pending)bar().classList.add('on');},250);
      clearTimeout(slowTimer);slowTimer=setTimeout(()=>{if(pending)slow().classList.add('on');},3000);
    }
    // The button tapped just before this request is the one that's waiting.
    if(lastBtn&&Date.now()-lastBtnAt<600&&document.body.contains(lastBtn)){lastBtn.classList.add('bc-busy-btn');busyBtns.add(lastBtn);}
  }
  function done(){
    pending=Math.max(0,pending-1);
    if(!pending){
      clearTimeout(barTimer);clearTimeout(slowTimer);
      const b=document.getElementById('bc-busy');if(b)b.classList.remove('on');
      const s=document.getElementById('bc-slow');if(s)s.classList.remove('on');
      busyBtns.forEach(x=>x.classList.remove('bc-busy-btn'));busyBtns.clear();
    }
  }
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,.btn-ok,.qa-btn,.filter-chip,[onclick]');
    if(b){lastBtn=b;lastBtnAt=Date.now();}},true);
  const watch=u=>/supabase\.co\/(rest|functions|storage)\//.test(u)&&!/kid_timers\?day=gte|version\.txt/.test(u);
  const f0=window.fetch.bind(window);
  window.fetch=function(input,init){
    const u=typeof input==='string'?input:(input&&input.url)||'';
    // Background polls (the wall's timer check) don't count as "busy".
    if(!watch(u)||(init&&init.bcQuiet))return f0(input,init);
    start();
    return f0(input,init).finally(done);
  };
})();
