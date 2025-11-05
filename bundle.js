(function(){
'use strict';
// Theme
const THEME_KEY="dj_theme";
function setTheme(t){document.documentElement.setAttribute("data-theme",t);localStorage.setItem(THEME_KEY,t);}
function inferTheme(){const d=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;if(d)return"night";const h=new Date().getHours();return(h>=7&&h<=18)?"day":"night";}
setTheme(localStorage.getItem(THEME_KEY)||inferTheme());
const themeBtn=document.getElementById("theme-toggle"); if(themeBtn) themeBtn.onclick=()=>{const cur=document.documentElement.getAttribute("data-theme")||"day"; setTheme(cur==="night"?"day":"night");};

// Quotes
const QUOTES=["Small steps every day add up.","You do not have to be perfect to begin.","You have survived 100 percent of your worst days.","Progress, not perfection.","One more rep, one more page, one more try.","Your future self is watching; make him proud.","Discipline is choosing what you want most over what you want now.","Little by little becomes a lot.","Rest is productive when it keeps you consistent.","Win the morning, win the day.","The obstacle is the way.","You are allowed to take up space.","Energy flows where attention goes.","Be where your feet are.","Done is better than perfect.","Stack tiny wins.","You become what you repeat.","Start messy.","Failure is data, not identity.","Breathe in patience, breathe out doubt."];
const QIDX="dj_q_idx", QTS="dj_q_ts"; function setQuote(i){const el=document.getElementById("quote"); if(!el) return; const idx=((i%QUOTES.length)+QUOTES.length)%QUOTES.length; el.textContent=QUOTES[idx]; localStorage.setItem(QIDX,String(idx)); localStorage.setItem(QTS,String(Date.now()));}
(function(){const last=Number(localStorage.getItem(QTS)||0), idx=Number(localStorage.getItem(QIDX)||0); const day=86400000; if(Date.now()-last>day) setQuote(idx+1); else setQuote(idx);})();

// Router
function $(id){return document.getElementById(id);}
const V={landing:$("view-landing"),home:$("view-home"),new:$("view-new"),about:$("view-about")};
function show(which){Object.values(V).forEach(v=>v&&v.classList.add("hidden")); if(V[which]) V[which].classList.remove("hidden"); location.hash="#/"+which;}
function route(){const h=location.hash.replace(/^#\//,""); if(V[h]) show(h); else show("landing");}
window.addEventListener("hashchange",route);
const map={'tab-landing':'landing','tab-home':'home','tab-new':'new','tab-about':'about','cta-new':'new','cta-entries':'home','title-link':'landing'};
Object.keys(map).forEach(id=>{const el=$(id); if(el) el.addEventListener("click",()=>show(map[id]));});
route();

// Analysis (lightweight)
const BOOST={"not":-0.5,"never":-0.5,"no":-0.2};
const POS=["happy","laugh","love","kiss","win","sunny","peace","safe","calm","joy","excited","proud","gentle","warm"];
const NEG=["fear","afraid","scared","chase","monster","die","doom","panic","scream","nightmare","angry","rage","yell","fight","furious","mad","cry","alone","loss","breakup","funeral","grief","tears","anxious","worry","stress"];
function sentiment(text){const t=text.toLowerCase(); const words=t.match(/[a-z']{2,}/g)||[]; let score=0; for(const w of words){ if(POS.includes(w)) score+=1; if(NEG.includes(w)) score-=1; if(BOOST[w]) score+=BOOST[w]; } return Math.max(-1,Math.min(1,score/Math.max(1,words.length/12)));}
function emotionPrimary(text){const EMO={fear:["fear","afraid","scared","chase","monster","die","doom","panic","scream","nightmare"],anger:["angry","rage","yell","fight","furious","mad"],sad:["cry","alone","loss","breakup","funeral","grief","tears"],joy:["happy","laugh","love","kiss","win","sunny","peace","safe","calm","joy","excited","proud"]}; const t=text.toLowerCase(); const counts={fear:0,anger:0,sad:0,joy:0}; for(const k in EMO){ for(const w of EMO[k]) counts[k]+=(t.split(w).length-1);} let best="neutral",b=0; for(const k in counts){ if(counts[k]>b){b=counts[k]; best=k;} } return best; }
function nightmareIndex(text,sent){const t=text; const fear=(t.toLowerCase().match(/fear|afraid|scared|chase|monster|die|doom|panic|scream|nightmare/g)||[]).length; const ex=(t.match(/!/g)||[]).length; const caps=(t.match(/[A-Z]/g)||[]).length; const len=Math.max(t.length,1); const c=caps/len; const neg=Math.max(0,-sent); const raw=40*neg+10*fear+5*ex+30*c; return Math.max(0,Math.min(100,Math.round(raw)));}

// IndexedDB
const DB_NAME="dreams_pages_db"; const DB_VER=1; let db;
function openDB(){return new Promise((res,rej)=>{const req=indexedDB.open(DB_NAME,DB_VER); req.onupgradeneeded=e=>{const d=e.target.result; const store=d.createObjectStore("entries",{keyPath:"id",autoIncrement:true}); store.createIndex("dt","dt");}; req.onsuccess=e=>{db=e.target.result; res();}; req.onerror=e=>rej(e);});}
function addEntry(entry){return new Promise((res,rej)=>{const tx=db.transaction("entries","readwrite"); tx.objectStore("entries").add(entry).onsuccess=()=>res(); tx.onerror=e=>rej(e);});}
function listEntries(){return new Promise((res,rej)=>{const tx=db.transaction("entries","readonly"); const req=tx.objectStore("entries").getAll(); req.onsuccess=()=>res(req.result.sort((a,b)=>b.dt.localeCompare(a.dt))); req.onerror=e=>rej(e);});}

// Render
const cards=$("cards");
function escapeHtml(s){return (s||"").replace(/[&<>\"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',\"'\":'&#39;'}[m]));}
function cardHTML(e){return `<li class="card" data-id="${e.id}"><h3>${escapeHtml(e.title)}</h3><p class="muted">${e.dt}</p><p>Nightmare index: <strong>${e.nightmare_index}</strong>, Sentiment: ${e.sentiment.toFixed(2)}, Emotion: ${e.emotion_primary}</p>${e.tags?`<p class="tags">${escapeHtml(e.tags)}</p>`:''}<p class="muted">Screen last hr: ${e.screen_min_last_hr||0} min, Caffeine: ${e.caffeine_mg||0} mg, Stress: ${e.stress_1_5||0}/5</p></li>`;}
function renderList(list){cards.innerHTML=list.map(cardHTML).join(""); [...cards.querySelectorAll(".card")].forEach(li=> li.addEventListener("click",()=> openDetail(list.find(x=> x.id==li.dataset.id))));}
function openDetail(e){const dlg=$("detail"); $("d-title").textContent=e.title; $("d-dt").textContent=e.dt; $("d-text").textContent=e.text; $("d-tags").textContent=e.tags||""; $("d-sent").textContent=e.sentiment.toFixed(2); $("d-emotion").textContent=e.emotion_primary; $("d-ni").textContent=e.nightmare_index; $("d-screen").textContent=e.screen_min_last_hr||0; $("d-caff").textContent=e.caffeine_mg||0; $("d-meal").textContent=e.last_meal_min_before_sleep||0; $("d-work").textContent=e.workout_min||0; $("d-stress").textContent=e.stress_1_5||0; $("d-lucid").textContent=e.lucid?"yes":"no"; const recs=[]; if(e.nightmare_index>=60&&(e.screen_min_last_hr||0)>=30) recs.push("Use grayscale and blue light filter 45 minutes before bed"); if(e.emotion_primary==="fear") recs.push("Two minute box breathing before sleep"); if(e.sentiment<=-0.3) recs.push("Write three lines about tomorrow's biggest worry, then close notebook"); if(!recs.length) recs.push("Keep routine steady tonight"); const ul=$("d-recs"); ul.innerHTML=recs.map(r=>`<li>${escapeHtml(r)}</li>`).join(""); dlg.showModal(); $("close-detail").onclick=()=>dlg.close();}

// Search
const searchForm=document.getElementById("search-form");
if(searchForm) searchForm.addEventListener("submit", async (e)=>{ e.preventDefault(); const q=($("q").value||"").toLowerCase(); const tg=($("tag").value||"").toLowerCase(); const all=await listEntries(); const filtered=all.filter(r=>{const hitQ=q?(r.title.toLowerCase().includes(q)||r.text.toLowerCase().includes(q)):true; const hitT=tg?((r.tags||"").toLowerCase().includes(tg)):true; return hitQ&&hitT;}); renderList(filtered); show("home"); });

// Export CSV
const exportBtn=$("export"); if(exportBtn) exportBtn.addEventListener("click", async ()=>{ const all=await listEntries(); const headers=["id","dt","title","text","sentiment","emotion_primary","nightmare_index","tags","lucid","caffeine_mg","last_meal_min_before_sleep","screen_min_last_hr","workout_min","stress_1_5"]; const rows=[headers.join(",")]; all.forEach((e,i)=>{ const row=[i+1,e.dt,qq(e.title),qq(e.text),e.sentiment.toFixed(3),e.emotion_primary,e.nightmare_index,qq(e.tags||""),e.lucid?1:0,e.caffeine_mg,e.last_meal_min_before_sleep,e.screen_min_last_hr,e.workout_min,e.stress_1_5].join(","); rows.push(row);}); const blob=new Blob([rows.join("\\n")],{type:"text/csv"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="dreams_export.csv"; a.click(); });
function qq(s){return `"${(s||"").replace(/"/g,'""')}"`;}

// New entry
const form=$("new-form");
if(form) form.addEventListener("submit", async (e)=>{
  e.preventDefault();
  const title=$("title").value.trim()||"Untitled";
  const text=$("text").value.trim();
  const tags=$("tags").value.trim();
  const screen=parseInt($("screen").value||"0",10);
  const caffeine=parseInt($("caffeine").value||"0",10);
  const meal=parseInt($("meal").value||"0",10);
  const workout=parseInt($("workout").value||"0",10);
  const stress=parseInt($("stress").value||"3",10);
  const lucid=$("lucid").checked;
  const sent=sentiment(text);
  const emo=emotionPrimary(text);
  const ni=nightmareIndex(text,sent);
  const entry={dt:new Date().toISOString().slice(0,16),title,text,tags,sentiment:sent,emotion_primary:emo,nightmare_index:ni,caffeine_mg:caffeine,last_meal_min_before_sleep:meal,screen_min_last_hr:screen,workout_min:workout,stress_1_5:stress,lucid};
  await addEntry(entry);
  await refresh();
  show("home");
  e.target.reset();
});

async function refresh(){const all=await listEntries(); renderList(all);}
openDB().then(refresh);
})();