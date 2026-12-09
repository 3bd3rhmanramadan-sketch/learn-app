/* ================= المنصة (نسخة عرض تجريبية) ================= */

const app = document.getElementById('app');

const S = {
  screen: 'login',
  view: 'home',
  name: STUDENT.name,
  points: STUDENT.points,
  subjectId: null,
  lectureId: null,
  examId: null,
  tab: 'lectures',
  answers: [],
  qi: 0,
  timeLeft: 0,
  timer: null,
  lastResult: null,
  mistakes: SEED_MISTAKES.slice(),
  certs: SEED_CERTIFICATES.slice(),
  done: {},
  certId: null,
  startedAt: null,
  subDays: 18,
  codes: [],
  lockPreview: null,
  pay: null,
  payLog: []
};

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M6 10.5V20h12v-9.5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 3v18"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5H5v2a3 3 0 0 0 3 3"/><path d="M16 5h3v2a3 3 0 0 1-3 3"/><path d="M12 13v4"/><path d="M9 21h6"/>',
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  cap: '<path d="M2 9l10-4 10 4-10 4z"/><path d="M6 11.5V17c0 1.5 3 2.5 6 2.5s6-1 6-2.5v-5.5"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
  pen: '<path d="m4 20 1-4L17 4l3 3L8 19z"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  key: '<circle cx="8" cy="12" r="3.6"/><path d="M11.6 12H21M17.5 12v3.5M20.5 12v2.5"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><path d="M16 11.5a3 3 0 1 0 0-6"/><path d="M17.5 19.5a5.5 5.5 0 0 0-2.2-4.4"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18"/><circle cx="17" cy="15" r="1.2" fill="currentColor" stroke="none"/>',
  barcode: '<path d="M4 5v14M8 5v14M12 5v9M16 5v14M20 5v14"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 14.5h4"/>'
};
function icon(name, size) {
  const z = size || 20;
  return '<svg viewBox="0 0 24 24" width="' + z + '" height="' + z + '" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}
function rich(t) {
  return esc(t).replace(/([\u2212(]?[A-Za-z0-9][A-Za-z0-9\u00B2\u00B3+\-=().\/\u00D7\u2212 ]*[A-Za-z0-9\u00B2\u00B3)])/g,
    '<bdi dir="ltr">$1</bdi>');
}

const subj = (id) => SUBJECTS.find((s) => s.id === id);
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

function levelOf(points) {
  const size = 160;
  const level = Math.floor(points / size) + 1;
  const inLevel = points % size;
  return { level, inLevel, size, pct: inLevel / size, left: size - inLevel };
}
function isDone(s, lec) {
  return S.done[lec.id] !== undefined ? S.done[lec.id] : !!lec.done;
}
function subjectProgress(s) {
  const total = s.lectures.length;
  const done = s.lectures.filter((l) => isDone(s, l)).length;
  return { done, total, pct: total ? done / total : 0 };
}

/* ---------------- subscriptions ---------------- */
function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d; }
function fmtDate(d) { return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); }
function mySub() {
  if (S.subDays === null) return { state: 'none', label: 'لسه مفعّلش', days: 0, date: null };
  if (S.subDays > 0) return { state: 'active', label: 'مفعّل', days: S.subDays, date: addDays(S.subDays) };
  return { state: 'expired', label: 'منتهي', days: S.subDays, date: addDays(S.subDays) };
}
function isActive() { return S.subDays !== null && S.subDays > 0; }
function lockState() {
  if (S.lockPreview) return { locked: S.lockPreview.days === null || S.lockPreview.days <= 0, who: S.lockPreview.name, days: S.lockPreview.days };
  return { locked: !isActive(), who: S.name, days: S.subDays };
}
function centerStudents() {
  return CENTER_STUDENTS.map((st, i) => {
    const name = i === 0 ? S.name : st.name;
    const days = i === 0 ? S.subDays : st.days;
    const state = days === null ? 'none' : (days > 0 ? 'active' : 'expired');
    return { name, days, state, date: days === null ? null : addDays(days) };
  });
}
function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (n) => Array.from({ length: n }, () => A[Math.floor(Math.random() * A.length)]).join('');
  let c;
  do { c = 'MST-' + seg(4) + '-' + seg(2); } while (S.codes.some((x) => x.code === c));
  return c;
}
function generateCodes() {
  for (let i = 0; i < 5; i++) S.codes.unshift({ code: newCode(), used: false, at: null });
  toast('اتولدت 5 أكواد — انسخها وسلّمها للطلاب');
  render();
}
function copyCode(code) {
  const ok = () => toast('تم نسخ الكود ' + code);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(ok).catch(() => legacyCopy(code, ok));
  } else legacyCopy(code, ok);
}
function legacyCopy(code, ok) {
  const ta = document.createElement('textarea');
  ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); ok(); } catch (e) { toast('الكود: ' + code); }
  ta.remove();
}
function redeem() {
  const el = $('#codeInput');
  const v = (el && el.value || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!v) { toast('اكتب الكود الأول'); return; }
  const c = S.codes.find((x) => x.code === v && !x.used);
  if (!c) { toast('الكود غلط أو مستخدم قبل كده'); return; }
  c.used = true; c.at = new Date();
  const base = S.subDays && S.subDays > 0 ? S.subDays : 0;
  S.subDays = base + SUB_DAYS;
  toast('تم تفعيل الاشتراك ✓ لحد ' + fmtDate(addDays(S.subDays)));
  render();
}
function previewStudent(name, days) { S.lockPreview = { name, days }; S.subjectId = 'math'; go('course'); }
function closePreview() { S.lockPreview = null; go('center'); }
function subBanner() {
  if (isActive()) return '';
  return '<div class="banner" onclick="startPay()"><div class="bi">' + icon('lock', 18) + '</div>' +
    '<div style="flex:1"><b>اشتراكك ' + (S.subDays === null ? 'غير مفعّل' : 'منتهي') + '</b>' +
    '<span>الكورسات مقفولة — اشترك أو فعّل كود</span></div><div class="chev">‹</div></div>';
}
function subCard() {
  const sub = mySub();
  const tone = sub.state === 'active' ? 'ok' : (sub.state === 'expired' ? 'bad' : 'none');
  return '<div class="subcard ' + (tone === 'ok' ? '' : tone) + '">' +
    '<div class="subhead"><b>اشتراكك</b><span class="pill ' + tone + '">' + sub.label + '</span></div>' +
    (sub.state === 'active'
      ? '<div class="subline">مفعّل حتى <b>' + fmtDate(sub.date) + '</b> · باقي ' + sub.days + ' يوم</div>'
      : '<div class="subline">' + (sub.state === 'expired' ? 'انتهى يوم <b>' + fmtDate(sub.date) + '</b>' : 'مفيش اشتراك على الحساب ده') +
        ' — المحاضرات والامتحانات مقفولة</div>') +
    (sub.state === 'active'
      ? ''
      : '<button class="btn" style="margin-top:12px" onclick="startPay()">' + icon('key', 18) + ' اشترك دلوقتي · من ' + fmt(PLANS[0].price) + ' ج.م</button>') +
    '<div class="subrow"><input id="codeInput" placeholder="عندك كود؟ اكتبه هنا" autocomplete="off">' +
    '<button class="btn small" onclick="redeem()">تفعيل</button></div>' +
    (sub.state === 'active'
      ? '<button class="btn ghost small" style="width:100%;margin-top:8px" onclick="startPay()">تجديد الاشتراك بالدفع</button>'
      : '') + '</div>';
}
function lockScreen(s, lock) {
  return '<div class="screen">' +
    (S.lockPreview ? '<div class="strip">معاينة: كورسات ' + esc(lock.who) + ' — ' +
      (lock.days === null ? 'اشتراك غير مفعّل' : 'الاشتراك منتهي') + '</div>' : '') +
    '<div class="topbar"><button class="iconbtn back" onclick="' + (S.lockPreview ? 'closePreview()' : 'tab(\'courses\')') + '">›</button>' +
    '<h2>' + esc(s.name) + '</h2><span style="width:40px"></span></div>' +
    '<div class="lockcard"><div class="lockicon">' + icon('lock', 26) + '</div>' +
      '<h2>الكورسات مقفولة</h2>' +
      '<p>' + (lock.days === null ? 'مفيش اشتراك مفعّل على الحساب ده.' : 'الاشتراك انتهى يوم ' + fmtDate(addDays(lock.days)) + '.') +
      ' فعّل اشتراكك بكود من الأكاديمية عشان تفتح المحاضرات والامتحانات كلها.</p>' +
      '<div class="lockcta">' +
        (S.lockPreview
          ? '<button class="btn ghost" onclick="closePreview()">رجوع للوحة المركز</button>'
          : '<button class="btn" onclick="startPay()">' + icon('key', 18) + ' اشترك دلوقتي</button>' +
            '<button class="btn ghost" onclick="tab(\'profile\')">عندي كود — فعّل الاشتراك</button>' +
            '<button class="btn ghost" onclick="go(\'center\')">لوحة المركز (توليد أكواد)</button>') +
      '</div></div></div>';
}

