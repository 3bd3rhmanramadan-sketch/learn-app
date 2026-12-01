import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $app = document.getElementById("app");
const state = { profile: null, tab: "home", msg: "" };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const level = (p) => Math.floor(p / 100) + 1;
const toYouTubeId = (v) => {
  v = v.trim();
  const m = v.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : null;
};
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : "#");
const isAdmin = () => state.profile?.role === "admin";

async function loadProfile() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { state.profile = null; return; }
  const { data } = await sb.from("profiles").select("*").eq("id", user.id).single();
  state.profile = data;
}

function render(html) { $app.innerHTML = html; }
function flash(m) { state.msg = m; }
function msgHtml() { const m = state.msg; state.msg = ""; return m ? `<div class="msg">${esc(m)}</div>` : ""; }

function shell(inner) {
  const p = state.profile;
  const tabs = [["home", "الرئيسية"], ["videos", "المحاضرات"], ["exams", "الامتحانات"], ["books", "الكتب"], ["board", "المتصدرين"]];
  if (isAdmin()) tabs.push(["admin", "إدارة"]);
  render(`<header><strong>منصة التعلم</strong>
    <nav>${tabs.map(([k, l]) => `<button data-tab="${k}" class="${state.tab === k ? "on" : ""}">${l}</button>`).join("")}
    <button id="out" class="sec">خروج</button></nav></header>
    <main>${msgHtml()}${inner}</main>`);
  document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => go(b.dataset.tab));
  document.getElementById("out").onclick = async () => { await sb.auth.signOut(); state.profile = null; start(); };
}

async function go(tab) { state.tab = tab; await loadProfile(); (views[tab] || views.home)(); }

function authView() {
  render(`<main><div class="card"><h2>تسجيل الدخول</h2>${msgHtml()}
    <div id="nameRow" style="display:none"><label>الاسم</label><input id="name"></div>
    <label>الإيميل</label><input id="email" type="email" dir="ltr">
    <label>كلمة السر (٦ حروف على الأقل)</label><input id="pw" type="password" dir="ltr">
    <button id="login">دخول</button> <button id="signup" class="sec">حساب جديد</button></div></main>`);
  const val = (id) => document.getElementById(id).value.trim();
  document.getElementById("login").onclick = async () => {
    const { error } = await sb.auth.signInWithPassword({ email: val("email"), password: document.getElementById("pw").value });
    if (error) { flash("تعذر الدخول: " + error.message); authView(); } else start();
  };
  document.getElementById("signup").onclick = async () => {
    const row = document.getElementById("nameRow");
    if (row.style.display === "none") { row.style.display = "block"; flash(""); return; }
    const { error } = await sb.auth.signUp({ email: val("email"), password: document.getElementById("pw").value, options: { data: { name: val("name") || "طالب" } } });
    if (error) { flash("تعذر إنشاء الحساب: " + error.message); authView(); }
    else { flash("تم إنشاء الحساب. لو طُلب تأكيد الإيميل أكده ثم سجل الدخول."); start(); }
  };
}

