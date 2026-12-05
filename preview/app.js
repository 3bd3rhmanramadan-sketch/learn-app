import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

// ===== الوضع الليلي / النهاري (بيتحفظ على نفس الجهاز) =====
// كل ألوان المنصة بقت متغيرات في style.css — هنا بس القواعد اللي مش ألوان.
const THEME_CSS = `html[data-theme="dark"] summary{cursor:pointer}
.theme-fab{position:fixed;bottom:12px;left:12px;z-index:5;border-radius:99px;padding:8px 12px;font-size:1.1em}`;

// ===== زخرفة خفيفة: رسومات شفافة وتأثيرات بسيطة (CSS و SVG جوه الكود، من غير ملفات خارجية) =====
const patternSvg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
<circle cx="40" cy="40" r="14"/><ellipse cx="40" cy="40" rx="26" ry="9" transform="rotate(30 40 40)"/><ellipse cx="40" cy="40" rx="26" ry="9" transform="rotate(-30 40 40)"/>
<path d="M150 30v26M137 43h26"/><path d="M200 40l18 30h-36z"/>
<text x="30" y="150" font-size="34" font-family="serif" fill="${c}" stroke="none">π</text><text x="110" y="130" font-size="30" font-family="serif" fill="${c}" stroke="none">Σ</text>
<path d="M170 120h46v34h-46z M193 120v34"/><path d="M60 200a22 22 0 0 1 44 0z"/><circle cx="150" cy="200" r="3"/><circle cx="170" cy="190" r="3"/><circle cx="190" cy="205" r="3"/>
<path d="M20 100h20l6-12 8 24 6-12h20"/></svg>`;
const patLight = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(patternSvg("#14243d")) + "\")";
const patDark = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(patternSvg("#ffffff")) + "\")";
const patWarm = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(patternSvg("#5a3b1f")) + "\")";
const POLISH_CSS = `
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:var(--pattern-image);background-size:240px 240px;opacity:var(--pattern-opacity)}
header{background:linear-gradient(135deg,var(--header-a),var(--header-b))}
.card{transition:box-shadow .2s ease,transform .2s ease;animation:cardin .35s ease both}
@media (hover:hover){.card:hover{box-shadow:0 6px 16px rgba(0,0,0,.14);transform:translateY(-2px)}}
button{transition:transform .12s ease,box-shadow .12s ease,filter .12s ease;box-shadow:0 1px 2px rgba(0,0,0,.15)}
button:hover{filter:brightness(1.06)}
button:active{transform:scale(.97)}
.bar>div{background:linear-gradient(90deg,var(--bar-from),var(--bar-to));transition:width .5s ease}
.login-art{display:block;margin:0 auto 6px;width:72px;height:72px;opacity:.9}
.hero-strip{height:4px;border-radius:4px;background:linear-gradient(90deg,var(--hero-1),var(--hero-2),var(--hero-3));margin:-4px 0 10px}
@keyframes cardin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.card,button,.bar>div{animation:none!important;transition:none!important}}
@media (max-width:480px){body::before{background-size:180px 180px}}
`;
const themeStyle = document.createElement("style");
themeStyle.textContent = THEME_CSS + POLISH_CSS +
  `:root{--pattern-image:${patLight}}
html[data-theme="dark"],html[data-theme="deep"]{--pattern-image:${patDark}}
html[data-theme="warm"]{--pattern-image:${patWarm}}`;
document.head.appendChild(themeStyle);
const getTheme = () => { try { return localStorage.getItem("theme") || "light"; } catch (e) { return "light"; } };
const applyTheme = (t) => { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("theme", t); } catch (e) {} };
// معاينة ثيم من غير ما يتغير الافتراضي: ?theme=clean | deep | warm
const previewTheme = new URLSearchParams(location.search).get("theme");
if (previewTheme) document.documentElement.setAttribute("data-theme", previewTheme);
else applyTheme(getTheme());
const themeIcon = () => (getTheme() === "dark" ? "☀️" : "🌙");
function bindTheme(btn) {
  if (!btn) return;
  btn.onclick = () => { applyTheme(getTheme() === "dark" ? "light" : "dark"); document.querySelectorAll("[data-themebtn]").forEach((b) => { b.textContent = themeIcon(); }); };
}

const CAP_ART = `<svg class="login-art" viewBox="0 0 64 64" fill="none" stroke="#e9a23b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 24L32 10l28 14-28 14z"/><path d="M16 30v12c0 4 8 8 16 8s16-4 16-8V30"/><path d="M56 26v16"/></svg>`;

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $app = document.getElementById("app");
const state = { profile: null, tab: "home", msg: "", course: null, courseTitle: "" };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const level = (p) => Math.floor(p / 100) + 1;
const toYouTubeId = (v) => {
  v = v.trim();
  const m = v.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : null;
};
const avatarHtml = (url, name, size) => url
  ? `<img src="${esc(url)}" alt="" width="${size}" height="${size}" style="border-radius:50%;object-fit:cover;flex:0 0 auto;vertical-align:middle">`
  : `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:var(--accent);color:var(--accent-text);font-weight:bold;flex:0 0 auto;vertical-align:middle">${esc((name || "?").trim().charAt(0))}</span>`;
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : "#");
const isAdmin = () => state.profile?.role === "admin";

// ===== بنك الأخطاء: الأسئلة اللي الطالب اتقنها (محفوظة على جهازه) =====
const clearedKey = () => "mb_cleared_" + ((state.profile && state.profile.id) || "anon");
const getCleared = () => { try { return new Set(JSON.parse(localStorage.getItem(clearedKey()) || "[]")); } catch (e) { return new Set(); } };
const addCleared = (id) => { try { const s = getCleared(); s.add(id); localStorage.setItem(clearedKey(), JSON.stringify([...s])); } catch (e) {} };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function loadProfile() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { state.profile = null; return; }
  const { data } = await sb.from("profiles").select("*").eq("id", user.id).single();
  state.profile = data;
}

function render(html) { $app.innerHTML = html; }
function flash(m) { state.msg = m; }
function msgHtml() { const m = state.msg; state.msg = ""; return m ? `<div class="msg">${esc(m)}</div>` : ""; }

const TAB_ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  courses: '<path d="M4 4h6v16H4z"/><path d="M12 4h4v16h-4z"/><path d="M18 6l3 1-3 13-2-.5"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  mistakes: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  board: '<path d="M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/><path d="M12 15v4M8 20h8"/>',
  admin: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'
};
function shell(inner) {
  const p = state.profile;
  const tabs = [["home", "الرئيسية"], ["courses", "الكورسات"], ["profile", "ملفي"], ["mistakes", "بنك الأخطاء"], ["board", "المتصدرين"]];
  if (isAdmin()) tabs.push(["admin", "إدارة"]);
  const into = p ? p.points % 100 : 0;
  const hd = p ? `<div class="hd-id"><div class="hd-hello">أهلاً<b>${esc(p.name)}</b></div>
      <div class="ringwrap"><div class="ring" style="--p:${into}%"><b>${level(p.points)}</b></div><span>مستواك</span></div></div>
    <div class="hd-stats"><div><b>${p.points}</b><span>نقطة</span></div><div><b>${level(p.points)}</b><span>مستوى</span></div><div><b>${100 - into}</b><span>للمستوى الجاي</span></div></div>` : "";
  render(`<header><div class="hd-inner"><div class="hd-top"><strong dir="ltr">SAT Academy</strong>
    <nav><button id="theme" class="sec" data-themebtn title="الوضع الليلي / النهاري">${themeIcon()}</button> <button id="out" class="sec">تسجيل خروج</button></nav></div>${hd}</div></header>
    <main>${msgHtml()}${inner}</main>
    <div class="tabs">${tabs.map(([k, l]) => `<div class="t${state.tab === k || (k === "courses" && ["videos", "exams", "books"].includes(state.tab)) ? " on" : ""}" data-tab="${k}" role="button"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TAB_ICONS[k] || ""}</svg></i>${l}</div>`).join("")}</div>`);
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => go(b.dataset.tab));
  bindTheme(document.getElementById("theme"));
  document.querySelectorAll("[data-sub]").forEach((b) => b.onclick = () => go(b.dataset.sub));
  document.querySelectorAll("[data-courses]").forEach((b) => b.onclick = () => go("courses"));
  document.getElementById("out").onclick = async () => { await sb.auth.signOut(); state.profile = null; state.prevSeen = undefined; start(); };
}

async function go(tab) { stopTrackers(); state.tab = tab; await loadProfile(); (views[tab] || views.home)(); }

function authView() {
  render(`<div class="authwrap">
    <div class="authbrand">${CAP_ART}<h1>SAT Academy</h1><p>منصة تعليمية من إعداد عبدالرحمن رمضان</p></div>
    <div class="card authcard">${msgHtml()}<h2>تسجيل الدخول</h2>
      <div id="nameRow" style="display:none"><label>الاسم</label><input id="name"></div>
      <label>الإيميل</label><input id="email" type="email" dir="ltr" placeholder="name@example.com">
      <label>كلمة السر (٦ حروف على الأقل)</label><input id="pw" type="password" dir="ltr" placeholder="••••••">
      <button id="login" style="width:100%">دخول</button>
      <button id="signup" class="sec" style="width:100%;margin-top:8px">حساب جديد</button>
    </div>
    <p class="authfoot">محاضرات وملفات وامتحانات بتصحيح، وبنك أخطاء ومتصدرين.</p>
  </div><button class="sec theme-fab" id="themeA" data-themebtn>${themeIcon()}</button>`);
  bindTheme(document.getElementById("themeA"));
  const val = (id) => document.getElementById(id).value.trim();
  document.getElementById("login").onclick = async () => {
    const { error } = await sb.auth.signInWithPassword({ email: val("email"), password: document.getElementById("pw").value });
    if (error) { flash("تعذر الدخول: " + error.message); authView(); } else start();
  };
  document.getElementById("signup").onclick = async () => {
    const row = document.getElementById("nameRow");
    if (row.style.display === "none") { row.style.display = "block"; flash(""); return; }
    if (!val("name")) return alert("اكتب اسمك الأول عشان يظهر في المنصة");
    const { error } = await sb.auth.signUp({ email: val("email"), password: document.getElementById("pw").value, options: { data: { name: val("name") || "طالب" } } });
    if (error) { flash("تعذر إنشاء الحساب: " + error.message); authView(); }
    else { flash("تم إنشاء الحساب. لو طُلب تأكيد الإيميل أكده ثم سجل الدخول."); start(); }
  };
}

// ===== تتبع مشاهدة المحاضرات =====
let trackerStops = [];
function stopTrackers() { trackerStops.forEach((f) => { try { f(); } catch (e) {} }); trackerStops = []; }

function createTracker(v, startPct, alreadyDone) {
  let pending = 0, last = null, dur = 0, busy = false, pos = 0, completed = alreadyDone;
  const setUi = (pct, isDone, gained) => {
    const bar = document.getElementById("pb" + v.id), txt = document.getElementById("pt" + v.id);
    if (bar) bar.style.width = pct + "%";
    if (txt) txt.textContent = isDone ? `✔ اكتملت${gained ? ` · +${gained} نقطة` : " واتحسبت نقاطها"}` : `شاهدت ${pct}% (بتكتمل عند 90% وبتديك ${v.points} نقطة)`;
  };
  async function flush() {
    if (busy || pending < 1 || !dur) return;
    const delta = pending; pending = 0; busy = true;
    const { data, error } = await sb.rpc("save_video_progress", { p_video: v.id, p_position: pos, p_delta: delta, p_duration: dur });
    busy = false;
    if (error) { pending += delta; return; }
    completed = completed || data.completed;
    setUi(completed ? Math.max(data.percent, 90) : data.percent, completed, data.gained);
  }
  return {
    // t = الموضع الحالي بالثواني، playing = الفيديو شغال فعلاً
    tick(t, duration, playing) {
      if (duration > 0) dur = duration;
      pos = t;
      if (playing && last !== null) { const d = t - last; if (d > 0 && d < 4) pending += d; }
      last = playing ? t : null;
      if (pending >= 15) flush();
    },
    reset() { last = null; },
    flush,
  };
}