function totalDoneLectures() {
  let n = 0;
  SUBJECTS.forEach((s) => s.lectures.forEach((l) => { if (isDone(s, l)) n++; }));
  return n;
}
function rankOf() {
  const all = LEADERBOARD.concat([{ name: S.name, points: S.points, me: true }]).sort((a, b) => b.points - a.points);
  return { list: all, rank: all.findIndex((x) => x.me) + 1, total: all.length };
}
function initials(name) {
  const p = name.trim().split(/\s+/);
  return (p[0] || '؟')[0] + (p[1] ? p[1][0] : '');
}
const AV = ['#0f766e', '#7c5cd6', '#c2410c', '#1d4ed8', '#0b4f4a', '#9a6512', '#be185d', '#0e7490'];
const avColor = (n) => AV[Math.abs([...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0)) % AV.length];

function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

function ring(pct, level, size = 62) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r, cx = size / 2;
  return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px">' +
    '<svg width="' + size + '" height="' + size + '">' +
    '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="5"/>' +
    '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="#f2b04a" stroke-width="5" stroke-linecap="round" ' +
    'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct)).toFixed(1) + '"/></svg>' +
    '<div class="lvl">' + level + '<small>مستوى</small></div></div>';
}

function scoreRing(pct) {
  const size = 150, r = (size - 14) / 2, c = 2 * Math.PI * r, cx = size / 2;
  const color = pct >= 0.5 ? '#0f766e' : '#d0503f';
  return '<div class="score" style="width:' + size + 'px;height:' + size + 'px">' +
    '<svg width="' + size + '" height="' + size + '">' +
    '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="#eef4f3" stroke-width="12"/>' +
    '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="12" stroke-linecap="round" ' +
    'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct)).toFixed(1) + '"/></svg>' +
    '<div class="v">' + Math.round(pct * 100) + '%<small>النتيجة</small></div></div>';
}

/* ---------------- navigation ---------------- */
function go(screen, extra) {
  clearInterval(S.timer); S.timer = null;
  if (extra) Object.assign(S, extra);
  S.screen = screen;
  window.scrollTo({ top: 0 });
  render();
}
function tab(view) {
  S.view = view;
  go(view === 'profile' ? 'profile' : view);
}
function openSubject(id) { S.subjectId = id; S.tab = 'lectures'; go('course'); }
function openLecture(id) { S.lectureId = id; go('lecture'); }

/* ---------------- screens ---------------- */
const SCREENS = {};

SCREENS.login = function () {
  return '<div class="login">' +
    '<div class="brand">' +
      '<div class="logo">م</div>' +
      '<h1>' + esc(CONFIG.school) + '</h1>' +
      '<div class="tag">' + esc(CONFIG.tagline) + '</div>' +
    '</div>' +
    '<div class="feats">' +
      '<div class="feat"><span class="i">' + icon('play', 15) + '</span> محاضرات بالفيديو مع متابعة نسبة المشاهدة</div>' +
      '<div class="feat"><span class="i">' + icon('check', 15) + '</span> امتحانات بتصحيح فوري وبنك أخطاء ذكي</div>' +
      '<div class="feat"><span class="i">' + icon('trophy', 15) + '</span> نقاط ومستويات ومتصدرين أسبوعي وشهادة إتمام</div>' +
    '</div>' +
    '<form onsubmit="startDemo(event)">' +
      '<input id="nm" value="' + esc(S.name) + '" placeholder="اكتب اسمك" autocomplete="off">' +
      '<button class="btn" type="submit">ابدأ التجربة</button>' +
      '<div class="note">نسخة تجريبية للعرض — مفيش تسجيل دخول<br>دوس «ابدأ التجربة» وهتدخل على طول باسم الطالب</div>' +
    '</form></div>';
};
function startDemo(e) {
  e.preventDefault();
  const v = ($('#nm') && $('#nm').value || '').trim();
  S.name = v || STUDENT.name;
  S.view = 'home';
  go('home');
}

SCREENS.home = function () {
  const lv = levelOf(S.points), rk = rankOf();
  const resume = subj('math').lectures.find((l) => !isDone(subj('math'), l));
  return '<div class="screen">' +
    '<div class="topbar"><span style="width:40px"></span>' +
      '<h2>' + esc(CONFIG.school) + '</h2>' +
      '<button class="iconbtn" onclick="tab(\'profile\')">' + icon('user') + '</button></div>' +

    '<div class="hero">' +
      '<div class="hero-top">' + ring(lv.pct, lv.level) +
        '<div><h1>أهلاً، ' + esc(S.name.split(' ')[0]) + '</h1>' +
        '<div class="sub">فاضل ' + fmt(lv.left) + ' نقطة للمستوى ' + (lv.level + 1) + '</div></div></div>' +
      '<div class="hero-stats">' +
        '<div class="stat"><b>' + fmt(S.points) + '</b><span>نقطة</span></div>' +
        '<div class="stat"><b>#' + rk.rank + '</b><span>ترتيبك</span></div>' +
        '<div class="stat"><b>' + totalDoneLectures() + '</b><span>محاضرة مكتملة</span></div>' +
      '</div></div>' +

    subBanner() +
    '<div class="ann"><b>' + icon('bell', 15) + ' ' + esc(ANNOUNCEMENT.title) + '</b><p>' + esc(ANNOUNCEMENT.body) + '</p></div>' +

    (resume ? '<div class="sec"><h3>أكمل من حيث توقفت</h3></div>' +
      '<div class="resume" onclick="openSubject(\'math\');openLecture(\'' + resume.id + '\')">' +
        '<div class="thumb"><i>' + icon('play', 20) + '</i></div>' +
        '<div class="t"><b>' + esc(resume.title) + '</b><span>الرياضيات · ' + resume.dur + '</span></div>' +
        '<div class="chev">‹</div></div>' : '') +

    '<div class="sec"><h3>موادك</h3><span class="link" onclick="tab(\'courses\')">كل المواد</span></div>' +
    '<div class="grid2">' + SUBJECTS.map((s) => {
      const p = subjectProgress(s);
      return '<div class="subj" onclick="openSubject(\'' + s.id + '\')">' +
        (!isActive() ? '<div class="lockmark">' + icon('lock', 14) + '</div>' : '') +
        '<div class="ic" style="background:' + s.soft + ';color:' + s.color + '">' + s.glyph + '</div>' +
        '<b>' + esc(s.name) + '</b><small>' + esc(s.teacher) + '</small>' +
        '<div class="bar"><i style="width:' + Math.round(p.pct * 100) + '%"></i></div>' +
        '<div class="pct"><span>' + p.done + ' من ' + p.total + ' محاضرة</span><span>' + Math.round(p.pct * 100) + '%</span></div></div>';
    }).join('') + '</div>' +

    '<div class="sec"><h3>أدواتك</h3></div>' +
    '<div class="rows">' +
      '<div class="row" onclick="go(\'center\')"><div class="ic" style="background:#e6f4f1;color:#0f766e">' + icon('users', 17) + '</div><div class="t"><b>لوحة المركز</b>' +
        '<span>اشتراكات الطلاب · الإيراد · توليد أكواد</span></div><div class="chev">‹</div></div>' +
      '<div class="row" onclick="go(\'mistakes\')"><div class="ic">' + icon('x', 17) + '</div><div class="t"><b>بنك الأخطاء</b>' +
        '<span>' + S.mistakes.length + ' سؤال محتاج مراجعة</span></div><div class="chev">‹</div></div>' +
      '<div class="row" onclick="go(\'certs\')"><div class="ic">' + icon('cap', 17) + '</div><div class="t"><b>شهاداتك</b>' +
        '<span>' + S.certs.length + ' شهادة إتمام</span></div><div class="chev">‹</div></div>' +
      '<div class="row" onclick="go(\'plan\')"><div class="ic">' + icon('cal', 17) + '</div><div class="t"><b>جدول المذاكرة</b>' +
        '<span>خطة الأسبوع كاملة</span></div><div class="chev">‹</div></div>' +
    '</div>' +
    '<div class="demo-note">نسخة تجريبية للعرض — كل الأسماء والبيانات هنا نموذجية، ومفيش أي دفع حقيقي</div>' +
    '</div>';
};

