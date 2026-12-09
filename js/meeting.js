// ================================================================
// FAMILY MEETING (Dec 2026). Monday evening, on the wall tablet, one step at
// a time. Agenda: 1 review last week, 2 plan the week (goals for everyone),
// 3 family calendar, 4 kids' money, 5 actions & a positive focus.
// Each meeting is saved, so next week's review starts from what was agreed.
// Tables: bravochore_family_meetings (one per week), bravochore_goals.
// ================================================================
let fmMeetings=[],fmGoals=[],fmLoadedAt=0,fmStep=0,fmAdded=[];
const FM_STEPS=[
  {t:'Family meeting',i:'👨‍👩‍👧'},
  {t:'Review last week',i:'📋'},
  {t:'Plan the week',i:'🎯'},
  {t:'Family calendar',i:'📅'},
  {t:'Money check-in',i:'💰'},
  {t:'Actions & focus',i:'✅'}];

function fmWs(){return kjWeekStart(tdStr());}
function fmLastWs(){return kjAddDays(fmWs(),-7);}
function fmPeople(){return people.filter(p=>p.on_tablet&&p.kind!=='other');}
function fmThis(){return fmMeetings.find(m=>m.week_start===fmWs())||null;}
function fmLast(){return fmMeetings.find(m=>m.week_start===fmLastWs())||null;}
function fmGoalsFor(ws,code){return fmGoals.filter(g=>g.week_start===ws&&(!code||g.person===code));}