function trackNative(v, tr, startPos) {
  const el = document.getElementById("pv" + v.id);
  if (!el) return;
  el.addEventListener("loadedmetadata", () => { if (startPos > 0) el.currentTime = startPos; });
  el.addEventListener("timeupdate", () => tr.tick(el.currentTime, el.duration, !el.paused && !el.seeking));
  el.addEventListener("seeking", () => tr.reset());
  ["pause", "ended"].forEach((ev) => el.addEventListener(ev, () => { tr.tick(el.currentTime, el.duration, false); tr.flush(); }));
  const onHide = () => { if (document.hidden) { tr.tick(el.currentTime, el.duration, false); tr.flush(); } };
  document.addEventListener("visibilitychange", onHide);
  trackerStops.push(() => { tr.tick(el.currentTime, el.duration, false); tr.flush(); document.removeEventListener("visibilitychange", onHide); });
}

let ytReady = null;
function loadYouTubeApi() {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
    const sc = document.createElement("script");
    sc.src = "https://www.youtube.com/iframe_api";
    sc.onerror = reject;
    document.head.appendChild(sc);
    setTimeout(() => reject(new Error("timeout")), 10000);
  });
  return ytReady;
}

async function trackYouTube(v, tr, startPos) {
  const holder = document.getElementById("yt" + v.id);
  if (!holder) return;
  try {
    await loadYouTubeApi();
  } catch (e) {
    holder.parentElement.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.youtube_id)}" allowfullscreen loading="lazy"></iframe>`;
    const fb = document.getElementById("pf" + v.id);
    if (fb) fb.innerHTML = `<p class="muted">تعذر تتبع المشاهدة تلقائياً.</p><button data-done="${v.id}">خلصت المحاضرة (+${v.points} نقطة)</button>`;
    document.querySelectorAll("[data-done]").forEach((b) => b.onclick = async () => {
      const { data, error } = await sb.rpc("complete_video", { p_video: Number(b.dataset.done) });
      flash(error ? "حصل خطأ: " + error.message : data > 0 ? `+${data} نقطة` : "اتحسبت قبل كده");
      go("videos");
    });
    return;
  }
  let player;
  player = new window.YT.Player("yt" + v.id, {
    host: "https://www.youtube-nocookie.com",
    videoId: v.youtube_id,
    width: "100%", height: "100%",
    playerVars: { rel: 0, playsinline: 1, start: Math.floor(startPos || 0) },
  });
  const timer = setInterval(() => {
    try {
      if (!player || !player.getCurrentTime) return;
      const playing = player.getPlayerState() === 1;
      tr.tick(player.getCurrentTime(), player.getDuration(), playing);
      if (!playing) tr.flush();
    } catch (e) {}
  }, 1000);
  const onHide = () => { if (document.hidden) tr.flush(); };
  document.addEventListener("visibilitychange", onHide);
  trackerStops.push(() => { clearInterval(timer); tr.flush(); document.removeEventListener("visibilitychange", onHide); try { player.destroy(); } catch (e) {} });
}

// ===== الكورسات =====
const byCourse = (q) => (state.course === "none" ? q.is("course_id", null) : state.course ? q.eq("course_id", state.course) : q);
function courseBar(active) {
  if (!state.course) return "";
  const subs = [["videos", "المحاضرات"], ["books", "الملفات"], ["exams", "الامتحانات"]];
  return `<div class="card"><button class="sec" data-courses>← كل الكورسات</button> <strong style="font-size:1.15em">${esc(state.courseTitle)}</strong>
    <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${subs.map(([k, l]) => `<button data-sub="${k}" class="${active === k ? "" : "sec"}">${l}</button>`).join("")}</div></div>`;
}