SCREENS.courses = function () {
  return '<div class="screen">' +
    '<div class="topbar"><h2>الكورسات</h2><span style="width:40px"></span><span style="width:40px"></span></div>' +
    '<div class="rows">' + SUBJECTS.map((s) => {
      const p = subjectProgress(s);
      return '<div class="row" onclick="openSubject(\'' + s.id + '\')">' +
        '<div class="ic" style="background:' + s.soft + ';color:' + s.color + '">' + s.glyph + '</div>' +
        '<div class="t"><b>' + esc(s.name) + '</b><span>' + esc(s.teacher) + ' · ' + p.done + '/' + p.total + ' محاضرة</span>' +
        '<div class="bar" style="margin-top:6px"><i style="width:' + Math.round(p.pct * 100) + '%"></i></div></div>' +
        '<div class="chev">‹</div></div>';
    }).join('') + '</div></div>';
};

SCREENS.course = function () {
  const s = subj(S.subjectId), p = subjectProgress(s);
  const lock = lockState();
  if (lock.locked) return lockScreen(s, lock);
  const tabs = [['lectures', 'المحاضرات'], ['exams', 'الامتحانات'], ['files', 'الملفات']];
  let body = '';
  if (S.tab === 'lectures') {
    body = '<div class="rows">' + s.lectures.map((l, i) => {
      const done = isDone(s, l);
      return '<div class="row ' + (done ? 'done' : '') + '" onclick="openLecture(\'' + l.id + '\')">' +
        '<div class="ic">' + icon(done ? 'check' : 'play', 16) + '</div>' +
        '<div class="t"><b>' + (i + 1) + '. ' + esc(l.title) + '</b><span>' + l.dur + (done ? ' · تمت' : ' · فيديو') + '</span></div>' +
        '<div class="chev">‹</div></div>';
    }).join('') + '</div>';
  } else if (S.tab === 'exams') {
    body = s.exams.map((e) => '<div class="rows" style="margin-bottom:12px"><div class="row" onclick="startExam(\'' + e.id + '\')">' +
      '<div class="ic" style="background:' + s.soft + ';color:' + s.color + '">' + icon('pen', 16) + '</div>' +
      '<div class="t"><b>' + esc(e.title) + '</b><span>' + e.questions.length + ' سؤال · ' + e.minutes + ' دقائق · ' + e.attempts + ' محاولات</span></div>' +
      '<div class="chev">‹</div></div></div>').join('');
  } else {
    body = '<div class="rows">' + s.files.map((f) => '<div class="row" onclick="toast(\'الملفات بتفتح في المنصة الكاملة\')">' +
      '<div class="ic">' + icon('doc', 16) + '</div><div class="t"><b>' + esc(f.title) + '</b><span>' + f.size + '</span></div>' +
      '<div class="chev">‹</div></div>').join('') + '</div>';
  }
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="tab(\'courses\')">›</button>' +
      '<h2>' + esc(s.name) + '</h2><span style="width:40px"></span></div>' +
    '<div class="resume" style="margin-bottom:6px">' +
      '<div class="ic" style="width:44px;height:44px;border-radius:14px;background:' + s.soft + ';color:' + s.color +
        ';display:grid;place-items:center;font-weight:700">' + s.glyph + '</div>' +
      '<div class="t"><b>' + esc(s.teacher) + '</b><span>' + p.done + ' من ' + p.total + ' محاضرة · ' +
        Math.round(p.pct * 100) + '%</span></div>' +
      '<button class="btn small ghost" onclick="go(\'certs\')">شهادتك</button></div>' +
    '<div class="tabs">' + tabs.map((t) => '<button class="' + (S.tab === t[0] ? 'on' : '') +
      '" onclick="S.tab=\'' + t[0] + '\';render()">' + t[1] + '</button>').join('') + '</div>' +
    body + '</div>';
};

SCREENS.lecture = function () {
  const s = subj(S.subjectId);
  const l = s.lectures.find((x) => x.id === S.lectureId);
  const done = isDone(s, l);
  const idx = s.lectures.findIndex((x) => x.id === l.id);
  const next = s.lectures[idx + 1];
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="openSubject(\'' + s.id + '\')">›</button>' +
      '<h2>' + esc(s.name) + '</h2><span style="width:40px"></span></div>' +
    '<div class="player"><video id="vid" controls playsinline preload="metadata" poster="assets/poster.jpg" src="assets/lecture.mp4"></video>' +
      '<div class="badge">' + (done ? '✓ تمت المشاهدة' : 'محاضرة مسجلة') + '</div></div>' +
    '<div class="lec-meta"><h1>' + esc(l.title) + '</h1>' +
      '<div class="m"><span>المدرس: <b>' + esc(s.teacher) + '</b></span><span>المدة: <b>' + l.dur + '</b></span>' +
      '<span>النقاط: <b>+15</b></span></div></div>' +
    '<div class="progress-note" id="pnote">' +
      (done ? '✓ خلصت المحاضرة دي واتحسبت نقاطها.' : 'شوف الفيديو للآخر عشان تتحسب لك نقاط المحاضرة وتتحسب في تقدمك.') +
      '<br><span style="opacity:.7;font-size:11.5px">الفيديو ده عيّنة من نسخة العرض التجريبية.</span></div>' +
    '<div style="margin-top:16px;display:flex;flex-direction:column;gap:10px">' +
      (next ? '<button class="btn" onclick="openLecture(\'' + next.id + '\')">الدرس التالي</button>' : '') +
      '<button class="btn ghost" onclick="finishLecture()">' + (done ? 'تمت بالفعل ✓' : 'خلصت المحاضرة (+15 نقطة)') + '</button>' +
    '</div></div>';
};

SCREENS.examIntro = function () { return SCREENS.examQ(); };