async function fmLoad(force){
  if(!force&&Date.now()-fmLoadedAt<5*60*1000)return;
  const from=kjAddDays(fmWs(),-7);
  try{
    const [m,g]=await Promise.all([api('bravochore_family_meetings','GET',null,`?week_start=gte.${from}`),
      api('bravochore_goals','GET',null,`?week_start=gte.${from}&order=id`)]);
    fmMeetings=m||[];fmGoals=g||[];fmLoadedAt=Date.now();
  }catch(_e){}
}
async function fmSaveMeeting(fields){
  const row={week_start:fmWs(),...fields};
  try{
    const r=await fetch(`${SB}/rest/v1/bravochore_family_meetings?on_conflict=household_code,week_start`,{method:'POST',
      headers:{apikey:SK,Authorization:await bcBearer(),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=representation'},
      body:JSON.stringify(row)});
    if(!r.ok)throw new Error(await r.text());
    const got=(await r.json())[0];
    fmMeetings=fmMeetings.filter(m=>m.week_start!==got.week_start).concat(got);
  }catch(_e){}
}
async function fmToggleGoal(id){
  const g=fmGoals.find(x=>x.id===id);if(!g)return;
  g.done=!g.done;
  try{await api('bravochore_goals','PATCH',{done:g.done},`?id=eq.${id}`);}catch(_e){g.done=!g.done;return;}
  if(g.done&&typeof kjYay==='function')kjYay(false);
}
async function fmAddGoal(code,title,ws){
  title=(title||'').trim();if(!title)return;
  try{const r=await api('bravochore_goals','POST',{week_start:ws||fmWs(),person:code,title});if(r&&r[0])fmGoals.push(r[0]);}catch(_e){}
}
async function fmDelGoal(id){
  try{await api('bravochore_goals','DELETE',null,`?id=eq.${id}`);fmGoals=fmGoals.filter(g=>g.id!==id);}catch(_e){}
}
function fmFace(p,sm){return `<span class="hh-face-av${sm?' sm':''}" style="background:${p.bg};color:${p.color}">${hhEsc(p.avatar||p.code)}</span>`;}
function fmWeekLabel(ws){return new Date(ws+'T00:00:00').toLocaleDateString('en-AU',{day:'numeric',month:'short'});}

// ---------------------------------------------------------------- the meeting
async function fmOpen(step){
  let w=document.getElementById('fm-wrap');
  if(!w){w=document.createElement('div');w.id='fm-wrap';document.body.appendChild(w);}
  w.innerHTML='<div class="fm-loading">Getting everything ready…</div>';w.style.display='flex';
  await Promise.all([fmLoad(true),
    typeof kjLoad==='function'?kjLoad(true).catch(()=>{}):0,
    typeof kbLoad==='function'?kbLoad(true).catch(()=>{}):0,
    typeof calLoad==='function'?calLoad(true).catch(()=>{}):0,
    typeof memEnsureLoaded==='function'?memEnsureLoaded().catch(()=>{}):0,
    typeof loadEvents==='function'?loadEvents().catch(()=>{}):0]);
  fmStep=step||0;fmAdded=[];fmRender();
}
function fmClose(){fmSaveText();const w=document.getElementById('fm-wrap');if(w)w.remove();}
// Save whatever text boxes are on screen (wins, challenges, focus).
function fmSaveText(){
  const w=document.getElementById('fm-wrap');if(!w)return;
  const f={};['wins','challenges','focus'].forEach(k=>{const el=w.querySelector('#fm-'+k);if(el)f[k]=el.value.trim()||null;});
  const cur=fmThis()||{};
  if(Object.keys(f).some(k=>(f[k]||null)!==(cur[k]||null)))fmSaveMeeting(f);
}
function fmGo(n){fmSaveText();fmStep=Math.max(0,Math.min(FM_STEPS.length-1,n));fmRender();
  const b=document.querySelector('#fm-wrap .fm-body');if(b)b.scrollTop=0;}

function fmRender(){
  const w=document.getElementById('fm-wrap');if(!w)return;
  const s=FM_STEPS[fmStep],last=fmStep===FM_STEPS.length-1;
  w.innerHTML=`<div class="fm">
    <div class="fm-top">
      <div class="fm-dots">${FM_STEPS.map((x,i)=>i?`<button class="fm-dot ${i===fmStep?'on':i<fmStep?'past':''}" data-go="${i}" aria-label="${x.t}">${i}</button>`:'').join('')}</div>
      <button class="fm-x" data-close>Close</button></div>
    <div class="fm-head"><span class="fm-hi">${s.i}</span><div><div class="fm-title">${fmStep?fmStep+'. ':''}${s.t}</div>
      <div class="fm-sub">Week of Monday ${fmWeekLabel(fmWs())}</div></div></div>
    <div class="fm-body">${[fmIntro,fmReview,fmPlan,fmCal,fmMoney,fmActions][fmStep]()}</div>
    <div class="fm-foot">${fmStep?`<button class="fm-btn ghost" data-go="${fmStep-1}">← Back</button>`:'<span></span>'}
      ${last?'<button class="fm-btn go" data-finish>Finish meeting 🎉</button>':`<button class="fm-btn go" data-go="${fmStep+1}">${fmStep?'Next: '+FM_STEPS[fmStep+1].t+' →':"Let's go →"}</button>`}</div>
  </div>`;
  w.querySelector('[data-close]').onclick=fmClose;
  w.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>fmGo(+b.dataset.go));
  const fin=w.querySelector('[data-finish]');if(fin)fin.onclick=fmFinish;
  [fmIntroBind,fmReviewBind,fmPlanBind,fmCalBind,fmMoneyBind,fmActionsBind][fmStep](w);
}

// 0 -------------------------------------------------------------- intro
function fmIntro(){
  const held=fmThis();
  return `<div class="fm-intro">
    ${held&&held.focus?`<div class="fm-note">Already started this week. Focus so far: <b>${hhEsc(held.focus)}</b></div>`:''}
    <ol class="fm-agenda">${FM_STEPS.slice(1).map((x,i)=>`<li><button data-go="${i+1}"><span>${x.i}</span>${x.t}</button></li>`).join('')}</ol>
    <div class="fm-faces">${fmPeople().map(p=>`<div class="fm-face">${fmFace(p)}<span>${hhEsc(p.name)}</span></div>`).join('')}</div>
  </div>`;
}
function fmIntroBind(){}