const views = {
  async home() {
    const p = state.profile;
    const into = p.points % 100;
    const { data: anns } = await sb.from("announcements").select("*").order("id", { ascending: false }).limit(3);
    const away = state.prevSeen ? Math.floor((Date.now() - new Date(state.prevSeen).getTime()) / 86400000) : 0;
    shell(`${away >= 3 ? `<div class="msg">وحشتنا! آخر مرة دخلت من ${away} يوم. ابدأ بمحاضرة أو امتحان النهاردة وكمّل من مكانك.</div>` : ""}
      ${(anns || []).map((a) => `<div class="card" style="border-right:4px solid var(--accent)"><strong>📢 إعلان</strong><p style="white-space:pre-wrap">${esc(a.body)}</p><p class="muted">${new Date(a.created_at).toLocaleDateString("ar-EG")}</p></div>`).join("")}
      <div class="card"><div class="hero-strip"></div><h2 style="display:flex;align-items:center;gap:10px">${avatarHtml(p.avatar_url, p.name, 44)} <span>أهلاً ${esc(p.name)}</span></h2>
      ${p.name === "طالب" ? `<p class="muted">اسمك لسه "طالب". <button class="sec" data-sub="profile">اكتب اسمك</button></p>` : ""}
      <div class="statrow">
        <div class="hot"><b>${p.points}</b><span>نقطة</span></div>
        <div><b>${level(p.points)}</b><span>مستوى</span></div>
        <div><b>${100 - into}</b><span>للمستوى الجاي</span></div>
      </div>
      <div class="bar"><div style="width:${into}%"></div></div>
      <p><button class="sec" data-tab="profile">ملفي وتقييمي</button></p><p class="muted">باقي ${100 - into} نقطة للمستوى الجاي. المحاضرة بتديك نقاطها مرة واحدة، والامتحان بيديك ٥ نقاط لكل إجابة صح (أحسن نتيجة بس).</p></div>`);
  },
  async profile() {
    const p = state.profile;
    const [{ data: cs }, { data: vs }, { data: es }, { data: done }, { data: at }, { data: rk }] = await Promise.all([
      sb.from("courses").select("*").order("sort").order("id"), sb.from("videos").select("id,course_id"), sb.from("exams").select("id,title,course_id").order("id"),
      sb.from("completions").select("video_id"), sb.from("attempts").select("exam_id,score,total,status"), sb.rpc("leaderboard")]);
    const doneSet = new Set((done || []).map((d) => d.video_id));
    const best = {};
    (at || []).forEach((a) => { if (a.status !== "in_progress" && a.total > 0) { const r = a.score / a.total; if (best[a.exam_id] === undefined || r > best[a.exam_id]) best[a.exam_id] = r; } });
    const list = (cs || [])
      .filter((c) => (vs || []).some((v) => v.course_id === c.id) || (es || []).some((e) => e.course_id === c.id))
      .map((c) => ({ id: c.id, title: c.title }));
    const rows = list.map((c) => {
      const v = (vs || []).filter((x) => x.course_id === c.id), e = (es || []).filter((x) => x.course_id === c.id);
      const lec = v.length ? v.filter((x) => doneSet.has(x.id)).length / v.length : null;
      const ex = e.length ? e.reduce((t, x) => t + (best[x.id] || 0), 0) / e.length : null;
      let pct = null;
      if (lec !== null && ex !== null) pct = 0.6 * ex + 0.4 * lec; else if (ex !== null) pct = ex; else if (lec !== null) pct = lec;
      return { c, v, e, lec, ex, pct };
    }).filter((r) => r.pct !== null);
    const overall = rows.length ? Math.round((100 * rows.reduce((t, r) => t + r.pct, 0)) / rows.length) : 0;
    const label = overall >= 90 ? "ممتاز 🏆" : overall >= 75 ? "جيد جداً 👏" : overall >= 60 ? "جيد 👍" : overall >= 40 ? "محتاج شغل أكتر 💪" : "لسه في البداية 🚀";
    const pc = (x) => (x === null ? "-" : Math.round(100 * x) + "%");
    const rank = (rk || []).findIndex((r) => r.name === p.name) + 1;
    const into = p.points % 100;
    shell(`<h2>ملفي</h2>
      <div class="card"><h3>${esc(p.name)}</h3>
        <div class="statrow">
          <div class="hot"><b>${p.points}</b><span>نقطة</span></div>
          <div><b>${level(p.points)}</b><span>مستوى</span></div>
          ${rank ? `<div><b>${rank}</b><span>ترتيبك من ${(rk || []).length}</span></div>` : `<div><b>${100 - into}</b><span>للمستوى الجاي</span></div>`}
        </div>
        <div class="bar"><div style="width:${into}%"></div></div><p class="muted">باقي ${100 - into} نقطة للمستوى الجاي</p></div>
      <div class="card" id="tgcard"><h3>🔔 إشعارات تليجرام</h3><div id="tgbox"><p class="muted">بتحمّل...</p></div></div>
      <div class="card"><h3>🗓️ جدول المذاكرة</h3><div id="schedbox"><p class="muted">بتحمّل...</p></div></div>
      <div class="card"><h3>صورتك واسمك</h3><p>${avatarHtml(p.avatar_url, p.name, 72)}</p>
        <input id="avfile" type="file" accept="image/*" style="display:none"><button class="sec" id="avpick">${p.avatar_url ? "غيّر الصورة" : "اختار صورة"}</button> ${p.avatar_url ? `<button class="sec" id="avdel">احذف الصورة</button>` : ""}
        <input id="myname" value="${esc(p.name)}" maxlength="40" style="margin-top:12px"><button id="savename">حفظ الاسم</button></div>
      <div class="card"><h3>التقييم العام: ${overall}%</h3><p>${label}</p><div class="bar"><div style="width:${overall}%"></div></div>
        <details style="margin-top:8px"><summary>إزاي التقييم بيتحسب؟</summary>
        <p class="muted">لكل كورس: ٦٠٪ من متوسط أحسن نتيجة في كل امتحان (الامتحان اللي ما حليتوش بيتحسب صفر) + ٤٠٪ من نسبة المحاضرات اللي خلصتها. لو الكورس فيه امتحانات بس أو محاضرات بس، بيتحسب على اللي موجود. التقييم العام = متوسط نسب الكورسات. بتحسّن تقييمك لما تخلص محاضرات وتعيد الامتحانات وتجيب نتيجة أحسن (بتتحسب أحسن محاولة بس).</p></details></div>
      ${rows.map((r) => `<div class="card"><h3>📚 ${esc(r.c.title)}: ${Math.round(100 * r.pct)}%</h3>
        <div class="bar"><div style="width:${Math.round(100 * r.pct)}%"></div></div>
        <p class="muted">المحاضرات: ${r.v.filter((x) => doneSet.has(x.id)).length} من ${r.v.length} (${pc(r.lec)}) · متوسط الامتحانات: ${pc(r.ex)}</p>
        ${r.e.map((x) => `<p>${esc(x.title)}: ${best[x.id] === undefined ? "لسه ما اتحلش" : `أحسن نتيجة <strong>${Math.round(100 * best[x.id])}%</strong>`}</p>`).join("")}</div>`).join("") || "<p>ابدأ محاضرة أو امتحان وهيظهر تقييمك هنا.</p>"}`);
    loadTelegram();
    loadScheduleCard();
    const resizeAvatar = (file) => new Promise((resolve, reject) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = c.height = 256;
        const m = Math.min(img.width, img.height), sx = (img.width - m) / 2, sy = (img.height - m) / 2;
        c.getContext("2d").drawImage(img, sx, sy, m, m, 0, 0, 256, 256);
        URL.revokeObjectURL(u);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error("صورة غير صالحة"))), "image/jpeg", 0.85);
      };
      img.onerror = () => reject(new Error("الملف مش صورة"));
      img.src = u;
    });
    const oldAvatarPath = () => { const m = (p.avatar_url || "").split("/avatars/")[1]; return m ? decodeURIComponent(m.split("?")[0]) : null; };
    document.getElementById("avpick").onclick = () => document.getElementById("avfile").click();
    document.getElementById("avfile").onchange = async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const blob = await resizeAvatar(f);
        const uid = (await sb.auth.getUser()).data.user.id;
        const path = uid + "/a-" + Date.now() + ".jpg";
        const up = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
        const { error } = await sb.rpc("set_my_avatar", { p_url: url });
        if (error) throw error;
        const old = oldAvatarPath(); if (old) { try { await sb.storage.from("avatars").remove([old]); } catch (e) {} }
        flash("تم تغيير الصورة"); go("profile");
      } catch (e) { alert("تعذر رفع الصورة: " + (e.message || e)); }
    };
    const avDel = document.getElementById("avdel");
    if (avDel) avDel.onclick = async () => {
      const old = oldAvatarPath();
      const { error } = await sb.rpc("set_my_avatar", { p_url: null });
      if (error) return alert("تعذر الحذف: " + error.message);
      if (old) { try { await sb.storage.from("avatars").remove([old]); } catch (e) {} }
      flash("تم حذف الصورة"); go("profile");
    };
    document.getElementById("savename").onclick = async () => {
      const n = document.getElementById("myname").value.trim();
      if (n.length < 2) return alert("الاسم لازم حرفين على الأقل");
      const { error } = await sb.rpc("set_my_name", { p_name: n });
      if (error) return alert("تعذر حفظ الاسم: " + error.message);
      flash("تم حفظ الاسم"); go("home");
    };
  },
  async courses() {
    stopTrackers();
    state.course = null; state.courseTitle = "";
    const [{ data: cs }, { data: vs }, { data: bs }, { data: es }, { data: done }] = await Promise.all([
      sb.from("courses").select("*").order("sort").order("id"), sb.from("videos").select("id,course_id"), sb.from("books").select("id,course_id"),
      sb.from("exams").select("id,course_id"), sb.from("completions").select("video_id")]);
    const doneSet = new Set((done || []).map((d) => d.video_id));
    const cnt = (arr, id) => (arr || []).filter((x) => (id === null ? x.course_id === null : x.course_id === id));
    const list = (cs || [])
      .filter((c) => cnt(vs, c.id).length + cnt(bs, c.id).length + cnt(es, c.id).length > 0)
      .map((c) => ({ id: c.id, title: c.title, description: c.description }));
    const card = (c) => {
      const cid = c.id === "none" ? null : c.id;
      const v = cnt(vs, cid), b = cnt(bs, cid), e = cnt(es, cid);
      const dn = v.filter((x) => doneSet.has(x.id)).length;
      const pct = v.length ? Math.round((100 * dn) / v.length) : 0;
      const finished = v.length > 0 && dn === v.length;
      return `<div class="card"><div class="crow"><div class="tile">📚</div><div class="cbody">
        <h3>${esc(c.title)}</h3>${c.description ? `<p class="muted">${esc(c.description)}</p>` : ""}
        <div class="chips"><span class="chip">${v.length} محاضرة</span><span class="chip">${b.length} ملف</span><span class="chip">${e.length} امتحان</span></div>
        <div class="bar"><div style="width:${pct}%"></div></div><p class="muted">اكتملت ${dn} من ${v.length} محاضرة${finished ? " · 🎓 خلصت المادة" : ""}</p>
        <button data-course="${c.id}" data-ctitle="${esc(c.title)}">فتح الكورس</button>${finished ? ` <button class="sec" data-cert="${esc(c.title)}">🎓 شهادتك</button>` : ""}</div></div></div>`;
    };
    shell(`<h2>الكورسات</h2>` + (list.map(card).join("") || "<p>مفيش كورسات لسه.</p>"));
    document.querySelectorAll("[data-course]").forEach((b) => b.onclick = () => {
      state.course = b.dataset.course === "none" ? "none" : Number(b.dataset.course);
      state.courseTitle = b.dataset.ctitle;
      go("videos");
    });
    document.querySelectorAll("[data-cert]").forEach((b) => b.onclick = () => certificateView(b.dataset.cert));
  },
  async videos() {
    stopTrackers();
    const [{ data: vids }, { data: done }, { data: prog }] = await Promise.all([
      byCourse(sb.from("videos").select("*")).order("id"), sb.from("completions").select("video_id"), sb.from("video_progress").select("*")]);
    const doneSet = new Set((done || []).map((d) => d.video_id));
    const progMap = {};
    (prog || []).forEach((p) => { progMap[p.video_id] = p; });
    const pctOf = (v) => {
      if (doneSet.has(v.id)) return 100;
      const p = progMap[v.id];
      return p && v.duration_sec ? Math.min(100, Math.floor((100 * p.watched_sec) / v.duration_sec)) : 0;
    };
    shell(courseBar("videos") + `<h2>المحاضرات</h2>` + ((vids || []).map((v) => { const pc = pctOf(v); return `<div class="card"><h3>${esc(v.title)}</h3>
      <div class="video">${v.video_url ? `<video id="pv${v.id}" controls playsinline preload="metadata" src="${esc(safeUrl(v.video_url))}" style="width:100%;height:100%"></video>` : `<div id="yt${v.id}"></div>`}</div>
      <div class="bar"><div id="pb${v.id}" style="width:${pc}%"></div></div>
      ${v.summary_url ? `<p><a href="${esc(safeUrl(v.summary_url))}" target="_blank" rel="noopener">📄 ملخص المحاضرة (PDF)</a></p>` : ""}
      <p id="pt${v.id}" class="muted">${doneSet.has(v.id) ? "✔ اكتملت واتحسبت نقاطها" : `شاهدت ${pc}% (بتكتمل عند 90% وبتديك ${v.points} نقطة)`}</p>
      <div id="pf${v.id}"></div>
      ${state.course && state.course !== "none" ? `<p><button class="sec" data-quiz="${v.id}" data-qcourse="${state.course}">⚡ اختبرني في المحاضرة</button></p>` : ""}
      <div data-cmt="${v.id}"></div></div>`; }).join("") || "<p>مفيش محاضرات لسه.</p>"));
    document.querySelectorAll("[data-quiz]").forEach((b) => b.onclick = () => lectureQuiz(Number(b.dataset.qcourse)));
    document.querySelectorAll("[data-cmt]").forEach((el) => loadComments(Number(el.dataset.cmt), el));
    (vids || []).forEach((v) => {
      const pc = pctOf(v), p = progMap[v.id];
      const tr = createTracker(v, pc, doneSet.has(v.id));
      const pos = p && p.position_sec < (v.duration_sec || Infinity) - 5 ? p.position_sec : 0;
      if (v.video_url) trackNative(v, tr, pos); else trackYouTube(v, tr, pos);
    });
  },
  async mistakes() {
    const { data, error } = await sb.rpc("mistakes_bank");
    if (error) return shell(`<h2>بنك الأخطاء</h2><p class="bad">تعذر التحميل: ${esc(error.message)}</p>`);
    const cleared = getCleared();
    const rows = (data || []).filter((r) => !cleared.has(r.id));
    const groups = {};
    rows.forEach((r) => { (groups[r.exam_title] = groups[r.exam_title] || []).push(r); });
    shell(`<h2>بنك الأخطاء</h2>
      ${rows.length ? `<div class="card"><p><strong>${rows.length} سؤال</strong> لسه محتاجين مراجعة.</p>
      <button id="qz">🎯 اختبرني في غلطاتي (${rows.length})</button>
      <p class="muted" style="margin-top:8px">الأسئلة اللي آخر مرة جاوبت عليها غلط. جاوب صح في الاختبار السريع أو في محاولة جديدة ويتشال من هنا.</p></div>` : ""}` +
      (rows.length ? Object.entries(groups).map(([t, rs]) => `<h3>${esc(t)} (${rs.length})</h3>` + rs.map((r) => `<div class="card"><p><strong>${esc(r.q)}</strong></p>
        <p class="bad">إجابتك: ${esc(r.options[r.chosen])}</p><p class="ok">الإجابة الصح: ${esc(r.options[r.correct])}</p>
        ${r.explanation ? `<p class="muted"><strong>الشرح:</strong> ${esc(r.explanation)}</p>` : ""}
        ${r.topic ? `<p class="muted"><strong>ركّز على:</strong> ${esc(r.topic)}</p>` : ""}</div>`).join("")).join("") : `<div class="card">مفيش أخطاء متسجلة. حل امتحان وهتظهر هنا الأسئلة اللي غلطت فيها.</div>`));
    const qz = document.getElementById("qz");
    if (qz) qz.onclick = () => mistakesQuiz(rows);
  },
  async books() {
    const { data } = await byCourse(sb.from("books").select("*")).order("id");
    shell(courseBar("books") + `<h2>الملفات (مذكرات وكتب)</h2>` + ((data || []).map((b) => `<div class="card"><a href="${esc(safeUrl(b.url))}" target="_blank" rel="noopener">${esc(b.title)}</a></div>`).join("") || "<p>مفيش كتب لسه.</p>"));
  },
  async board() {
    let { data } = await sb.rpc("leaderboard_av");
    if (!data) ({ data } = await sb.rpc("leaderboard"));
    const wk = await sb.rpc("leaderboard_week");
    const weekRows = !wk.error && Array.isArray(wk.data) ? wk.data : null;
    const row = (r, i) => `<p style="display:flex;align-items:center;gap:8px;margin:6px 0"><span style="min-width:26px;text-align:center">${["🥇","🥈","🥉"][i] || (i + 1) + "."}</span>${avatarHtml(r.avatar_url, r.name, 32)}<span>${esc(r.name)} · مستوى ${level(r.points)} · ${r.points} نقطة</span></p>`;
    const list = (rows, empty) => `<div class="card">${(rows || []).map(row).join("") || empty}</div>`;
    const show = (mode) => {
      const head = weekRows ? `<p style="display:flex;gap:8px"><button id="bwk" class="${mode === "week" ? "" : "sec"}">الأسبوع ده</button><button id="ball" class="${mode === "all" ? "" : "sec"}">الكل</button></p>` : "";
      shell(`<h2>المتصدرين</h2>` + head + (mode === "week"
        ? list(weekRows, "محدش جاب نقط الأسبوع ده لسه. خد الأول.")
        : list(data, "لا يوجد بيانات")) + (mode === "week" ? `<p class="muted">المتصدرين بيبدأوا من أول كل أسبوع (السبت).</p>` : ""));
      if (weekRows) {
        document.getElementById("bwk").onclick = () => show("week");
        document.getElementById("ball").onclick = () => show("all");
      }
    };
    show(weekRows ? "week" : "all");
  },
  async exams() {
    const [{ data: ex }, { data: at }, { data: cn }] = await Promise.all([byCourse(sb.from("exams").select("*")).order("id"), sb.from("attempts").select("id,exam_id,score,total,status,legacy,created_at,answers,remaining_secs").eq("user_id", state.profile.id).order("id"), sb.rpc("exam_counts")]);
    const cnt = {};
    (cn || []).forEach((c) => { cnt[c.exam_id] = c.n; });
    const best = {}, used = {}, last = {}, open = {};
    (at || []).forEach((a) => {
      if (a.status !== "in_progress" && (!best[a.exam_id] || a.score > best[a.exam_id].score)) best[a.exam_id] = a;
      if (a.status === "in_progress" && a.remaining_secs != null) open[a.exam_id] = a;
      if (!a.legacy) used[a.exam_id] = (used[a.exam_id] || 0) + 1;
      if (a.status !== "in_progress" && a.status !== "abandoned" && a.answers) last[a.exam_id] = a;
    });
    shell(courseBar("exams") + `<h2>الامتحانات</h2>` + ((ex || []).map((e) => {
      const max = e.max_attempts ?? 4, rest = Math.max(max - (used[e.id] || 0), 0);
      return `<div class="card"><h3>${esc(e.title)}</h3>
      ${best[e.id] ? `<p class="muted">أحسن نتيجة: ${best[e.id].score}/${best[e.id].total}</p>` : ""}
      <p class="muted">عدد الأسئلة: ${cnt[e.id] ?? 0}${e.duration_min ? ` · المدة: ${e.duration_min} دقيقة` : cnt[e.id] ? ` · المدة: ${Math.max(5, Math.ceil(cnt[e.id] * 1.2))} دقيقة` : ""}</p>
      <p class="muted">المحاولات المتبقية: ${rest} من ${max}</p>
      ${open[e.id] ? `<p class="muted">عندك امتحان متوقف (باقي ${Math.ceil(open[e.id].remaining_secs / 60)} دقيقة، ولو مفيش استكمال متبقي هيتسلم)</p><button data-resume="${open[e.id].id}" data-exam-id="${e.id}">استكمال</button>` : rest > 0 ? `<button data-exam="${e.id}">ابدأ</button>` : `<span class="bad">خلصت محاولاتك</span>`}
      ${last[e.id] ? ` <button class="sec" data-review="${last[e.id].id}">مراجعة آخر محاولة</button>` : ""}</div>`;
    }).join("") || "<p>مفيش امتحانات لسه.</p>"));
    document.querySelectorAll("[data-exam]").forEach((b) => b.onclick = () => examIntro(Number(b.dataset.exam)));
    document.querySelectorAll("[data-resume]").forEach((b) => b.onclick = () => takeExam(Number(b.dataset.examId), Number(b.dataset.resume)));
    document.querySelectorAll("[data-review]").forEach((b) => b.onclick = () => showReview(Number(b.dataset.review)));
  },
  async admin() {
    const { data: students } = await sb.from("profiles").select("name,points,role").order("points", { ascending: false });
    const { data: exams } = await sb.from("exams").select("id,title");
    const [{ data: cList }, { data: allV }, { data: allB }, { data: allE }] = await Promise.all([
      sb.from("courses").select("*").order("sort").order("id"), sb.from("videos").select("id,title,course_id,video_url").order("id"),
      sb.from("books").select("id,title,course_id").order("id"), sb.from("exams").select("id,title,course_id").order("id")]);
    const defCourse = typeof state.course === "number" ? state.course : null;
    const copts = (sel) => `<option value="">بدون كورس</option>` + (cList || []).map((c) => `<option value="${c.id}"${c.id === sel ? " selected" : ""}>${esc(c.title)}</option>`).join("");
    const crow = (kind, it, del) => `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0"><span style="flex:1 1 100%">${esc(it.title)}</span>
      <select id="mv-${kind}-${it.id}" style="width:auto;flex:1;margin:0">${copts(it.course_id)}</select>
      <button class="sec" data-move="${kind}:${it.id}">نقل</button>${del ? `<button class="danger" data-del="${kind}:${it.id}">حذف</button>` : ""}</div>`;
    const [{ data: ov, error: ovErr }, { data: annAll }, { data: vidsAll }] = await Promise.all([
      sb.rpc("admin_overview"), sb.from("announcements").select("*").order("id", { ascending: false }).limit(10), sb.from("videos").select("id,title,summary_url").order("id")]);
    const daysAgo = (t) => (t ? Math.floor((Date.now() - new Date(t).getTime()) / 86400000) : null);
    shell(`<h2>لوحة المعلم</h2>
      <div class="card"><h3>إدارة الكورسات</h3>
        <input id="cnew" placeholder="اسم كورس جديد (مثلا: Physics)"><button id="addc">إنشاء كورس</button>
        ${(cList || []).map((c) => `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0"><input id="cn-${c.id}" value="${esc(c.title)}" style="flex:1;margin:0">
          <button class="sec" data-csave="${c.id}">حفظ الاسم</button><button class="danger" data-cdel="${c.id}">حذف</button></div>`).join("")}
        <p class="muted">حذف الكورس مش بيحذف محتواه، بيتحول لـ "غير مصنف" وتقدر تنقله.</p></div>
      <div class="card"><h3>إدارة المحتوى (نقل وحذف)</h3>
        <p><strong>المحاضرات</strong></p>${(allV || []).map((x) => crow("videos", x, true)).join("") || "<p class=muted>لا يوجد</p>"}
        <p><strong>الملفات</strong></p>${(allB || []).map((x) => crow("books", x, true)).join("") || "<p class=muted>لا يوجد</p>"}
        <p><strong>الامتحانات</strong></p>${(allE || []).map((x) => crow("exams", x, true)).join("") || "<p class=muted>لا يوجد</p>"}</div>
      <div class="card"><h3>متابعة الطلاب</h3>${ovErr ? `<p class="bad">${esc(ovErr.message)}</p>` : ""}
        ${(ov || []).map((o) => { const d = daysAgo(o.last_seen); const absent = d === null || d >= 3; return `<details style="margin:6px 0"><summary>${absent ? "🔴" : "🟢"} ${esc(o.name)} · مستوى ${level(o.points)} · ${o.points} نقطة · ${d === null ? "لم يدخل" : d === 0 ? "دخل النهاردة" : `غايب ${d} يوم`}</summary>
          <p class="muted">امتحانات: ${o.attempts} محاولة · متوسط أحسن الدرجات: ${o.avg_pct}% · محاضرات مكتملة: ${o.videos_done}</p>
          ${(o.exams || []).map((e) => `<p class="muted">${esc(e.title)}: ${e.best}/${e.total} (${e.tries} محاولة)</p>`).join("") || `<p class="muted">لم يحل امتحانات</p>`}</details>`; }).join("") || "<p>لا يوجد طلاب.</p>"}</div>
      <div class="card"><h3>إعلان لكل الطلاب</h3><textarea id="annt" placeholder="اكتب الإعلان (مثلا: امتحان الأحياء يوم 3)"></textarea><button id="adda">نشر</button>
        ${(annAll || []).map((a) => `<p class="muted">${esc(a.body)} <button class="danger" data-dela="${a.id}">حذف</button></p>`).join("")}</div>
      <div class="card"><h3>ربط ملخص PDF بمحاضرة</h3><select id="sv">${(vidsAll || []).map((x) => `<option value="${x.id}">${esc(x.title)}${x.summary_url ? " ✔" : ""}</option>`).join("")}</select>
        <input id="su" dir="ltr" placeholder="رابط الملخص (Google Drive، Anyone with the link)"><button id="adds">حفظ</button></div>
      <div class="card"><h3>إضافة محاضرة</h3><input id="vt" placeholder="العنوان"><input id="vy" dir="ltr" placeholder="رابط يوتيوب (Unlisted)"><input id="vp" type="number" value="10"><select id="vcid">${copts(defCourse)}</select><button id="addv">إضافة</button></div>
      <div class="card"><h3>رفع فيديو من الموبايل</h3><input id="uvt" placeholder="العنوان"><input id="uvf" type="file" accept="video/*"><input id="uvp" type="number" value="10"><select id="uvcid">${copts(defCourse)}</select><button id="upv">رفع</button></div>
      <div class="card"><h3>إضافة ملف (مذكرة أو كتاب)</h3><input id="bt" placeholder="العنوان"><input id="bu" dir="ltr" placeholder="رابط PDF (Google Drive مثلا)"><select id="bcid">${copts(defCourse)}</select><button id="addb">إضافة</button></div>
      <div class="card"><h3>إضافة امتحان</h3><input id="et" placeholder="عنوان الامتحان"><input id="ema" type="number" min="1" value="4" placeholder="عدد المحاولات"><input id="edu" type="number" min="1" placeholder="المدة بالدقايق (سيبها فاضية للحساب التلقائي)"><select id="ecid">${copts(defCourse)}</select><button id="adde">إنشاء</button></div>
      <div class="card"><h3>إضافة سؤال</h3><select id="qe">${(exams || []).map((e) => `<option value="${e.id}">${esc(e.title)}</option>`).join("")}</select>
        <textarea id="qt" placeholder="نص السؤال"></textarea>
        <textarea id="qo" placeholder="الاختيارات، كل اختيار في سطر"></textarea>
        <input id="qc" type="number" min="1" placeholder="رقم الإجابة الصح (١ = أول اختيار)"><textarea id="qx" placeholder="شرح الإجابة (اختياري، بيظهر للطالب بعد التسليم)"></textarea><input id="qtp" placeholder="الموضوع أو المحاضرة اللي يركز عليها (اختياري)"><button id="addq">إضافة</button></div>
      <div class="card"><h3>الطلاب</h3>${(students || []).map((s) => `<p>${esc(s.name)} · ${s.points} نقطة · مستوى ${level(s.points)}</p>`).join("")}</div>`);
    const v = (id) => document.getElementById(id).value.trim();
    const done = (error, m) => { flash(error ? "خطأ: " + error.message : m); go("admin"); };
    document.getElementById("addc").onclick = async () => {
      if (!v("cnew")) return flash("اكتب اسم الكورس"), go("admin");
      const { error } = await sb.from("courses").insert({ title: v("cnew"), sort: (cList || []).length + 1 }); done(error, "تم إنشاء الكورس");
    };
    document.querySelectorAll("[data-csave]").forEach((b) => b.onclick = async () => {
      const id = Number(b.dataset.csave), t = document.getElementById("cn-" + id).value.trim();
      if (!t) return flash("الاسم فاضي"), go("admin");
      const { error } = await sb.from("courses").update({ title: t }).eq("id", id); done(error, "تم حفظ الاسم");
    });
    document.querySelectorAll("[data-cdel]").forEach((b) => b.onclick = async () => {
      if (!confirm("حذف الكورس؟ المحتوى هيفضل ويتحول لغير مصنف.")) return;
      const { error } = await sb.from("courses").delete().eq("id", Number(b.dataset.cdel)); done(error, "تم حذف الكورس");
    });
    const KINDS = ["videos", "books", "exams"];
    document.querySelectorAll("[data-move]").forEach((b) => b.onclick = async () => {
      const [kind, id] = b.dataset.move.split(":");
      if (!KINDS.includes(kind)) return;
      const val = document.getElementById(`mv-${kind}-${id}`).value;
      const { error } = await sb.from(kind).update({ course_id: val ? Number(val) : null }).eq("id", Number(id)); done(error, "تم النقل");
    });
    document.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
      const [kind, id] = b.dataset.del.split(":");
      if (!["videos", "books", "exams"].includes(kind)) return;
      if (kind === "exams") {
        const ex = (allE || []).find((x) => String(x.id) === id);
        if (!confirm(`حذف الامتحان "${ex ? ex.title : ""}"؟ هيتمسح معاه كل أسئلته وكل محاولات الطلاب ونتايجهم، ومش هينفع ترجعه. (النقاط اللي الطلاب خدوها قبل كده هتفضل). متأكد؟`)) return;
        const { error } = await sb.rpc("admin_delete_exam", { p_exam: Number(id) }); return done(error, "تم حذف الامتحان");
      }
      if (!confirm("متأكد إنك عايز تحذف؟ الحذف نهائي (نقاط الطلاب اللي خدوها قبل كده هتفضل).")) return;
      let note = "";
      if (kind === "videos") {
        const item = (allV || []).find((x) => String(x.id) === id);
        if (item && item.video_url && item.video_url.includes("/videos/")) {
          const path = decodeURIComponent(item.video_url.split("/videos/").pop().split("?")[0]);
          const rm = await sb.storage.from("videos").remove([path]);
          if (rm.error) note = " (الفيديو اتحذف من المنصة لكن ملفه فضل في التخزين)";
        }
      }
      const { error } = await sb.from(kind).delete().eq("id", Number(id)); done(error, "تم الحذف" + note);
    });
    document.getElementById("adda").onclick = async () => {
      if (!v("annt")) return flash("اكتب نص الإعلان"), go("admin");
      const { error } = await sb.from("announcements").insert({ body: v("annt") }); done(error, "تم نشر الإعلان");
    };
    document.querySelectorAll("[data-dela]").forEach((b) => b.onclick = async () => { const { error } = await sb.from("announcements").delete().eq("id", Number(b.dataset.dela)); done(error, "تم الحذف"); });
    document.getElementById("adds").onclick = async () => {
      if (!/^https?:\/\//i.test(v("su"))) return flash("الرابط لازم يبدأ بـ https"), go("admin");
      const { error } = await sb.from("videos").update({ summary_url: v("su") }).eq("id", Number(v("sv"))); done(error, "تم ربط الملخص");
    };
    document.getElementById("addv").onclick = async () => {
      const y = toYouTubeId(v("vy")); if (!y) return flash("رابط يوتيوب غير صحيح"), go("admin");
      const { error } = await sb.from("videos").insert({ title: v("vt"), youtube_id: y, points: Number(v("vp")) || 10, course_id: Number(v("vcid")) || null }); done(error, "تمت الإضافة");
    };
    document.getElementById("upv").onclick = async () => {
      const f = document.getElementById("uvf").files[0];
      if (!f || !v("uvt")) return flash("اكتب العنوان واختار فيديو"), go("admin");
      const btn = document.getElementById("upv"); btn.disabled = true; btn.textContent = "جاري الرفع... استنى";
      const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".mp4";
      const up = await sb.storage.from("videos").upload(path, f, { contentType: f.type || "video/mp4" });
      if (up.error) return done(up.error);
      const url = sb.storage.from("videos").getPublicUrl(path).data.publicUrl;
      const { error } = await sb.from("videos").insert({ title: v("uvt"), youtube_id: "", video_url: url, points: Number(v("uvp")) || 10, course_id: Number(v("uvcid")) || null }); done(error, "تم رفع الفيديو");
    };
    document.getElementById("addb").onclick = async () => {
      if (!/^https?:\/\//i.test(v("bu"))) return flash("الرابط لازم يبدأ بـ https"), go("admin");
      const { error } = await sb.from("books").insert({ title: v("bt"), url: v("bu"), course_id: Number(v("bcid")) || null }); done(error, "تمت الإضافة");
    };
    document.getElementById("adde").onclick = async () => { const { error } = await sb.from("exams").insert({ title: v("et"), max_attempts: Math.max(1, Number(v("ema")) || 4), duration_min: Number(v("edu")) > 0 ? Number(v("edu")) : null, course_id: Number(v("ecid")) || null }); done(error, "تم إنشاء الامتحان"); };
    document.getElementById("addq").onclick = async () => {
      const opts = v("qo").split("\n").map((x) => x.trim()).filter(Boolean); const c = Number(v("qc"));
      if (opts.length < 2 || !(c >= 1 && c <= opts.length)) return flash("اكتب اختيارين على الأقل ورقم إجابة صحيح"), go("admin");
      const { error } = await sb.from("questions").insert({ exam_id: Number(v("qe")), q: v("qt"), options: opts, correct: c - 1, explanation: v("qx") || null, topic: v("qtp") || null }); done(error, "تمت إضافة السؤال");
    };
  },
};