function startExam(id) {
  let exam = null, subject = null;
  SUBJECTS.forEach((s) => s.exams.forEach((e) => { if (e.id === id) { exam = e; subject = s; } }));
  S.examId = id; S.subjectId = subject.id;
  S.answers = new Array(exam.questions.length).fill(null);
  S.qi = 0; S.timeLeft = exam.minutes * 60; S.startedAt = Date.now();
  go('exam');
}

function currentExam() {
  let exam = null;
  SUBJECTS.forEach((s) => s.exams.forEach((e) => { if (e.id === S.examId) exam = e; }));
  return exam;
}

SCREENS.exam = function () {
  const exam = currentExam(), q = exam.questions[S.qi];
  const letters = ['أ', 'ب', 'ج', 'د'];
  if (!S.timer) {
    S.timer = setInterval(() => {
      S.timeLeft--;
      const t = $('#timer');
      if (t) {
        t.textContent = mmss(Math.max(S.timeLeft, 0));
        if (S.timeLeft <= 60) t.classList.add('low');
      }
      if (S.timeLeft <= 0) { clearInterval(S.timer); S.timer = null; submitExam(); }
    }, 1000);
  }
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="cancelExam()">›</button>' +
      '<h2>' + esc(exam.title) + '</h2><span style="width:40px"></span></div>' +
    '<div class="qhead"><span>سؤال ' + (S.qi + 1) + ' من ' + exam.questions.length + '</span>' +
      '<span class="timer" id="timer">' + mmss(S.timeLeft) + '</span></div>' +
    '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(((S.qi) / exam.questions.length) * 100) + '%"></i></div>' +
    '<div class="qcard"><div class="qnum">اختر الإجابة الصحيحة</div>' +
      '<h2>' + rich(q.q) + '</h2>' +
      q.options.map((o, i) => '<button class="opt ' + (S.answers[S.qi] === i ? 'sel' : '') + '" onclick="pick(' + i + ')">' +
        '<span class="k">' + letters[i] + '</span><span>' + rich(o) + '</span></button>').join('') +
    '</div>' +
    '<div style="margin-top:16px;display:flex;gap:10px">' +
      (S.qi > 0 ? '<button class="btn ghost" onclick="prevQ()">السابق</button>' : '') +
      '<button class="btn" onclick="nextQ()">' + (S.qi === exam.questions.length - 1 ? 'سلّم الامتحان' : 'التالي') + '</button>' +
    '</div></div>';
};

function pick(i) { S.answers[S.qi] = i; render(); }
function nextQ() {
  const exam = currentExam();
  if (S.answers[S.qi] === null) { toast('اختر إجابة الأول'); return; }
  if (S.qi === exam.questions.length - 1) return submitExam();
  S.qi++; render();
}
function prevQ() { if (S.qi > 0) { S.qi--; render(); } }
function cancelExam() {
  clearInterval(S.timer); S.timer = null;
  const exam = currentExam();
  if (S.answers.some((a) => a !== null) && !confirmLeave()) return;
  openSubject(S.subjectId);
}
function confirmLeave() { return true; }

function submitExam() {
  clearInterval(S.timer); S.timer = null;
  const exam = currentExam();
  let correct = 0;
  const rows = exam.questions.map((q, i) => {
    const ok = S.answers[i] === q.correct;
    if (ok) correct++;
    else S.mistakes.push({
      subject: subj(S.subjectId).name, exam: exam.title, q: q.q,
      chosen: q.options[S.answers[i]] || 'لم تُجب', correct: q.options[q.correct], why: q.why
    });
    return { q, ok, chosen: S.answers[i] };
  });
  const pct = correct / exam.questions.length;
  const gain = Math.round(pct * 60) + (pct >= 0.5 ? 20 : 0);
  S.points += gain;
  const passed = pct >= 0.5;
  if (passed) {
    const s = subj(S.subjectId);
    if (!S.certs.some((c) => c.subject === s.name && c.exam === exam.title)) {
      S.certs.push({
        id: 'cert-' + exam.id + '-' + Date.now(), subject: s.name, title: exam.title,
        date: new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }),
        pct: Math.round(pct * 100), exam: exam.title
      });
    }
  }
  S.lastResult = { rows, correct, total: exam.questions.length, pct, gain, passed, exam: exam.title };
  go('result');
}

SCREENS.result = function () {
  const r = S.lastResult;
  return '<div class="screen">' +
    '<div class="topbar"><h2>نتيجة الامتحان</h2><span style="width:40px"></span><span style="width:40px"></span></div>' +
    '<div class="result">' + scoreRing(r.pct) +
      '<div class="plus">+' + r.gain + ' نقطة</div>' +
      '<p style="font-size:13px;color:var(--muted)">جاوبت ' + r.correct + ' صح من ' + r.total + ' · ' +
        esc(r.exam) + '</p></div>' +
    (r.passed ? '<div class="progress-note ok">' + icon('cap', 16) + ' مبروك! شهادة إتمام الامتحان ده اتضافت لشهاداتك.</div>' : '') +
    '<div class="sec"><h3>مراجعة الإجابات</h3></div>' +
    '<div class="rows">' + r.rows.map((row, i) => '<div class="row" style="align-items:flex-start">' +
      '<div class="ic" style="background:' + (row.ok ? '#e8f6f0;color:#12805f' : '#fdf1ef;color:#d0503f') + '">' +
        (row.ok ? '✓' : '✗') + '</div>' +
      '<div class="t"><b>' + rich(row.q.q) + '</b>' +
        '<span>إجابتك: ' + rich(row.q.options[row.chosen] || 'لم تُجب') + '</span>' +
        (row.ok ? '' : '<div class="explain">الإجابة الصح: <b>' + rich(row.q.options[row.q.correct]) + '</b><br>' + rich(row.q.why) + '</div>') +
      '</div></div>').join('') + '</div>' +
    '<div style="margin-top:16px;display:flex;flex-direction:column;gap:10px">' +
      '<button class="btn" onclick="go(\'mistakes\')">راجع بنك الأخطاء</button>' +
      '<button class="btn ghost" onclick="openSubject(\'' + S.subjectId + '\')">رجوع للمادة</button>' +
    '</div></div>';
};

SCREENS.mistakes = function () {
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="tab(\'home\')">›</button><h2>بنك الأخطاء</h2><span style="width:40px"></span></div>' +
    '<p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">الأسئلة اللي جاوبت عليها غلط. لما تجاوبها صح في محاولة جديدة بتتشال من هنا.</p>' +
    (S.mistakes.length ? S.mistakes.map((m) => '<div class="rows" style="margin-bottom:12px"><div class="row" style="align-items:flex-start">' +
      '<div class="ic" style="background:#fdf1ef;color:#d0503f">✗</div>' +
      '<div class="t"><b>' + rich(m.q) + '</b><span>' + esc(m.subject) + ' · ' + esc(m.exam) + '</span>' +
      '<div class="explain">إجابتك: ' + rich(m.chosen) + '<br>الإجابة الصح: <b>' + rich(m.correct) + '</b><br>' + rich(m.why) + '</div>' +
      '</div></div></div>').join('') : '<div class="empty">مفيش أخطاء محفوظة 👌</div>') +
    '</div>';
};