// 1 -------------------------------------------------------------- review
function fmKidWeek(code,ws){
  let all=0,done=0;
  for(let i=0;i<7;i++){const d=kjAddDays(ws,i);if(d>=tdStr())break;const s=kjSummary(code,d);all+=s.all;done+=s.allDone;}
  return {pct:all?Math.round(done/all*100):0,all,done};
}
function fmReview(){
  const lws=fmLastWs(),lend=kjAddDays(lws,6),prev=fmLast();
  const kids=typeof kjKids==='function'?kjKids():[];
  const mems=(typeof memDone!=='undefined'?memDone:[]).filter(d=>d.done_on&&d.done_on>=lws&&d.done_on<=lend)
    .map(d=>(memItems.find(m=>m.id===d.memory_id)||{}).name).filter(Boolean);
  const evs=(typeof events!=='undefined'?events:[]).filter(e=>e.completed_at&&e.completed_at.slice(0,10)>=lws&&e.completed_at.slice(0,10)<=lend).map(e=>e.title);
  const lg=fmGoalsFor(lws);
  return `
    ${prev&&prev.focus?`<div class="fm-note">Last week's focus: <b>${hhEsc(prev.focus)}</b></div>`:''}
    <div class="fm-sec">Kids' jobs</div>
    <div class="fm-kids">${kids.map(k=>{const r=fmKidWeek(k.code,lws),wk=typeof kbWeek==='function'?kbWeek(k.code,lws):null;
      return `<div class="fm-kid">${fmFace(k)}<div><b>${hhEsc(k.name)}</b><div class="fm-big">${r.pct}%</div>
        <div class="fm-sm">${r.done}/${r.all} jobs${wk?` · ${kjMoney(wk.total)}${wk.streak?' · 🔥 streak':''}`:''}</div></div></div>`;}).join('')}</div>
    <div class="fm-sec">Last week's goals</div>
    ${lg.length?`<div class="fm-goals">${lg.map(g=>{const p=people.find(x=>x.code===g.person)||{name:g.person,code:g.person};
      return `<button class="fm-goal ${g.done?'done':''}" data-tg="${g.id}">${fmFace(p,1)}<span>${hhEsc(g.title)}</span><i>${g.done?'✓':'○'}</i></button>`;}).join('')}</div>`
      :'<div class="fm-sm">No goals set last week.</div>'}
    ${mems.length||evs.length?`<div class="fm-sec">We did</div><div class="fm-chips">${mems.map(n=>`<span class="fm-chip">🖼️ ${hhEsc(n)}</span>`).join('')}${evs.map(n=>`<span class="fm-chip">🎉 ${hhEsc(n)}</span>`).join('')}</div>`:''}
    <div class="fm-two">
      <label class="fm-field"><span>🌟 Wins to celebrate</span><textarea id="fm-wins" rows="3" placeholder="What went well?">${hhEsc((fmThis()||{}).wins||'')}</textarea></label>
      <label class="fm-field"><span>🧗 Challenges</span><textarea id="fm-challenges" rows="3" placeholder="What was hard? What would help?">${hhEsc((fmThis()||{}).challenges||'')}</textarea></label>
    </div>
    <button class="fm-btn party" data-party>🎉 Celebrate the wins</button>`;
}
function fmReviewBind(w){
  w.querySelectorAll('[data-tg]').forEach(b=>b.onclick=async()=>{await fmToggleGoal(+b.dataset.tg);fmSaveText();fmRender();});
  w.querySelector('[data-party]').onclick=()=>{if(typeof kjYay==='function')kjYay(true,'Well done, team!');};
}

// 2 -------------------------------------------------------------- plan
function fmPlan(){
  const ws=fmWs(),lws=fmLastWs();
  const carry=fmGoalsFor(lws).filter(g=>!g.done&&!fmGoalsFor(ws,g.person).some(x=>x.title===g.title));
  return `<div class="fm-sm" style="margin-bottom:10px">One or two each. Fitness, health, habits, school, helping out: anything you'll do this week.</div>
    ${carry.length?`<button class="fm-btn ghost" data-carry style="margin-bottom:12px">↪ Carry over ${carry.length} unfinished from last week</button>`:''}
    <div class="fm-plan">${fmPeople().map(p=>{const gs=fmGoalsFor(ws,p.code);
      return `<div class="fm-person">${fmFace(p)}<div class="fm-pb"><b>${hhEsc(p.name)}</b>
        <div class="fm-pg">${gs.map(g=>`<span class="fm-chip">${hhEsc(g.title)}<button data-del="${g.id}" aria-label="Remove">×</button></span>`).join('')}</div>
        ${gs.length<3?`<form class="fm-add" data-p="${p.code}"><input placeholder="${p.kind==='child'?'e.g. read 3 chapters':'e.g. walk 3 times'}" aria-label="Goal for ${hhEsc(p.name)}"><button>Add</button></form>`:''}
      </div></div>`;}).join('')}</div>`;
}
function fmPlanBind(w){
  w.querySelectorAll('form[data-p]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const i=f.querySelector('input');const v=i.value;i.value='';
    await fmAddGoal(f.dataset.p,v);fmRender();setTimeout(()=>document.querySelector(`#fm-wrap form[data-p="${f.dataset.p}"] input`)?.focus(),30);});
  w.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{await fmDelGoal(+b.dataset.del);fmRender();});
  const c=w.querySelector('[data-carry]');
  if(c)c.onclick=async()=>{const ws=fmWs();
    for(const g of fmGoalsFor(fmLastWs()).filter(g=>!g.done&&!fmGoalsFor(ws,g.person).some(x=>x.title===g.title)))await fmAddGoal(g.person,g.title,ws);
    fmRender();};
}