async function examIntro(id) {
  const [{ data: e }, { data: cn }] = await Promise.all([
    sb.from("exams").select("*").eq("id", id).single(),
    sb.rpc("exam_counts")]);
  const nq = (cn || []).find((c) => c.exam_id === id)?.n ?? 0;
  const mins = e?.duration_min ?? Math.max(5, Math.ceil(nq * 1.2));
  shell(`<div class="card"><h2>${esc(e?.title || "الامتحان")}</h2>
    <p>عدد الأسئلة: <strong>${nq}</strong> · المدة: <strong>${mins}</strong> دقيقة. لما الوقت يخلص الامتحان بيتسلم لوحده.</p>
    <p class="muted">لو خرجت من الصفحة أو جتلك مكالمة، الوقت بيقف وإجاباتك بتتحفظ. ارجع من قايمة الامتحانات واضغط "استكمال".</p>
    <button id="go">ابدأ الامتحان</button> <button id="back" class="sec">رجوع</button></div>`);
  document.getElementById("go").onclick = () => takeExam(id);
  document.getElementById("back").onclick = () => go("exams");
}

async function takeExam(id, resumeId) {
  let st, restored = null, error = null;
  if (resumeId) {
    const r = await sb.rpc("resume_exam", { p_attempt: resumeId });
    error = r.error; restored = r.data;
    if (!error && restored.exhausted) {
      const { data: d2, error: e3 } = await sb.rpc("submit_exam", { p_attempt: resumeId, p_answers: restored.answers || [], p_reason: "left" });
      if (e3) { flash("خطأ: " + e3.message); return go("exams"); }
      return showReview(resumeId, { ...d2, why: "خلصت مرات الاستكمال فاتسلمت إجاباتك المحفوظة." });
    }
    if (!error) st = { attempt_id: resumeId, seconds: restored.remaining, resumes_left: restored.resumes_left };
  } else {
    const r = await sb.rpc("start_exam", { p_exam: id });
    error = r.error; st = r.data;
  }
  if (error) {
    const m = error.message || "";
    flash(m.includes("no_open_attempt") ? "الامتحان ده خلص أو اتسلم" : m.includes("no_attempts_left") ? "خلصت محاولاتك في الامتحان ده" : m.includes("empty_exam") ? "الامتحان لسه مفيهوش أسئلة" : "حصل خطأ: " + m);
    return go("exams");
  }
  const { data: qs, error: e1 } = await sb.rpc("get_exam_questions", { p_attempt: st.attempt_id });
  if (e1 || !qs?.length) { flash("حصل خطأ في تحميل الأسئلة"); return go("exams"); }
  render(`<main style="padding-bottom:130px"><h2>الامتحان</h2>` + qs.map((q, i) => `<div class="card" data-q="${q.id}"${i ? ' style="display:none"' : ""}><p><strong>${i + 1}. ${esc(q.q)}</strong></p>
    ${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}">${esc(o)}</label>`).join("")}<button type="button" class="sec" data-flag="${i}">🚩 علّم للمراجعة</button></div>`).join("") + `<button id="sub">تسليم</button></main>`);
  let endAt = Date.now() + st.seconds * 1000;
  let finished = false, paused = false, resLeft = st.resumes_left ?? 0;
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;top:8px;left:8px;background:#c2410c;color:#fff;padding:6px 12px;border-radius:8px;font-weight:bold;z-index:9";
  document.body.appendChild(bar);
  const fmt = (left) => String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
  const tickFn = () => {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    bar.textContent = "⏱ " + fmt(left);
    if (left <= 0) finish("timeout");
  };
  let tick = setInterval(tickFn, 500);
  // حفظ التقدم على السيرفر (بالترتيب)
  let chain = Promise.resolve();
  const saveNow = () => {
    if (finished) return chain;
    chain = chain.then(() => {
      if (finished) return;
      const ans = qs.map((_, i) => { const c = document.querySelector(`input[name=q${i}]:checked`); return c ? Number(c.value) : -1; });
      return sb.rpc("save_progress", { p_attempt: st.attempt_id, p_answers: ans, p_flags: [...flagged] }).then(() => {}, () => {});
    });
    return chain;
  };
  const beat = setInterval(() => { if (!paused) saveNow(); }, 15000);
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;background:rgba(10,18,30,.96);color:#fff;z-index:20;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;text-align:center;padding:24px";
  ov.innerHTML = `<h2>الامتحان متوقف ⏸</h2><p>الوقت واقف وإجاباتك محفوظة.</p><p id="rsl"></p><button id="rsm">استكمال</button>`;
  document.body.appendChild(ov);
  const pauseNow = () => {
    if (finished || paused) return;
    paused = true; clearInterval(tick);
    saveNow();
    document.getElementById("rsl").textContent = resLeft > 0 ? `باقي لك ${resLeft} ${resLeft === 1 ? "مرة" : "مرات"} استكمال.` : "مفيش استكمال تاني. لو ضغطت هيتسلم الامتحان بإجاباتك.";
    document.getElementById("rsm").textContent = resLeft > 0 ? "استكمال" : "تسليم";
    ov.style.display = "flex";
  };
  document.getElementById("rsm").onclick = async () => {
    const { data, error: er } = await sb.rpc("resume_exam", { p_attempt: st.attempt_id });
    if (er) { alert("تعذر الاستكمال: " + er.message); return; }
    if (data.exhausted) { ov.style.display = "none"; return finish("left"); }
    resLeft = data.resumes_left;
    ov.style.display = "none"; paused = false;
    endAt = Date.now() + data.remaining * 1000;
    tick = setInterval(tickFn, 500);
  };
  const onHide = () => { if (document.hidden) pauseNow(); };
  const onPageHide = () => { if (!finished && !paused) saveNow(); };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", onPageHide);
  const flagged = new Set();
  let cur = 0;
  const cards = $app.querySelectorAll("[data-q]");
  const subBtn = document.getElementById("sub");
  const nav = document.createElement("div");
  nav.style.cssText = "position:fixed;bottom:0;left:0;right:0;background:#1e2733;padding:6px;z-index:8";
  document.body.appendChild(nav);
  const isAns = (i) => !!document.querySelector(`input[name=q${i}]:checked`);
  const show = (i) => { cur = Math.max(0, Math.min(qs.length - 1, i)); cards.forEach((c, k) => { c.style.display = k === cur ? "" : "none"; }); subBtn.style.display = cur === qs.length - 1 ? "" : "none"; refresh(); window.scrollTo(0, 0); };
  function refresh() {
    const bs = "padding:8px 14px;border-radius:8px;border:0;color:#fff;font-weight:bold;";
    nav.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;direction:rtl">
      <button type="button" id="nvn" style="${bs}background:${cur === qs.length - 1 ? "#4b5563" : "#2f6fed"}">التالي →</button>
      <span style="color:#fff;align-self:center;direction:ltr;unicode-bidi:isolate">${cur + 1} / ${qs.length}</span>
      <button type="button" id="nvp" style="${bs}background:${cur === 0 ? "#4b5563" : "#2f6fed"}">← السابق</button></div>
      <div id="nvs" style="display:flex;gap:4px;overflow-x:auto;direction:ltr;padding-bottom:2px">${qs.map((_, i) => `<button type="button" data-go="${i}" style="flex:0 0 auto;min-width:36px;padding:5px 6px;border-radius:6px;color:#fff;border:${i === cur ? "2px solid #fff" : "2px solid transparent"};background:${flagged.has(i) ? "#f59e0b" : isAns(i) ? "#16a34a" : "#6b7280"}">${flagged.has(i) ? "🚩" : ""}${i + 1}</button>`).join("")}</div>`;
    document.getElementById("nvp").onclick = () => show(cur - 1);
    document.getElementById("nvn").onclick = () => show(cur + 1);
    nav.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => show(Number(b.dataset.go)));
    const me = nav.querySelector(`[data-go="${cur}"]`); if (me && me.scrollIntoView) me.scrollIntoView({ block: "nearest", inline: "center" });
    $app.querySelectorAll("[data-flag]").forEach((b) => { b.textContent = flagged.has(Number(b.dataset.flag)) ? "🚩 معلّم للمراجعة (دوس لإلغاء العلامة)" : "🚩 علّم للمراجعة"; });
  }
  $app.querySelectorAll("[data-flag]").forEach((b) => b.onclick = () => { const i = Number(b.dataset.flag); if (flagged.has(i)) flagged.delete(i); else flagged.add(i); refresh(); saveNow(); });
  $app.querySelectorAll("input[type=radio]").forEach((r) => r.onchange = () => { refresh(); saveNow(); });
  let startAt = 0;
  if (restored) {
    (restored.answers || []).forEach((v, i) => { if (v >= 0) { const r = document.querySelector(`input[name=q${i}][value="${v}"]`); if (r) r.checked = true; } });
    (restored.flags || []).forEach((i) => { if (i >= 0 && i < qs.length) flagged.add(i); });
    const firstUn = qs.findIndex((_, i) => !isAns(i)); startAt = firstUn >= 0 ? firstUn : 0;
  }
  show(startAt);
  subBtn.onclick = () => {
    const un = qs.filter((_, i) => !isAns(i)).length;
    if ((un || flagged.size) && !confirm(`فاضل ${un} سؤال من غير إجابة${flagged.size ? " و" + flagged.size + " سؤال معلّم للمراجعة" : ""}. تسلّم برضه؟`)) return;
    finish("submit");
  };
  async function finish(reason) {
    if (finished) return; finished = true;
    clearInterval(tick); clearInterval(beat); bar.remove(); nav.remove(); ov.remove();
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", onPageHide);
    const answers = qs.map((_, i) => { const c = document.querySelector(`input[name=q${i}]:checked`); return c ? Number(c.value) : -1; });
    const { data, error: e2 } = await sb.rpc("submit_exam", { p_attempt: st.attempt_id, p_answers: answers, p_reason: reason });
    if (e2) { flash("خطأ: " + e2.message); return go("exams"); }
    const why = reason === "left" ? "خرجت من الامتحان فاتسلم اللي حليته." : reason === "timeout" ? "الوقت خلص فاتسلم الامتحان." : "";
    showReview(st.attempt_id, { ...data, why });
  }
}