SCREENS.leaderboard = function () {
  const { list, rank } = rankOf();
  const top = list.slice(0, 3);
  const order = [top[1], top[0], top[2]];
  return '<div class="screen">' +
    '<div class="topbar"><h2>المتصدرين</h2><span style="width:40px"></span><span style="width:40px"></span></div>' +
    '<p style="font-size:12.5px;color:var(--muted);text-align:center;margin-bottom:6px">ترتيب الأسبوع · بيتصفّر كل يوم سبت</p>' +
    '<div class="podium">' + order.map((p, i) => {
      const place = list.indexOf(p) + 1;
      return '<div class="pod ' + (place === 1 ? 'p1' : '') + '">' +
        '<div class="av" style="background:' + avColor(p.name) + '">' + esc(initials(p.name)) + '</div>' +
        '<b>' + esc(p.name) + '</b><span>' + fmt(p.points) + ' نقطة</span>' +
        '<div style="font-size:18px;margin-top:2px">' + ['🥇', '🥈', '🥉'][place - 1] + '</div></div>';
    }).join('') + '</div>' +
    '<div class="rows">' + list.map((p, i) => '<div class="rank-row ' + (p.me ? 'me' : '') + '">' +
      '<div class="n">' + (i + 1) + '</div>' +
      '<div class="av" style="background:' + avColor(p.name) + '">' + esc(initials(p.name)) + '</div>' +
      '<b>' + esc(p.name) + (p.me ? ' (أنت)' : '') + '</b><span>' + fmt(p.points) + '</span></div>').join('') + '</div>' +
    '<div class="demo-note">أسماء ونتائج نموذجية للعرض</div></div>';
};

SCREENS.certs = function () {
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="tab(\'home\')">›</button><h2>شهاداتك</h2><span style="width:40px"></span></div>' +
    (S.certs.length ? S.certs.map((c) => '<div class="rows" style="margin-bottom:12px"><div class="row" onclick="openCert(\'' + c.id + '\')">' +
      '<div class="ic" style="background:#fdf6e6;color:#9a6512">' + icon('cap', 17) + '</div>' +
      '<div class="t"><b>' + esc(c.subject) + ' — ' + esc(c.title) + '</b><span>' + esc(c.date) + ' · ' + c.pct + '%</span></div>' +
      '<div class="chev">‹</div></div></div>').join('') : '<div class="empty">لسه مفيش شهادات</div>') +
    '<div class="progress-note" style="margin-top:6px">الشهادة بتتفتح لما تنجح في امتحان المادة بنسبة 50% أو أكتر.</div></div>';
};

function openCert(id) { S.certId = id; go('cert'); }

SCREENS.cert = function () {
  const c = S.certs.find((x) => x.id === S.certId) || S.certs[0];
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="go(\'certs\')">›</button><h2>شهادة إتمام</h2><span style="width:40px"></span></div>' +
    '<div class="cert-wrap"><div class="cert">' +
      '<div class="seal">' + icon('cap', 24) + '</div>' +
      '<h3>' + esc(CONFIG.school) + '</h3>' +
      '<p style="margin-top:6px">تشهد الأكاديمية بأن الطالب</p>' +
      '<div class="who">' + esc(S.name) + '</div>' +
      '<p>قد أتمّ بنجاح</p>' +
      '<div class="course">' + esc(c.subject) + ' — ' + esc(c.title) + '</div>' +
      '<p>بنتيجة ' + c.pct + '% · بتاريخ ' + esc(c.date) + '</p>' +
      '<div class="sig"><span>التوقيع: ' + esc(CONFIG.school) + '</span><span>رقم الشهادة: ' +
        esc(String(c.id).slice(-6).toUpperCase()) + '</span></div>' +
    '</div></div>' +
    '<div style="margin-top:16px;display:flex;flex-direction:column;gap:10px">' +
      '<button class="btn" onclick="downloadCert()">تحميل الشهادة كصورة</button>' +
      '<button class="btn ghost" onclick="go(\'certs\')">كل الشهادات</button></div>' +
    '<div class="demo-note">الشهادة نموذجية للعرض</div></div>';
};

SCREENS.plan = function () {
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="tab(\'home\')">›</button><h2>جدول المذاكرة</h2><span style="width:40px"></span></div>' +
    '<p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">خطة أسبوعية مقترحة على حسب موادك ومواعيد امتحاناتك.</p>' +
    PLAN.map((d) => '<div class="plan-day"><h4>' + esc(d.day) + '<span>' + d.items.length + ' جلسة</span></h4><ul>' +
      d.items.map((it) => '<li><i style="background:' + it.color + '"></i>' + esc(it.t) + '<time>' + esc(it.at) + '</time></li>').join('') +
      '</ul></div>').join('') +
    '<button class="btn" style="margin-top:6px" onclick="downloadPlan()">تحميل الجدول كصورة</button></div>';
};

SCREENS.profile = function () {
  const lv = levelOf(S.points), rk = rankOf();
  return '<div class="screen">' +
    '<div class="topbar"><h2>ملفي</h2><span style="width:40px"></span><span style="width:40px"></span></div>' +
    '<div class="prof-top"><div class="avatar">' + esc(initials(S.name)) + '</div>' +
      '<div style="flex:1"><b>' + esc(S.name) + '</b><span>المستوى ' + lv.level + ' · ' + fmt(S.points) + ' نقطة · ترتيبك ' + rk.rank + '</span>' +
      '<div class="bar" style="margin-top:8px"><i style="width:' + Math.round(lv.pct * 100) + '%"></i></div></div></div>' +
    subCard() +
    '<div class="demostates"><span>حالة العرض:</span>' +
      '<button class="' + (isActive() ? 'on' : '') + '" onclick="setDemoState(\'active\')">مفعّل</button>' +
      '<button class="' + (S.subDays !== null && S.subDays <= 0 ? 'on' : '') + '" onclick="setDemoState(\'expired\')">منتهي</button>' +
      '<button class="' + (S.subDays === null ? 'on' : '') + '" onclick="setDemoState(\'none\')">لسه مفعّلش</button></div>' +
    '<div class="centerlink" onclick="go(\'center\')"><div class="ic">' + icon('users', 20) + '</div>' +
      '<div style="flex:1"><b>لوحة المركز</b><span>اشتراكات الطلاب والإيراد وتوليد الأكواد</span></div>' +
      '<div class="chev" style="color:rgba(255,255,255,.7)">‹</div></div>' +
    '<div class="sec"><h3>تقدمك في المواد</h3></div>' +
    '<div class="rows">' + SUBJECTS.map((s) => {
      const p = subjectProgress(s);
      return '<div class="row" onclick="openSubject(\'' + s.id + '\')">' +
        '<div class="ic" style="background:' + s.soft + ';color:' + s.color + '">' + s.glyph + '</div>' +
        '<div class="t"><b>' + esc(s.name) + '</b><span>' + p.done + '/' + p.total + ' محاضرة · ' + Math.round(p.pct * 100) + '%</span></div>' +
        '<div class="chev">‹</div></div>';
    }).join('') + '</div>' +
    '<div class="sec"><h3>تواصل مع الأكاديمية</h3></div>' +
    '<div class="rows">' +
      '<div class="row" onclick="window.open(\'https://wa.me/' + CONFIG.whatsapp + '\',\'_blank\')">' +
        '<div class="ic" style="background:#e7f7ee;color:#12805f">' + icon('phone', 16) + '</div><div class="t"><b>واتساب</b><span>' + esc(CONFIG.phone) + '</span></div><div class="chev">‹</div></div>' +
      '<div class="row" onclick="location.href=\'tel:' + CONFIG.phone + '\'">' +
        '<div class="ic">' + icon('phone', 16) + '</div><div class="t"><b>اتصال</b><span>' + esc(CONFIG.phone) + '</span></div><div class="chev">‹</div></div>' +
    '</div>' +
    '<div class="demo-note">نسخة تجريبية للعرض — الأسماء والدرجات والأرقام نموذجية.<br>' +
      'لتغيير اسم الأكاديمية أو رقم التواصل: افتح ملف <b>data.js</b> وعدّل أول سطرين.</div></div>';
};