const views = {
  async home() {
    const p = state.profile;
    const into = p.points % 100;
    shell(`<div class="card"><h2>أهلاً ${esc(p.name)}</h2>
      <p>المستوى <strong>${level(p.points)}</strong> · النقاط <strong>${p.points}</strong></p>
      <div class="bar"><div style="width:${into}%"></div></div>
      <p class="muted">باقي ${100 - into} نقطة للمستوى الجاي. المحاضرة بتديك نقاطها مرة واحدة، والامتحان بيديك ٥ نقاط لكل إجابة صح (أحسن نتيجة بس).</p></div>`);
  },
  async videos() {
    const [{ data: vids }, { data: done }] = await Promise.all([
      sb.from("videos").select("*").order("id"), sb.from("completions").select("video_id")]);
    const doneSet = new Set((done || []).map((d) => d.video_id));
    shell(`<h2>المحاضرات</h2>` + ((vids || []).map((v) => `<div class="card"><h3>${esc(v.title)}</h3>
      <div class="video">${v.video_url ? `<video controls playsinline preload="metadata" src="${esc(safeUrl(v.video_url))}" style="width:100%;height:100%"></video>` : `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.youtube_id)}" allowfullscreen loading="lazy"></iframe>`}</div>
      ${doneSet.has(v.id) ? `<span class="ok">✔ تمت (اتحسبت نقاطها)</span>` : `<button data-done="${v.id}">خلصت المحاضرة (+${v.points} نقطة)</button>`}</div>`).join("") || "<p>مفيش محاضرات لسه.</p>"));
    document.querySelectorAll("[data-done]").forEach((b) => b.onclick = async () => {
      const { data, error } = await sb.rpc("complete_video", { p_video: Number(b.dataset.done) });
      flash(error ? "حصل خطأ: " + error.message : data > 0 ? `+${data} نقطة` : "اتحسبت قبل كده");
      go("videos");
    });
  },
  async books() {
    const { data } = await sb.from("books").select("*").order("id");
    shell(`<h2>الكتب</h2>` + ((data || []).map((b) => `<div class="card"><a href="${esc(safeUrl(b.url))}" target="_blank" rel="noopener">${esc(b.title)}</a></div>`).join("") || "<p>مفيش كتب لسه.</p>"));
  },
  async board() {
    const { data } = await sb.rpc("leaderboard");
    shell(`<h2>المتصدرين</h2><div class="card">${(data || []).map((r, i) => `<p>${i + 1}. ${esc(r.name)} · مستوى ${level(r.points)} · ${r.points} نقطة</p>`).join("") || "لا يوجد بيانات"}</div>`);
  },
  async exams() {
    const [{ data: ex }, { data: at }] = await Promise.all([sb.from("exams").select("*").order("id"), sb.from("attempts").select("exam_id,score,total")]);
    const best = {};
    (at || []).forEach((a) => { if (!best[a.exam_id] || a.score > best[a.exam_id].score) best[a.exam_id] = a; });
    shell(`<h2>الامتحانات</h2>` + ((ex || []).map((e) => `<div class="card"><h3>${esc(e.title)}</h3>
      ${best[e.id] ? `<p class="muted">أحسن نتيجة: ${best[e.id].score}/${best[e.id].total}</p>` : ""}
      <button data-exam="${e.id}">ابدأ</button></div>`).join("") || "<p>مفيش امتحانات لسه.</p>"));
    document.querySelectorAll("[data-exam]").forEach((b) => b.onclick = () => takeExam(Number(b.dataset.exam)));
  },
  async admin() {
    const { data: students } = await sb.from("profiles").select("name,points,role").order("points", { ascending: false });
    const { data: exams } = await sb.from("exams").select("id,title");
    shell(`<h2>لوحة المعلم</h2>
      <div class="card"><h3>إضافة محاضرة</h3><input id="vt" placeholder="العنوان"><input id="vy" dir="ltr" placeholder="رابط يوتيوب (Unlisted)"><input id="vp" type="number" value="10"><button id="addv">إضافة</button></div>
      <div class="card"><h3>رفع فيديو من الموبايل</h3><input id="uvt" placeholder="العنوان"><input id="uvf" type="file" accept="video/*"><input id="uvp" type="number" value="10"><button id="upv">رفع</button></div>
      <div class="card"><h3>إضافة كتاب</h3><input id="bt" placeholder="العنوان"><input id="bu" dir="ltr" placeholder="رابط PDF (Google Drive مثلا)"><button id="addb">إضافة</button></div>
      <div class="card"><h3>إضافة امتحان</h3><input id="et" placeholder="عنوان الامتحان"><button id="adde">إنشاء</button></div>
      <div class="card"><h3>إضافة سؤال</h3><select id="qe">${(exams || []).map((e) => `<option value="${e.id}">${esc(e.title)}</option>`).join("")}</select>
        <textarea id="qt" placeholder="نص السؤال"></textarea>
        <textarea id="qo" placeholder="الاختيارات، كل اختيار في سطر"></textarea>
        <input id="qc" type="number" min="1" placeholder="رقم الإجابة الصح (١ = أول اختيار)"><button id="addq">إضافة</button></div>
      <div class="card"><h3>الطلاب</h3>${(students || []).map((s) => `<p>${esc(s.name)} · ${s.points} نقطة · مستوى ${level(s.points)}</p>`).join("")}</div>`);
    const v = (id) => document.getElementById(id).value.trim();
    const done = (error, m) => { flash(error ? "خطأ: " + error.message : m); go("admin"); };
    document.getElementById("addv").onclick = async () => {
      const y = toYouTubeId(v("vy")); if (!y) return flash("رابط يوتيوب غير صحيح"), go("admin");
      const { error } = await sb.from("videos").insert({ title: v("vt"), youtube_id: y, points: Number(v("vp")) || 10 }); done(error, "تمت الإضافة");
    };
    document.getElementById("upv").onclick = async () => {
      const f = document.getElementById("uvf").files[0];
      if (!f || !v("uvt")) return flash("اكتب العنوان واختار فيديو"), go("admin");
      const btn = document.getElementById("upv"); btn.disabled = true; btn.textContent = "جاري الرفع... استنى";
      const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".mp4";
      const up = await sb.storage.from("videos").upload(path, f, { contentType: f.type || "video/mp4" });
      if (up.error) return done(up.error);
      const url = sb.storage.from("videos").getPublicUrl(path).data.publicUrl;
      const { error } = await sb.from("videos").insert({ title: v("uvt"), youtube_id: "", video_url: url, points: Number(v("uvp")) || 10 }); done(error, "تم رفع الفيديو");
    };
    document.getElementById("addb").onclick = async () => {
      if (!/^https?:\/\//i.test(v("bu"))) return flash("الرابط لازم يبدأ بـ https"), go("admin");
      const { error } = await sb.from("books").insert({ title: v("bt"), url: v("bu") }); done(error, "تمت الإضافة");
    };
    document.getElementById("adde").onclick = async () => { const { error } = await sb.from("exams").insert({ title: v("et") }); done(error, "تم إنشاء الامتحان"); };
    document.getElementById("addq").onclick = async () => {
      const opts = v("qo").split("\n").map((x) => x.trim()).filter(Boolean); const c = Number(v("qc"));
      if (opts.length < 2 || !(c >= 1 && c <= opts.length)) return flash("اكتب اختيارين على الأقل ورقم إجابة صحيح"), go("admin");
      const { error } = await sb.from("questions").insert({ exam_id: Number(v("qe")), q: v("qt"), options: opts, correct: c - 1 }); done(error, "تمت إضافة السؤال");
    };
  },
};

async function takeExam(id) {
  const { data: qs, error } = await sb.rpc("get_questions", { p_exam: id });
  if (error || !qs?.length) { flash("الامتحان فاضي أو حصل خطأ"); return go("exams"); }
  shell(`<h2>الامتحان</h2>` + qs.map((q, i) => `<div class="card" data-q="${q.id}"><p><strong>${i + 1}. ${esc(q.q)}</strong></p>
    ${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}">${esc(o)}</label>`).join("")}</div>`).join("") + `<button id="sub">تسليم</button>`);
  document.getElementById("sub").onclick = async () => {
    const answers = qs.map((_, i) => { const c = document.querySelector(`input[name=q${i}]:checked`); return c ? Number(c.value) : -1; });
    const { data, error: e2 } = await sb.rpc("submit_exam", { p_exam: id, p_answers: answers });
    if (e2) { flash("خطأ: " + e2.message); return go("exams"); }
    flash(`نتيجتك ${data.score}/${data.total}${data.gained ? ` · +${data.gained} نقطة` : ""}`);
    go("exams");
  };
}

async function start() {
  await loadProfile();
  if (!state.profile) return authView();
  go(state.tab);
}
start();