// 3 -------------------------------------------------------------- calendar
function fmCal(){
  const t=tdStr();
  const days=[0,1,2,3,4,5,6].map(i=>kjAddDays(t,i));
  return `<div class="fm-cal">${days.map(d=>{const items=typeof calItems==='function'?calItems(d):[];
      return `<div class="fm-day"><div class="fm-day-h">${d===t?'Today':d===days[1]?'Tomorrow':KJ_DOW_LONG[kjDowOf(d)]} <span>${fmWeekLabel(d)}</span></div>
        ${items.map(x=>`<div class="fm-item"><span>${hhEsc(x.icon||'•')}</span>${hhEsc(x.title)}${x.time?` <i>${calFmtTime(x.time)}</i>`:''}</div>`).join('')||'<div class="fm-item none">Nothing on yet</div>'}</div>`;}).join('')}</div>
    <form class="fm-add wide" id="fm-qa"><input placeholder="Add something: 'Nan for tea Saturday', 'swimming Thursday 4pm'"><button>Add</button></form>
    <div id="cal-draft"></div>`;
}
function fmCalBind(w){
  const f=w.querySelector('#fm-qa');
  f.onsubmit=async e=>{e.preventDefault();const i=f.querySelector('input');const v=i.value.trim();if(!v)return;
    await calQuickAdd(v);i.value='';
    // When the draft is added (or dismissed), redraw the week.
    const box=document.getElementById('cal-draft');
    const save=box&&box.querySelector('#cd-save');
    if(save)save.addEventListener('click',()=>setTimeout(async()=>{try{await calLoad(true);}catch(_e){}if(fmStep===3)fmRender();},900));
  };
}

// 4 -------------------------------------------------------------- money
function fmMoney(){
  const kids=typeof kjKids==='function'?kjKids():[];
  if(typeof kbWeek!=='function')return '<div class="fm-sm">Bank not loaded.</div>';
  return `<div class="fm-kids col">${kids.map(k=>{const wk=kbWeek(k.code,fmLastWs()),goal=(kbGoals||[]).find(g=>g.kid===k.code);
    const save=kbJar(k.code,'save');
    return `<div class="fm-money">
      <div class="fm-mh">${fmFace(k)}<b>${hhEsc(k.name)}</b><span class="fm-paid ${wk.paid?'ok':'no'}">${wk.paid?'✓ Paid Sunday':'Not paid yet'}</span></div>
      <div class="fm-sm">Last week earned <b>${kjMoney(wk.total)}</b>${wk.capHit?' (hit the cap)':''}${wk.streak?` · 🔥 streak bonus ${kjMoney(wk.streak)}`:''}${wk.teamWeek?` · 🤝 team bonus ${kjMoney(wk.teamWeek)}`:''}</div>
      <div class="fm-jars">${KB_JARS.map(j=>`<div class="fm-jar"><span>${j.icon}</span><b>${kjMoney(kbJar(k.code,j.k))}</b><i>${j.name}</i></div>`).join('')}</div>
      ${goal?`<div class="fm-sm">${hhEsc(goal.icon||'🎯')} Saving for <b>${hhEsc(goal.title)}</b>: ${kjMoney(save)} of ${kjMoney(goal.amount)}
        <div class="km-bar" style="margin-top:4px"><div style="width:${Math.min(100,Math.round(save/Math.max(1,goal.amount)*100))}%"></div></div></div>`:''}
      ${!wk.paid&&wk.weekDone?`<button class="fm-btn ghost" data-pay="${k.code}">Do payday now</button>`:''}
    </div>`;}).join('')}</div>
    <div class="fm-sm" style="margin-top:12px">Talk about: what did you spend on? What are you saving for? Who will we give to?</div>`;
}
function fmMoneyBind(w){
  w.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{fmClose();if(typeof kjOpenKid==='function'){kjKidTab='bank';kjOpenKid(b.dataset.pay);}});
}