async function showReview(attemptId, info) {
  const { data: rv, error } = await sb.rpc("get_review", { p_attempt: attemptId });
  if (error || !rv) { flash("تعذر عرض المراجعة: " + (error?.message || "")); return go("exams"); }
  const total = rv.length, score = rv.filter((r) => r.chosen === r.correct).length;
  const pct = total ? Math.round((score / total) * 100) : 0;
  const answered = rv.filter((r) => r.chosen >= 0).length;
  const wrong = rv.filter((r) => r.chosen !== r.correct);
  const topics = [...new Set(wrong.map((r) => r.topic).filter(Boolean))];
  const item = (r, i) => {
    const ok = r.chosen === r.correct;
    const mine = r.chosen >= 0 ? esc(r.options[r.chosen]) : "لم تجب";
    return `<div class="card"><p><strong>${i + 1}. ${esc(r.q)}</strong></p>
      <p class="${ok ? "ok" : "bad"}">${ok ? "✔ إجابتك صح: " : "✘ إجابتك: "}${mine}</p>
      ${ok ? "" : `<p class="ok">الإجابة الصح: ${esc(r.options[r.correct])}</p>`}
      ${r.explanation ? `<p class="muted"><strong>الشرح:</strong> ${esc(r.explanation)}</p>` : ""}
      ${!ok && r.topic ? `<p class="muted"><strong>ركّز على:</strong> ${esc(r.topic)}</p>` : ""}</div>`;
  };
  state.tab = "exams";
  shell(`<div class="card"><h2>النتيجة</h2>
    ${info?.why ? `<p class="bad">${esc(info.why)}</p>` : ""}
    <p style="font-size:1.4em"><strong>${score} / ${total}</strong> · <strong>${pct}%</strong></p>
    <div class="bar"><div style="width:${pct}%"></div></div>
    <p class="muted">حليت ${answered} سؤال من ${total}.${info?.gained ? ` · +${info.gained} نقطة` : ""}${info && info.attempts_left !== undefined ? ` · المحاولات المتبقية ${info.attempts_left}` : ""}</p>
    ${topics.length ? `<p><strong>المواضيع اللي محتاج تراجعها:</strong></p><ul>${topics.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="ok">ممتاز! مفيش أخطاء.</p>`}
    <button id="bk">رجوع للامتحانات</button> <button id="shr" class="sec">📤 شارك نتيجتك</button></div>
    <h3>مراجعة الأسئلة</h3>` + (wrong.length ? `<h4>الأسئلة الغلط (${wrong.length})</h4>` + rv.map((r, i) => (r.chosen !== r.correct ? item(r, i) : "")).join("") : "") +
    `<h4>الأسئلة الصح (${total - wrong.length})</h4>` + rv.map((r, i) => (r.chosen === r.correct ? item(r, i) : "")).join(""));
  document.getElementById("bk").onclick = () => go("exams");
  document.getElementById("shr").onclick = async () => {
    const btn = document.getElementById("shr");
    btn.disabled = true; btn.textContent = "بنجهز الصورة...";
    try {
      let title = "امتحان";
      const { data: at } = await sb.from("attempts").select("exam_id").eq("id", attemptId).single();
      if (at && at.exam_id) { const { data: e } = await sb.from("exams").select("title").eq("id", at.exam_id).single(); if (e) title = e.title; }
      await shareResultImage({ title, score, total, pct });
    } catch (e) { alert("تعذر تجهيز الصورة: " + (e.message || e)); }
    btn.disabled = false; btn.textContent = "📤 شارك نتيجتك";
  };
}

// ===== اختبرني في غلطاتي =====
function scheduleCanvas(p, r) {
  const W = 1080;
  const rows = r.built.rows || [];
  const H = 470 + rows.length * 92 + 230;
  const FAM = '"Segoe UI", Tahoma, Arial, system-ui, sans-serif';
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#fdfaf3"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#14243d"; g.lineWidth = 12; g.strokeRect(34, 34, W - 68, H - 68);
  g.strokeStyle = "#e9a23b"; g.lineWidth = 3; g.strokeRect(58, 58, W - 116, H - 116);
  g.direction = "rtl"; g.textAlign = "right";
  const X = W - 86;

  g.fillStyle = "#14243d"; g.font = "bold 62px " + FAM; g.fillText("جدول المذاكرة", X, 170);
  g.fillStyle = "#e9a23b"; g.fillRect(W - 86 - 150, 196, 150, 6);
  fitFont(g, p.course_title || "", W - 200, 52, "bold", FAM);
  g.fillStyle = "#1d7a43"; g.fillText(p.course_title || "", X, 268);
  g.fillStyle = "#4a5568"; g.font = "normal 34px " + FAM;
  const when = new Date(p.exam_date + "T00:00:00").toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  g.fillText("امتحانك: " + when, X, 322);
  g.fillText("باقي " + arDays(r.days) + " · " + (p.minutes >= 60 ? arHours(p.minutes / 60) : p.minutes + " دقيقة") + " في اليوم", X, 372);
  g.fillStyle = "#8a94a6"; g.font = "normal 28px " + FAM;
  g.fillText("فاضل " + arLectures(r.lect) + " و" + arQuestions(r.qs) + " · الخطة كلها حوالي " + arHours(Math.round(r.built.totalMin / 60)), X, 418);

  g.strokeStyle = "#dde3ea"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(86, 448); g.lineTo(W - 86, 448); g.stroke();

  const start = new Date(); start.setHours(0, 0, 0, 0);
  rows.forEach((row, i) => {
    const y = 508 + i * 92;
    const d = new Date(start.getTime() + i * 86400000);
    const label = i === 0 ? "النهاردة" : i === 1 ? "بكره" : d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
    const items = [];
    if (row.lectures > 0) items.push(arLectures(row.lectures));
    if (row.questions > 0) items.push(arQuestions(row.questions));
    if (i % 2 === 0) { g.fillStyle = "rgba(20,36,61,.04)"; g.fillRect(86, y - 52, W - 172, 78); }
    g.fillStyle = "#14243d"; g.font = "bold 34px " + FAM; g.fillText(label, X, y);
    g.fillStyle = "#4a5568"; g.font = "normal 34px " + FAM; g.textAlign = "left";
    g.fillText(items.length ? items.join(" + ") : "مراجعة خفيفة", 86, y);
    g.textAlign = "right";
  });

  const fy = H - 130;
  g.strokeStyle = "#dde3ea"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(86, fy - 46); g.lineTo(W - 86, fy - 46); g.stroke();
  g.fillStyle = "#14243d"; g.font = "bold 32px " + FAM; g.fillText("من إعداد عبدالرحمن رمضان", X, fy);
  g.fillStyle = "#8a94a6"; g.font = "normal 28px " + FAM; g.fillText("sat-academy-eg.vercel.app", X, fy + 46);
  return c;
}

function arNum(n, one, two, few, many) {
  const v = Math.abs(Number(n) || 0);
  if (v === 1) return one;
  if (v === 2) return two;
  if (v >= 3 && v <= 10) return v + " " + few;
  return v + " " + many;
}

function arDays(n) { return arNum(n, "يوم واحد", "يومين", "أيام", "يوم"); }
function arLectures(n) { return arNum(n, "محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"); }
function arQuestions(n) { return arNum(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }
function arHours(n) {
  const v = Number(n) || 0;
  if (!Number.isInteger(v)) return v + " ساعة";
  if (v === 1) return "ساعة واحدة";
  if (v === 2) return "ساعتين";
  if (v >= 3 && v <= 10) return v + " ساعات";
  return v + " ساعة";
}

const SCHED_KEY = "study_plan_v1";

function getPlan() {
  try { const raw = localStorage.getItem(SCHED_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

function setPlan(p) {
  try { localStorage.setItem(SCHED_KEY, JSON.stringify(p)); } catch (e) {}
}

function daysUntil(dateStr) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + "T00:00:00");
  return Math.round((d - now) / 86400000);
}

function buildPlan(lectures, questions, days, minutesPerDay) {
  const ML = 25, MQ = 1.5;
  const cap = Math.max(30, minutesPerDay);
  const totalMin = Math.round(lectures * ML + questions * MQ);
  const needPerDay = days > 0 ? Math.ceil(totalMin / days) : totalMin;
  const rows = [];
  let l = lectures, q = questions;
  for (let d = 0; d < days; d++) {
    const left = days - d;
    let todayL = l > 0 ? Math.ceil(l / left) : 0;
    let todayQ = q > 0 ? Math.ceil(q / left) : 0;
    while (todayL * ML + todayQ * MQ > cap && todayQ > 0) todayQ--;
    while (todayL * ML > cap && todayL > 1) todayL--;
    l -= todayL; q -= todayQ;
    rows.push({ lectures: todayL, questions: todayQ });
  }
  return { rows: rows, totalMin: totalMin, needPerDay: needPerDay, tight: needPerDay > cap, leftLectures: l, leftQuestions: q };
}

function loadScheduleCard() {
  const box = document.getElementById("schedbox");
  if (!box) return;
  const p = getPlan();
  if (!p) {
    box.innerHTML = `<p class="muted">حدد تاريخ امتحانك والمادة والوقت اللي عندك في اليوم، والمنصة تقسملك المحاضرات والأسئلة على الأيام لحد الامتحان.</p><p><button id="schednew">اعمل خطتك</button></p>`;
  } else {
    const d = daysUntil(p.exam_date);
    box.innerHTML = `<p>📚 ${esc(p.course_title)} · ${d > 0 ? `باقي <strong>${arDays(d)}</strong> على الامتحان` : d === 0 ? "الامتحان النهاردة" : "الامتحان عدّى"}</p>
      <p class="muted">${p.minutes} دقيقة في اليوم · ${new Date(p.exam_date + "T00:00:00").toLocaleDateString("ar-EG")}</p>
      <p><button id="schedopen">افتح الخطة</button> <button class="sec" id="schednew">خطة جديدة</button></p>`;
  }
  const nw = document.getElementById("schednew");
  if (nw) nw.onclick = () => studySchedule();
  const op = document.getElementById("schedopen");
  if (op) op.onclick = () => studySchedule();
}

async function studySchedule() {
  const [{ data: cs }, { data: vs }, { data: es }, { data: done }, { data: cn }] = await Promise.all([
    sb.from("courses").select("id,title").order("sort").order("id"),
    sb.from("videos").select("id,course_id"),
    sb.from("exams").select("id,course_id"),
    sb.from("completions").select("video_id"),
    sb.rpc("exam_counts")]);
  const doneSet = new Set((done || []).map((x) => x.video_id));
  const qn = {};
  (cn || []).forEach((x) => { qn[x.exam_id] = x.n; });
  const courses = (cs || []).filter((c) => (vs || []).some((v) => v.course_id === c.id) || (es || []).some((e) => e.course_id === c.id));
  let saved = getPlan();
  if (!saved) {
    const { data: dbp, error: dbe } = await sb.rpc("my_study_plan");
    const row = !dbe && Array.isArray(dbp) ? dbp[0] : null;
    if (row && row.exam_date) {
      saved = { course_id: row.course_id, course_title: row.course_title || "", exam_date: String(row.exam_date).slice(0, 10), minutes: row.daily_minutes || 60 };
      setPlan(saved);
    }
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const minDate = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);

  const compute = (courseId, examDate, minutes) => {
    const lect = (vs || []).filter((v) => v.course_id === courseId && !doneSet.has(v.id)).length;
    const ex = (es || []).filter((e) => e.course_id === courseId);
    const qs = ex.reduce((t, e) => t + (qn[e.id] || 0), 0);
    const days = Math.max(1, daysUntil(examDate));
    return { lect: lect, qs: qs, days: days, built: buildPlan(lect, qs, days, minutes) };
  };

  const renderForm = () => {
    shell(`<h2>🗓️ جدول المذاكرة</h2><div class="card">
      <label>المادة</label>
      <select id="scourse">${courses.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join("")}</select>
      <label>تاريخ الامتحان</label>
      <input id="sdate" type="date" min="${minDate}" value="${saved ? saved.exam_date : minDate}">
      <label>وقت المذاكرة في اليوم</label>
      <select id="smins">${[30, 45, 60, 90, 120, 150, 180, 240].map((m) => `<option value="${m}"${saved && saved.minutes === m ? " selected" : ""}>${m >= 60 ? arHours(m / 60) : m + " دقيقة"}</option>`).join("")}</select>
      <p><button id="sgo">اعمل الخطة</button> <button class="sec" id="sbk">رجوع</button></p></div>`);
    if (saved) { const sc = document.getElementById("scourse"); if (sc) sc.value = String(saved.course_id); }
    document.getElementById("sbk").onclick = () => go("profile");
    document.getElementById("sgo").onclick = () => {
      const cid = Number(document.getElementById("scourse").value);
      const d = document.getElementById("sdate").value;
      const m = Number(document.getElementById("smins").value);
      if (!d) { alert("اختار تاريخ الامتحان"); return; }
      const course = courses.find((c) => c.id === cid);
      setPlan({ course_id: cid, course_title: course ? course.title : "", exam_date: d, minutes: m, created: new Date().toISOString() });
      sb.rpc("save_study_plan", { p_course: cid, p_date: d, p_minutes: m }).then(() => {}, () => {});
      renderPlan();
    };
  };

  const renderPlan = () => {
    const p = getPlan();
    if (!p) { renderForm(); return; }
    const r = compute(p.course_id, p.exam_date, p.minutes);
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const rows = r.built.rows.map((row, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      const label = i === 0 ? "النهاردة" : i === 1 ? "بكره" : d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
      const items = [];
      if (row.lectures > 0) items.push(arLectures(row.lectures));
      if (row.questions > 0) items.push(arQuestions(row.questions));
      return `<p style="display:flex;gap:8px;margin:8px 0"><span class="muted" style="min-width:120px">${esc(label)}</span><span>${items.length ? items.join(" + ") : "مراجعة خفيفة"}</span></p>`;
    }).join("");
    shell(`<h2>🗓️ جدول المذاكرة</h2>
      <div class="card"><h3>${esc(p.course_title)}</h3>
        <p>باقي <strong>${arDays(r.days)}</strong> على الامتحان · ${p.minutes >= 60 ? arHours(p.minutes / 60) : p.minutes + " دقيقة"} في اليوم</p>
        <p class="muted">فاضل ${arLectures(r.lect)} و${arQuestions(r.qs)}. الخطة كلها حوالي ${arHours(Math.round(r.built.totalMin / 60))}.</p>
        ${r.built.tight ? `<p class="bad">الوقت ضيق: محتاج ${arHours(Math.ceil(r.built.needPerDay / 6) / 10)} في اليوم عشان تخلص قبل الامتحان.</p>` : ""}
      </div>
      <div class="card"><h3>يوم بيوم</h3>${rows || "<p>مفيش حاجة فاضلة، خلصت كل حاجة 🎉</p>"}</div>
      <p><button id="sdl">📥 نزّل الجدول</button></p>
      <p><button class="sec" id="sedit">تعديل الخطة</button> <button class="sec" id="sbk">رجوع</button></p>`);
    document.getElementById("sdl").onclick = async () => {
      const c = scheduleCanvas(p, r);
      const blob = await new Promise((res) => c.toBlob(res, "image/png"));
      if (!blob) return;
      const txt = "جدول مذاكرة " + p.course_title + " · امتحان " + p.exam_date + "\nhttps://sat-academy-eg.vercel.app/";
      await saveOrShare(blob, "sat-academy-plan.png", txt, "جدول مذاكرتي");
    };
    document.getElementById("sedit").onclick = () => renderForm();
    document.getElementById("sbk").onclick = () => go("profile");
  };

  if (getPlan()) renderPlan(); else renderForm();
}

const TG_BOT = "sat_acaemy_eg_bot";

async function loadTelegram() {
  const box = document.getElementById("tgbox");
  if (!box) return;
  const { data, error } = await sb.rpc("telegram_status");
  if (error) { const card = document.getElementById("tgcard"); if (card) card.remove(); return; }
  const row = Array.isArray(data) ? data[0] : data;
  if (row && row.linked) {
    box.innerHTML = `<p class="ok">✅ مربوط. هيوصلك إشعار لما ينزل محاضرة أو امتحان جديد، ودرجتك بعد كل امتحان.</p>`;
    return;
  }
  box.innerHTML = `<p class="muted">اربط تليجرام عشان يوصلك إشعار لما ينزل محاضرة أو امتحان جديد، ودرجتك بعد كل امتحان.</p><p><button id="tgbtn">اربط تليجرام</button></p>`;
  const b = document.getElementById("tgbtn");
  if (!b) return;
  b.onclick = async () => {
    const { data: code, error: e2 } = await sb.rpc("telegram_new_code");
    if (e2 || !code) { alert("جرّب تاني بعد شوية."); return; }
    const c = String(code);
    box.innerHTML = `<p>الكود بتاعك: <strong style="font-size:1.3em;letter-spacing:2px">${esc(c)}</strong></p>
      <p class="muted">دوس الزرار، هيفتحلك البوت، دوس Start وابعت الكود.</p>
      <p><a href="https://t.me/${TG_BOT}?start=${encodeURIComponent(c)}" target="_blank" rel="noopener"><button>افتح البوت وابعت الكود</button></a></p>
      <p><button class="sec" id="tgagain">تحققت من الربط</button></p>`;
    const again = document.getElementById("tgagain");
    if (again) again.onclick = () => loadTelegram();
  };
}

async function loadComments(videoId, box) {
  const { data, error } = await sb.rpc("lecture_comments_list", { p_video: videoId });
  if (error) { box.innerHTML = ""; return; }
  const rows = data || [];
  box.innerHTML = `<h4 style="margin:16px 0 6px">💬 سؤال أو تعليق (${rows.length})</h4>` +
    (rows.length ? rows.map((c) => `<div style="border-right:3px solid var(--border-soft);padding:6px 10px;margin:6px 0">
        <strong>${esc(c.name)}</strong> <span class="muted" style="font-size:.85em">${esc(new Date(c.created_at).toLocaleDateString("ar-EG"))}</span>
        <p style="margin:4px 0;white-space:pre-wrap">${esc(c.body)}</p></div>`).join("")
      : `<p class="muted">مفيش تعليقات لسه. اكتب أول واحد.</p>`) +
    `<p><textarea data-cbox="${videoId}" rows="2" placeholder="اكتب سؤالك أو تعليقك عن المحاضرة..." style="width:100%;box-sizing:border-box"></textarea></p>
     <p><button class="sec" data-csend="${videoId}">ابعت</button></p>`;
  const btn = box.querySelector(`[data-csend="${videoId}"]`);
  if (!btn) return;
  btn.onclick = async () => {
    const ta = box.querySelector(`[data-cbox="${videoId}"]`);
    const body = (ta && ta.value ? ta.value : "").trim();
    if (body.length < 2) return;
    btn.disabled = true;
    const { error: e2 } = await sb.rpc("add_lecture_comment", { p_video: videoId, p_body: body });
    if (e2) { btn.disabled = false; alert("مقدرتش أبعت التعليق. جرّب تاني."); return; }
    loadComments(videoId, box);
  };
}

async function lectureQuiz(courseId) {
  const { data, error } = await sb.rpc("quick_quiz", { p_course_id: courseId, p_limit: 8 });
  if (error) { alert("الاختبار السريع لسه بيتجهز. جرّب تاني بعد شوية."); return; }
  const rows = (data || []).filter((r) => Array.isArray(r.options) && r.options.length > 1 && typeof r.correct === "number");
  if (!rows.length) { alert("مفيش أسئلة كفاية في الكورس ده لسه. جرّب امتحان من امتحاناته الأول."); return; }
  const qs = rows.map((r) => {
    const opts = shuffle(r.options.map((o, i) => ({ o, i })));
    return { q: r.q, options: opts.map((x) => x.o), correct: opts.findIndex((x) => x.i === r.correct), explanation: r.explanation, topic: r.topic };
  });
  const total = qs.length;
  let cur = 0, right = 0, answered = false;
  const finish = () => {
    shell(`<h2>خلصت الاختبار السريع</h2><div class="card"><p style="font-size:1.35em"><strong>${right} / ${total}</strong> صح</p>
      <div class="bar"><div style="width:${total ? Math.round((100 * right) / total) : 0}%"></div></div>
      <p class="muted">الاختبار ده للمراجعة بس. مش بيتحسب في نقاطك ولا في محاولات الامتحان.</p>
      <button id="bk">رجوع للمحاضرات</button></div>`);
    document.getElementById("bk").onclick = () => go("videos");
  };
  const draw = () => {
    const q = qs[cur];
    shell(`<h2>⚡ اختبرني في المحاضرة</h2><div class="card">
      <p class="muted" id="qcnt">سؤال ${cur + 1} من ${total} · صح ${right}</p>
      <div class="bar"><div style="width:${Math.round((100 * cur) / total)}%"></div></div>
      <p style="margin-top:12px"><strong>${esc(q.q)}</strong></p>
      ${q.options.map((o, j) => `<label class="opt" data-opt="${j}"><input type="radio" name="lq" value="${j}">${esc(o)}</label>`).join("")}
      <div id="fb"></div></div>`);
    document.querySelectorAll("[data-opt]").forEach((el) => el.onclick = () => {
      if (answered) return;
      answered = true;
      const j = Number(el.dataset.opt);
      const ok = j === q.correct;
      if (ok) right++;
      const cntEl = document.getElementById("qcnt");
      if (cntEl) cntEl.textContent = `سؤال ${cur + 1} من ${total} · صح ${right}`;
      document.querySelectorAll("[data-opt]").forEach((x) => {
        const k = Number(x.dataset.opt);
        if (k === q.correct) { x.style.borderColor = "#2e9e5b"; x.style.background = "rgba(46,158,91,.12)"; }
        else if (k === j) { x.style.borderColor = "#c0392b"; x.style.background = "rgba(192,57,43,.10)"; }
      });
      document.getElementById("fb").innerHTML = `<p class="${ok ? "ok" : "bad"}" style="margin-top:10px">${ok ? "✔ صح" : "✘ غلط"}</p>
        ${!ok ? `<p class="ok">الإجابة الصح: ${esc(q.options[q.correct])}</p>` : ""}
        ${q.explanation ? `<p class="muted"><strong>الشرح:</strong> ${esc(q.explanation)}</p>` : ""}
        ${!ok && q.topic ? `<p class="muted"><strong>ركّز على:</strong> ${esc(q.topic)}</p>` : ""}
        <button id="nx">${cur + 1 < total ? "السؤال اللي بعده" : "خلصت"}</button>`;
      document.getElementById("nx").onclick = () => { answered = false; cur++; if (cur < total) draw(); else finish(); };
    });
  };
  draw();
}

function mistakesQuiz(rows) {
  const qs = shuffle(rows.slice()).slice(0, Math.min(10, rows.length)).map((r) => {
    const opts = shuffle(r.options.map((o, i) => ({ o, i })));
    return { id: r.id, q: r.q, options: opts.map((x) => x.o), correct: opts.findIndex((x) => x.i === r.correct), explanation: r.explanation, topic: r.topic };
  });
  const total = qs.length;
  let cur = 0, right = 0, answered = false;
  const finishQuiz = () => {
    shell(`<h2>خلصت الاختبار</h2><div class="card"><p style="font-size:1.35em"><strong>${right} / ${total}</strong> صح</p>
      <div class="bar"><div style="width:${total ? Math.round((100 * right) / total) : 0}%"></div></div>
      <p class="muted">الأسئلة اللي جاوبتها صح اتشالت من بنك الأخطاء.</p>
      <button id="bk">رجوع لبنك الأخطاء</button></div>`);
    document.getElementById("bk").onclick = () => go("mistakes");
  };
  const draw = () => {
    const q = qs[cur];
    shell(`<h2>اختبرني في غلطاتي</h2><div class="card">
      <p class="muted" id="qcnt">سؤال ${cur + 1} من ${total} · صح ${right}</p>
      <div class="bar"><div style="width:${Math.round((100 * cur) / total)}%"></div></div>
      <p style="margin-top:12px"><strong>${esc(q.q)}</strong></p>
      ${q.options.map((o, j) => `<label class="opt" data-opt="${j}"><input type="radio" name="mq" value="${j}">${esc(o)}</label>`).join("")}
      <div id="fb"></div></div>`);
    document.querySelectorAll("[data-opt]").forEach((el) => el.onclick = () => {
      if (answered) return;
      answered = true;
      const j = Number(el.dataset.opt);
      const ok = j === q.correct;
      if (ok) { right++; addCleared(q.id); }
      const cntEl = document.getElementById("qcnt");
      if (cntEl) cntEl.textContent = `سؤال ${cur + 1} من ${total} · صح ${right}`;
      document.querySelectorAll("[data-opt]").forEach((x) => {
        const k = Number(x.dataset.opt);
        if (k === q.correct) { x.style.borderColor = "#2e9e5b"; x.style.background = "rgba(46,158,91,.12)"; }
        else if (k === j) { x.style.borderColor = "#c0392b"; x.style.background = "rgba(192,57,43,.10)"; }
      });
      document.getElementById("fb").innerHTML = `<p class="${ok ? "ok" : "bad"}" style="margin-top:10px">${ok ? "✔ صح" : "✘ غلط"}</p>
        ${!ok ? `<p class="ok">الإجابة الصح: ${esc(q.options[q.correct])}</p>` : ""}
        ${q.explanation ? `<p class="muted"><strong>الشرح:</strong> ${esc(q.explanation)}</p>` : ""}
        ${!ok && q.topic ? `<p class="muted"><strong>ركّز على:</strong> ${esc(q.topic)}</p>` : ""}
        <button id="nx">${cur + 1 < total ? "السؤال اللي بعده" : "خلصت"}</button>`;
      document.getElementById("nx").onclick = () => { answered = false; cur++; if (cur < total) draw(); else finishQuiz(); };
    });
  };
  draw();
}

// ===== صورة النتيجة للمشاركة =====
function wrapLines(g, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = []; let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > maxWidth && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

async function shareResultImage({ title, score, total, pct }) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const F = (size, weight) => `${weight || "normal"} ${size}px "Segoe UI", Tahoma, Arial, system-ui, sans-serif`;
  g.fillStyle = "#14243d"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#e9a23b"; g.fillRect(0, 0, W, 16);
  g.fillStyle = "#2e9e5b"; g.fillRect(0, H - 16, W, 16);
  g.textAlign = "center"; g.direction = "rtl";
  g.fillStyle = "#ffffff"; g.font = F(58, "bold"); g.fillText("SAT Academy", W / 2, 150);
  g.fillStyle = "#9aa7b5"; g.font = F(34); g.fillText("منصة تعليمية", W / 2, 205);
  const name = (state.profile && state.profile.name) || "طالب";
  g.fillStyle = "#e9a23b"; g.font = F(52, "bold"); g.fillText(name, W / 2, 320);
  g.fillStyle = "#e8ecf0"; g.font = F(40);
  const tl = wrapLines(g, title, W - 160).slice(0, 3);
  tl.forEach((l, i) => g.fillText(l, W / 2, 400 + i * 56));
  const y = 400 + tl.length * 56 + 120;
  g.direction = "ltr"; g.fillStyle = "#ffffff"; g.font = F(140, "bold"); g.fillText(`${score} / ${total}`, W / 2, y); g.direction = "rtl";
  g.fillStyle = "#e9a23b"; g.font = F(92, "bold"); g.fillText(`${pct}%`, W / 2, y + 125);
  const bw = W - 240, bx = 120, by = y + 185;
  g.fillStyle = "#2b3a52"; g.fillRect(bx, by, bw, 26);
  g.fillStyle = pct >= 75 ? "#2e9e5b" : pct >= 50 ? "#e9a23b" : "#c0392b";
  g.fillRect(bx + bw - bw * (pct / 100), by, bw * (pct / 100), 26);
  const lab = pct >= 90 ? "ممتاز 🏆" : pct >= 75 ? "جيد جداً 👏" : pct >= 60 ? "جيد 👍" : pct >= 40 ? "محتاج شغل أكتر 💪" : "لسه في البداية 🚀";
  g.fillStyle = "#ffffff"; g.font = F(54, "bold"); g.fillText(lab, W / 2, by + 130);
  g.fillStyle = "#9aa7b5"; g.font = F(34); g.fillText("sat-academy-eg.vercel.app", W / 2, H - 130);
  g.fillStyle = "#e8ecf0"; g.font = F(30); g.fillText("حل امتحاناتك واعرف مستواك", W / 2, H - 78);
  const blob = await new Promise((res) => c.toBlob(res, "image/png"));
  if (!blob) throw new Error("تعذر تجهيز الصورة");
  const text = `${name} · ${title}: ${score}/${total} (${pct}%)\nhttps://sat-academy-eg.vercel.app/`;
  await saveOrShare(blob, "sat-academy-result.png", text, "نتيجتي في SAT Academy");
}

async function saveOrShare(blob, filename, text, shareTitle) {
  const file = new File([blob], filename, { type: "image/png" });
  let shared = false;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text, title: shareTitle || "SAT Academy" });
      shared = true;
    }
  } catch (e) { if (e && e.name === "AbortError") return; }
  if (shared) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch (e) {}
  alert(copied ? "نزلت الصورة على جهازك ونسخت النص. ارفعها في واتساب والصق النص." : "نزلت الصورة على جهازك. ارفعها في واتساب.");
}