SCREENS.center = function () {
  const rows = centerStudents();
  const active = rows.filter((r) => r.days !== null && r.days > 0);
  const revenue = active.length * SUB_PRICE;
  const need = rows.filter((r) => r.days === null || r.days <= 0);
  const avail = S.codes.filter((c) => !c.used);
  const used = S.codes.filter((c) => c.used);
  const pill = (st) => st === 'active' ? '<span class="pill ok">مفعّل</span>'
    : st === 'expired' ? '<span class="pill bad">منتهي</span>' : '<span class="pill none">لسه مفعّلش</span>';
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="tab(\'profile\')">›</button>' +
      '<h2>لوحة المركز</h2><span style="width:40px"></span></div>' +
    '<div class="tiles">' +
      '<div class="tile"><b>' + active.length + '</b><span>مشتركين نشطين</span></div>' +
      '<div class="tile"><b>' + fmt(revenue) + '</b><span>إيراد شهري متوقع (ج.م)</span></div>' +
      '<div class="tile"><b>' + need.length + '</b><span>محتاجين تجديد</span></div>' +
    '</div>' +
    '<div class="subline" style="margin:-2px 2px 12px;font-size:12px">سعر الاشتراك للطالب: <b>' + fmt(SUB_PRICE) + ' ج.م / شهر</b> · الكود بيفتح ' + SUB_DAYS + ' يوم</div>' +
    '<button class="btn" onclick="generateCodes()">' + icon('key', 18) + ' توليد أكواد اشتراك</button>' +
    (S.codes.length ? '<div class="sec"><h3>الأكواد المتاحة (' + avail.length + ')</h3></div>' +
      (avail.length ? avail.map((c) => '<div class="code"><b>' + c.code + '</b>' +
        '<button onclick="copyCode(\'' + c.code + '\')">نسخ الكود</button></div>').join('')
        : '<div class="empty" style="padding:14px">كل الأكواد اتستخدمت</div>') +
      (used.length ? '<div class="sec"><h3>أكواد مستخدمة (' + used.length + ')</h3></div>' +
        used.map((c) => '<div class="code used"><b>' + c.code + '</b><span style="font-size:11px;color:var(--muted)">مستخدم</span></div>').join('') : '')
      : '<div class="progress-note" style="margin-top:12px">اضغط «توليد أكواد» وهتلاقي أكواد جاهزة تنسخها وتسلّمها للطلاب. كل كود بيتفعّل مرة واحدة.</div>') +
    '<div class="sec"><h3>الطلاب (' + rows.length + ')</h3></div>' +
    '<div class="rows">' + rows.map((r) => '<div class="row" style="padding:12px 14px">' +
      '<div class="av" style="width:34px;height:34px;border-radius:50%;background:' + avColor(r.name) +
        ';color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700">' + esc(initials(r.name)) + '</div>' +
      '<div class="t"><b>' + esc(r.name) + '</b><span>' +
        (r.date ? (r.state === 'active' ? 'ينتهي ' + fmtDate(r.date) : 'انتهى ' + fmtDate(r.date)) : 'مفيش اشتراك') +
      '</span></div>' + pill(r.state) +
      (r.state !== 'active' ? '<button class="btn small ghost" style="height:32px;padding:0 10px;font-size:11.5px" onclick="previewStudent(\'' +
        esc(r.name) + '\',' + (r.days === null ? 'null' : r.days) + ')">اعرض</button>' : '') +
      '</div>').join('') + '</div>' +
    (S.payLog.length ? '<div class="sec"><h3>آخر المدفوعات (' + S.payLog.length + ')</h3></div>' +
      '<div class="rows">' + S.payLog.slice(0, 6).map((x) => '<div class="row" style="padding:12px 14px">' +
        '<div class="ic" style="background:#e8f6f0;color:#0c6b52">' + icon('check', 16) + '</div>' +
        '<div class="t"><b>' + esc(x.name) + ' — باقة ' + x.plan + '</b><span>' + x.method + ' · ' +
          x.at.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) + '</span></div>' +
        '<b style="font-size:13px">' + fmt(x.amount) + ' ج.م</b></div>').join('') + '</div>' : '') +
    '<div class="demo-note">أرقام وأسماء نموذجية للعرض — مفيش أي دفع حقيقي في النسخة التجريبية</div></div>';
};

/* ---------------- الدفع (نسخة تجريبية) ---------------- */
function payState() {
  if (!S.pay) S.pay = { plan: 'month', method: null, step: 'choose', wallet: '', demoCode: '', ref: '', amount: 0 };
  return S.pay;
}
function planOf(id) { return PLANS.find((p) => p.id === id) || PLANS[0]; }
function methodMeta(m) {
  if (m === 'vodafone') return { t: 'فودافون كاش', s: 'دفع من محفظة فودافون كاش', i: 'wallet', c: '#c2402f', bg: '#fdeceb' };
  if (m === 'fawry') return { t: 'فوري', s: 'رقم مرجع تدفعه من أي فرع أو تطبيق فوري', i: 'barcode', c: '#8a6a1f', bg: '#fdf6e6' };
  return { t: 'كارت بنكي', s: 'فيزا / ماستركارد / ميزة', i: 'card', c: '#0b4f4a', bg: '#e8f6f0' };
}
function startPay() {
  S.lockPreview = null;
  S.pay = { plan: 'month', method: null, step: 'choose', wallet: '', demoCode: '', ref: '', amount: 0 };
  go('pay');
}
function choosePlan(id) { payState().plan = id; render(); }
function chooseMethod(m) { payState().method = m; render(); }
function payBack() {
  const p = payState();
  if (p.step === 'choose' || p.step === 'done') { go('profile'); return; }
  p.step = 'choose'; render();
}
function fawryRef() { return String(Math.floor(10000000 + Math.random() * 89999999)); }
function payContinue() {
  const p = payState();
  if (!p.method) { toast('اختار طريقة الدفع الأول'); return; }
  if (p.method === 'vodafone') p.step = 'vf-phone';
  else if (p.method === 'fawry') { if (!p.ref) p.ref = fawryRef(); p.step = 'fawry'; }
  else p.step = 'card';
  render();
}
function maskPhone(v) { return v.slice(0, 4) + ' ••• ' + v.slice(-3); }
function vfSend() {
  const p = payState(); const el = $('#vfPhone');
  const v = ((el && el.value) || '').replace(/\D/g, '');
  if (!/^01[0125]\d{8}$/.test(v)) { toast('اكتب رقم محفظة صحيح — 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015'); return; }
  p.wallet = v;
  p.demoCode = String(1000 + Math.floor(Math.random() * 9000));
  p.step = 'vf-code';
  render();
}
function vfConfirm() {
  const p = payState(); const el = $('#vfCode');
  const v = ((el && el.value) || '').replace(/\D/g, '');
  if (v.length !== 4) { toast('اكتب كود التأكيد — 4 أرقام'); return; }
  if (v !== p.demoCode) { toast('الكود غلط — جرّب تاني'); return; }
  completePay('فودافون كاش');
}
function fmtCard(el) {
  const d = el.value.replace(/\D/g, '').slice(0, 16);
  el.value = d.replace(/(.{4})/g, '$1 ').trim();
}
function fmtExp(el) {
  const d = el.value.replace(/\D/g, '').slice(0, 4);
  el.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
}
function cardPay() {
  const n = (($('#ccNum') || {}).value || '').replace(/\D/g, '');
  const exp = (($('#ccExp') || {}).value || '').trim();
  const cvv = (($('#ccCvv') || {}).value || '').replace(/\D/g, '');
  const holder = (($('#ccName') || {}).value || '').trim();
  if (n.length !== 16) { toast('رقم الكارت لازم يكون 16 رقم'); return; }
  if (!/^\d{2}\/\d{2}$/.test(exp)) { toast('تاريخ الانتهاء بالشكل MM/YY'); return; }
  if (cvv.length < 3) { toast('CVV لازم 3 أرقام'); return; }
  if (holder.length < 3) { toast('اكتب الاسم على الكارت'); return; }
  completePay('كارت');
}
function copyRef() {
  const p = payState();
  const ok = () => toast('تم نسخ رقم المرجع ' + p.ref);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(p.ref).then(ok).catch(() => legacyCopy(p.ref, ok));
  } else legacyCopy(p.ref, ok);
}
function completePay(label) {
  const p = payState(); const pl = planOf(p.plan);
  const base = S.subDays && S.subDays > 0 ? S.subDays : 0;
  S.subDays = base + pl.days;
  p.step = 'done'; p.methodLabel = label; p.paidAt = new Date();
  p.until = addDays(S.subDays); p.amount = pl.price;
  S.payLog.unshift({ name: S.name, plan: pl.name, amount: pl.price, method: label, days: pl.days, at: new Date() });
  toast('تم الاشتراك ✓ — الكورسات اتفتحت');
  render();
}
function setDemoState(k) {
  S.lockPreview = null;
  S.subDays = k === 'active' ? 18 : (k === 'expired' ? -3 : null);
  toast(k === 'active' ? 'حالة العرض: الطالب مفعّل' : (k === 'expired' ? 'حالة العرض: الاشتراك منتهي' : 'حالة العرض: مفيش اشتراك'));
  render();
}
function methodHead(m) {
  const mm = methodMeta(m); const pl = planOf(payState().plan);
  return '<div class="payhead"><span class="mi" style="background:' + mm.bg + ';color:' + mm.c + '">' + icon(mm.i, 20) + '</span>' +
    '<div class="mh"><b>' + mm.t + '</b><span>' + mm.s + '</span></div>' +
    '<span class="amt">' + fmt(pl.price) + ' ج.م</span></div>';
}
const PAY_NOTE = '<div class="paynote">' + icon('lock', 15) +
  '<span>نسخة تجريبية للعرض — مفيش أي دفع حقيقي ومفيش أي بيانات كارت بتتسجل أو بتتبعت.</span></div>';