// 5 -------------------------------------------------------------- actions & focus
function fmActions(){
  const adults=people.filter(p=>p.kind==='adult'&&p.on_tablet);
  const owners=[...adults.map(p=>({c:p.code,n:p.name})),{c:'BW+BJ',n:'Both'}];
  return `<div class="fm-sm" style="margin-bottom:8px">Anything agreed tonight becomes a task with an owner.</div>
    <form class="fm-add wide" id="fm-task"><input placeholder="e.g. Book the car service"><select aria-label="Who">${owners.map(o=>`<option value="${o.c}">${hhEsc(o.n)}</option>`).join('')}</select><button>Add</button></form>
    ${fmAdded.length?`<div class="fm-chips" style="margin-top:8px">${fmAdded.map(t=>`<span class="fm-chip">✅ ${hhEsc(t.title)} · ${hhEsc(t.owner)}</span>`).join('')}</div>`:''}
    <label class="fm-field" style="margin-top:18px"><span>☀️ Our positive focus this week</span>
      <input id="fm-focus" value="${hhEsc((fmThis()||{}).focus||'')}" placeholder="e.g. Kind words at the table"></label>
    <div class="fm-sm">It shows on the wall all week.</div>`;
}
function fmActionsBind(w){
  const f=w.querySelector('#fm-task');
  f.onsubmit=async e=>{e.preventDefault();const title=f.querySelector('input').value.trim();if(!title)return;
    const owner=f.querySelector('select').value;
    const nid=Date.now()+Math.floor(Math.random()*1000);
    const nt={id:nid,title,owner,due:null,time_hours:0,bucket:'Indoor',notes:'From the family meeting',done:false,
      sort_order:(tasks||[]).length+1,photo_urls:[],task_code:typeof getNextCode==='function'?getNextCode():null,event_id:null};
    try{await api('bravochore_tasks','POST',[nt]);tasks.push(nt);fmAdded.push(nt);}catch(_e){kjBanner('😕',"Didn't save. Try again.",'bad');return;}
    fmSaveText();fmRender();};
}
async function fmFinish(){
  const w=document.getElementById('fm-wrap');
  const focus=w.querySelector('#fm-focus')?.value.trim()||null;
  await fmSaveMeeting({focus,finished_at:new Date().toISOString()});
  if(typeof kjYay==='function')kjYay(true,'Great meeting, team!');
  setTimeout(fmClose,600);
}

// ---------------------------------------------------------------- on the wall
// This week's focus and everyone's goals (tap to tick).
function fmWallHtml(){
  const ws=fmWs(),m=fmThis(),gs=fmGoalsFor(ws);
  if(!m&&!gs.length)return '';
  return `<div class="wall-goals">
    ${m&&m.focus?`<div class="wall-focus">☀️ ${hhEsc(m.focus)}</div>`:''}
    ${gs.length?`<div class="wall-gl">${gs.map(g=>{const p=people.find(x=>x.code===g.person)||{code:g.person};
      return `<button class="wall-g ${g.done?'done':''}" data-wg="${g.id}">${fmFace(p,1)}<span>${hhEsc(g.title)}</span><i>${g.done?'✓':''}</i></button>`;}).join('')}</div>`:''}
  </div>`;
}
// Monday from 4pm until a meeting is finished for this week.
function fmDue(){const n=new Date();return n.getDay()===1&&n.getHours()>=16&&!(fmThis()&&fmThis().finished_at);}