// ===== شهادة إتمام المادة =====
function fitFont(g, text, maxWidth, startSize, weight, family) {
  let size = startSize;
  g.font = `${weight} ${size}px ${family}`;
  while (g.measureText(text).width > maxWidth && size > 26) { size -= 4; g.font = `${weight} ${size}px ${family}`; }
}

function certificateCanvas(course, name) {
  const W = 1240, H = 1754;
  const FAM = '"Segoe UI", Tahoma, Arial, system-ui, sans-serif';
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#fdfaf3"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#14243d"; g.lineWidth = 14; g.strokeRect(44, 44, W - 88, H - 88);
  g.strokeStyle = "#e9a23b"; g.lineWidth = 4; g.strokeRect(72, 72, W - 144, H - 144);
  g.textAlign = "center"; g.direction = "rtl";
  g.fillStyle = "#14243d"; g.font = `bold 64px ${FAM}`; g.fillText("SAT Academy", W / 2, 270);
  g.fillStyle = "#8a94a6"; g.font = `normal 32px ${FAM}`; g.fillText("منصة تعليمية", W / 2, 330);
  g.fillStyle = "#e9a23b"; g.fillRect(W / 2 - 90, 392, 180, 6);
  g.fillStyle = "#14243d"; g.font = `bold 84px ${FAM}`; g.fillText("شهادة إتمام", W / 2, 560);
  g.fillStyle = "#4a5568"; g.font = `normal 40px ${FAM}`; g.fillText("تشهد المنصة أن الطالب", W / 2, 720);
  fitFont(g, name, W - 260, 92, "bold", FAM);
  g.fillStyle = "#14243d"; g.fillText(name, W / 2, 870);
  g.font = `normal 40px ${FAM}`; g.fillStyle = "#4a5568"; g.fillText("قد أتم بنجاح مادة", W / 2, 980);
  fitFont(g, course, W - 260, 76, "bold", FAM);
  g.fillStyle = "#1d7a43"; g.fillText(course, W / 2, 1110);
  g.fillStyle = "#8a94a6"; g.font = `normal 34px ${FAM}`; g.fillText(new Date().toLocaleDateString("ar-EG"), W / 2, 1270);
  g.fillStyle = "#14243d"; g.font = `bold 36px ${FAM}`; g.fillText("من إعداد عبدالرحمن رمضان", W / 2, 1520);
  g.fillStyle = "#8a94a6"; g.font = `normal 30px ${FAM}`; g.fillText("sat-academy-eg.vercel.app", W / 2, 1590);
  return c;
}