SCREENS.pay = function () {
  const p = payState(); const pl = planOf(p.plan);
  let body = '';
  if (p.step === 'choose') {
    body =
      '<div class="sec"><h3>اختار الباقة</h3></div>' +
      '<div class="plans">' + PLANS.map((x) =>
        '<button class="plan ' + (p.plan === x.id ? 'sel' : '') + '" onclick="choosePlan(\'' + x.id + '\')">' +
        (x.best ? '<span class="best">الأوفر</span>' : '') +
        '<b>' + x.name + '</b>' +
        '<span class="price">' + fmt(x.price) + '<small> ج.م</small></span>' +
        '<span class="pnote">' + x.note + '</span>' +
        '<span class="pdays">' + x.days + ' يوم</span></button>').join('') + '</div>' +
      '<div class="sec"><h3>طريقة الدفع</h3></div>' +
      '<div class="methods">' + ['vodafone', 'fawry', 'card'].map((m) => {
        const mm = methodMeta(m);
        return '<button class="method ' + (p.method === m ? 'sel' : '') + '" onclick="chooseMethod(\'' + m + '\')">' +
          '<span class="mi" style="background:' + mm.bg + ';color:' + mm.c + '">' + icon(mm.i, 19) + '</span>' +
          '<span class="mt"><b>' + mm.t + '</b><span>' + mm.s + '</span></span>' +
          '<span class="radio ' + (p.method === m ? 'on' : '') + '"></span></button>';
      }).join('') + '</div>' +
      PAY_NOTE +
      '<button class="btn" onclick="payContinue()">متابعة الدفع · ' + fmt(pl.price) + ' ج.م</button>';
  } else if (p.step === 'vf-phone') {
    body = methodHead('vodafone') +
      '<div class="field"><label>رقم محفظة فودافون كاش</label>' +
      '<input id="vfPhone" inputmode="numeric" maxlength="11" placeholder="01xxxxxxxxx" dir="ltr" autocomplete="off"></div>' +
      '<div class="progress-note">هيوصلك كود تأكيد على الرقم ده قبل ما الدفع يتم.</div>' +
      '<button class="btn" style="margin-top:12px" onclick="vfSend()">ابعت كود التأكيد</button>' +
      PAY_NOTE;
  } else if (p.step === 'vf-code') {
    body = methodHead('vodafone') +
      '<div class="progress-note ok">بعتنالك كود تأكيد على <b><bdi dir="ltr">' + maskPhone(p.wallet) + '</bdi></b></div>' +
      '<div class="field" style="margin-top:14px"><label>كود التأكيد</label>' +
      '<input id="vfCode" class="otp" inputmode="numeric" maxlength="4" placeholder="----" dir="ltr" autocomplete="off"></div>' +
      '<div class="demo-box">كود التجربة: <b dir="ltr">' + p.demoCode + '</b> — في النسخة التجريبية الكود بيظهر هنا بدل الرسالة.</div>' +
      '<button class="btn" onclick="vfConfirm()">تأكيد ودفع ' + fmt(pl.price) + ' ج.م</button>' +
      PAY_NOTE;
  } else if (p.step === 'fawry') {
    body = methodHead('fawry') +
      '<div class="refbox"><span>رقم المرجع</span><b class="ref" dir="ltr">' + p.ref + '</b>' +
        '<div class="subline">المبلغ <b>' + fmt(pl.price) + ' ج.م</b> · الرقم صالح 24 ساعة</div></div>' +
      '<ul class="steps">' +
        '<li><i class="n">1</i>افتح تطبيق فوري أو روح أي فرع فوري.</li>' +
        '<li><i class="n">2</i>اختار «خدمات تعليمية» وبعدها «الأكاديمية».</li>' +
        '<li><i class="n">3</i>ادخل رقم المرجع <b><bdi dir="ltr">' + p.ref + '</bdi></b> وادفع ' + fmt(pl.price) + ' ج.م.</li>' +
        '<li><i class="n">4</i>ارجع هنا واضغط «أنا دفعت».</li></ul>' +
      '<button class="btn ghost" onclick="copyRef()">نسخ رقم المرجع</button>' +
      '<button class="btn" style="margin-top:10px" onclick="completePay(\'فوري\')">أنا دفعت</button>' +
      PAY_NOTE;
  } else if (p.step === 'card') {
    body = methodHead('card') +
      '<div class="field"><label>رقم الكارت</label>' +
      '<input id="ccNum" inputmode="numeric" maxlength="19" placeholder="0000 0000 0000 0000" dir="ltr" autocomplete="off" oninput="fmtCard(this)"></div>' +
      '<div class="field2">' +
        '<div class="field"><label>تاريخ الانتهاء</label><input id="ccExp" inputmode="numeric" maxlength="5" placeholder="MM/YY" dir="ltr" autocomplete="off" oninput="fmtExp(this)"></div>' +
        '<div class="field"><label>CVV</label><input id="ccCvv" inputmode="numeric" maxlength="3" placeholder="123" dir="ltr" autocomplete="off"></div>' +
      '</div>' +
      '<div class="field"><label>الاسم على الكارت</label><input id="ccName" placeholder="AHMED MAHMOUD" dir="ltr" autocomplete="off"></div>' +
      '<div class="demo-box">نسخة تجريبية: استخدم أي أرقام — مثلاً <b dir="ltr">4242 4242 4242 4242</b> وتاريخ <b dir="ltr">12/29</b> و CVV <b dir="ltr">123</b>.</div>' +
      '<button class="btn" onclick="cardPay()">ادفع ' + fmt(pl.price) + ' ج.م</button>' +
      PAY_NOTE;
  } else {
    body = '<div class="paydone"><div class="doneicon">' + icon('check', 34) + '</div>' +
      '<h2>تم الاشتراك ✓</h2>' +
      '<p class="subline">باقة <b>' + planOf(p.plan).name + '</b> — ' + (p.methodLabel || '') + '</p>' +
      '<div class="receipt">' +
        '<div class="kv"><span>الباقة</span><b>' + planOf(p.plan).name + ' · ' + planOf(p.plan).days + ' يوم</b></div>' +
        '<div class="kv"><span>المبلغ</span><b>' + fmt(p.amount) + ' ج.م (دفع تجريبي)</b></div>' +
        '<div class="kv"><span>طريقة الدفع</span><b>' + (p.methodLabel || '') + '</b></div>' +
        '<div class="kv"><span>الاشتراك لحد</span><b>' + fmtDate(p.until) + '</b></div>' +
        '<div class="kv"><span>الحالة</span><b style="color:var(--ok)">مفعّل — الكورسات اتفتحت</b></div>' +
      '</div>' +
      '<button class="btn" onclick="tab(\'courses\')">يلا نذاكر — الكورسات اتفتحت</button>' +
      '<button class="btn ghost" style="margin-top:10px" onclick="tab(\'profile\')">اشتراكي في ملفي</button>' +
      '<div class="demo-note">مفيش أي مبلغ حقيقي اتخصم — دي نسخة تجريبية للعرض</div></div>';
  }
  return '<div class="screen">' +
    '<div class="topbar"><button class="iconbtn back" onclick="payBack()">›</button>' +
      '<h2>' + (p.step === 'done' ? 'تم الاشتراك' : 'اشتراكك') + '</h2><span style="width:40px"></span></div>' +
    body + '</div>';
};