function certificateView(course) {
  const name = (state.profile && state.profile.name) || "طالب";
  const c = certificateCanvas(course, name);
  shell(`<h2>🎓 شهادة إتمام</h2><div class="card">
    <div id="certprev"></div>
    <p class="muted">شهادة ${esc(course)} باسم ${esc(name)}.</p>
    <button id="certdl">تحميل الشهادة</button> <button id="certsh" class="sec">شارك</button> <button id="certbk" class="sec">رجوع</button></div>`);
  const img = new Image();
  img.src = c.toDataURL("image/png");
  img.style.cssText = "width:100%;border-radius:8px;border:1px solid var(--border-soft)";
  img.alt = "شهادة إتمام";
  document.getElementById("certprev").appendChild(img);
  const toBlob = () => new Promise((res) => c.toBlob(res, "image/png"));
  document.getElementById("certdl").onclick = async () => {
    const blob = await toBlob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "sat-academy-certificate.png";
    document.body.appendChild(a); a.click(); a.remove();
  };
  document.getElementById("certsh").onclick = async () => {
    const blob = await toBlob();
    await saveOrShare(blob, "sat-academy-certificate.png", `${name} أتم مادة ${course} على SAT Academy 🎓\nhttps://sat-academy-eg.vercel.app/`, "شهادتي في SAT Academy");
  };
  document.getElementById("certbk").onclick = () => go("courses");
}

async function start() {
  await loadProfile();
  if (!state.profile) return authView();
  if (state.prevSeen === undefined) {
    const { data: prev } = await sb.rpc("touch_seen");
    state.prevSeen = prev || null;
  }
  go(state.tab);
}
start();