/* ---------------- actions ---------------- */
function finishLecture() {
  const s = subj(S.subjectId);
  const l = s.lectures.find((x) => x.id === S.lectureId);
  if (isDone(s, l)) { toast('المحاضرة دي متحسبة بالفعل'); return; }
  S.done[l.id] = true;
  S.points += 15;
  toast('+15 نقطة · المحاضرة اتسجلت في تقدمك');
  const n = $('#pnote'), b = $('.player .badge');
  if (S.screen === 'lecture' && n) {
    n.className = 'progress-note ok';
    n.innerHTML = '✓ خلصت المحاضرة دي واتحسبت نقاطها (+15 نقطة).<br><span style="opacity:.7;font-size:11.5px">الفيديو ده عيّنة من نسخة العرض التجريبية.</span>';
    if (b) b.textContent = '✓ تمت المشاهدة';
  } else { render(); }
}

/* canvas downloads */
function loadFonts() {
  return document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
}
function downloadCanvas(canvas, filename) {
  try {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    toast('تم تحميل الصورة');
  } catch (e) {
    toast('التحميل مش متاح هنا — افتح الموقع في المتصفح العادي');
  }
}
async function downloadCert() {
  const c = S.certs.find((x) => x.id === S.certId) || S.certs[0];
  await loadFonts();
  const W = 1000, H = 700, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d8c48a'; x.lineWidth = 6; x.strokeRect(24, 24, W - 48, H - 48);
  x.strokeStyle = '#ecdfb8'; x.lineWidth = 2; x.strokeRect(40, 40, W - 80, H - 80);
  x.direction = 'rtl'; x.textAlign = 'center';
  x.fillStyle = '#0f766e'; x.font = '700 30px Cairo, sans-serif';
  x.fillText(CONFIG.school, W / 2, 140);
  x.fillStyle = '#8a6a1f'; x.font = '400 20px Cairo, sans-serif';
  x.fillText('شهادة إتمام', W / 2, 190);
  x.fillStyle = '#0d2b2c'; x.font = '400 18px Cairo, sans-serif';
  x.fillText('تشهد الأكاديمية بأن الطالب', W / 2, 260);
  x.font = '700 40px Cairo, sans-serif';
  x.fillText(S.name, W / 2, 320);
  x.font = '400 18px Cairo, sans-serif';
  x.fillText('قد أتمّ بنجاح', W / 2, 370);
  x.fillStyle = '#0f766e'; x.font = '700 26px Cairo, sans-serif';
  x.fillText(c.subject + ' — ' + c.title, W / 2, 420);
  x.fillStyle = '#6c8889'; x.font = '400 17px Cairo, sans-serif';
  x.fillText('بنتيجة ' + c.pct + '% · بتاريخ ' + c.date, W / 2, 470);
  x.strokeStyle = '#e4dcc2'; x.beginPath(); x.moveTo(150, 560); x.lineTo(420, 560); x.stroke();
  x.beginPath(); x.moveTo(580, 560); x.lineTo(850, 560); x.stroke();
  x.fillStyle = '#9aa8a6'; x.font = '400 14px Cairo, sans-serif';
  x.fillText('توقيع الأكاديمية', 285, 590);
  x.fillText('رقم الشهادة', 715, 590);
  downloadCanvas(cv, 'certificate.png');
}
async function downloadPlan() {
  await loadFonts();
  const W = 900, H = 150 + PLAN.length * 132, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = '#f4f7f8'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#0b4f4a'; x.fillRect(0, 0, W, 110);
  x.direction = 'rtl'; x.textAlign = 'right';
  x.fillStyle = '#fff'; x.font = '700 34px Cairo, sans-serif';
  x.fillText('جدول المذاكرة الأسبوعي', W - 50, 58);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '400 18px Cairo, sans-serif';
  x.fillText(CONFIG.school + ' · ' + S.name, W - 50, 88);
  let y = 140;
  PLAN.forEach((d) => {
    x.fillStyle = '#fff'; x.fillRect(40, y, W - 80, 116);
    x.strokeStyle = '#e4eeed'; x.lineWidth = 2; x.strokeRect(40, y, W - 80, 116);
    x.fillStyle = '#0d2b2c'; x.font = '700 20px Cairo, sans-serif';
    x.textAlign = 'right'; x.fillText(d.day, W - 66, y + 36);
    x.font = '400 16px Cairo, sans-serif'; x.fillStyle = '#264a4b';
    d.items.forEach((it, i) => {
      x.fillStyle = it.color; x.beginPath(); x.arc(W - 74, y + 62 + i * 26, 5, 0, 7); x.fill();
      x.fillStyle = '#264a4b'; x.font = '400 16px Cairo, sans-serif';
      x.fillText(it.t + '  —  ' + it.at, W - 92, y + 68 + i * 26);
    });
    y += 132;
  });
  downloadCanvas(cv, 'study-plan.png');
}

/* ---------------- render ---------------- */
function navBar() {
  const items = [['home', 'الرئيسية', 'home'], ['courses', 'الكورسات', 'book'], ['leaderboard', 'المتصدرين', 'trophy'], ['profile', 'ملفي', 'user']];
  return '<div class="nav">' + items.map((it) =>
    '<button class="' + (S.view === it[0] ? 'on' : '') + '" onclick="tab(\'' + it[0] + '\')">' +
    '<span class="ni">' + icon(it[2], 19) + '</span>' + it[1] + '</button>').join('') + '</div>';
}

function render() {
  if (S.screen === 'login') { app.innerHTML = SCREENS.login(); return; }
  const fn = SCREENS[S.screen] || SCREENS.home;
  const main = ['home', 'courses', 'leaderboard', 'profile'];
  app.innerHTML = fn() + (main.includes(S.screen) ? navBar() : '');
  if (S.screen === 'lecture') {
    const v = $('#vid');
    if (v) v.addEventListener('ended', () => finishLecture());
  }
}

render();
