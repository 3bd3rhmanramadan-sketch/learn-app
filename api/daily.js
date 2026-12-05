// SAT Academy — رسالة الصبح: خطة المذاكرة + جدول حصص النهاردة
// Vercel cron calls this once a day. No secrets in this file.

const SUPABASE = "https://pmnawwgidpglbvggqmkh.supabase.co";
const ANON = "sb_publishable_e2zErounNFLnIxh5pp1enw_lBBjDsLG";
const SITE = "https://sat-academy-eg.vercel.app/";
const KEY = process.env.PLAN_KEY || "d1cae3bea618e5f4b3fa84b1c2d0523375aedca728a71207";

// ---------- جدول الحصص — الصف 12C ----------
// الأوقات دي من صورة الجدول (تقريبية). عدّلها من هنا وبس، ومفيش أي حاجة تانية تتغير.
const PERIODS = [
  { n: 1, from: "8:00", to: "8:40" },
  { n: 2, from: "8:40", to: "9:20" },
  { n: 3, from: "9:20", to: "11:00" },
  { n: 4, from: "11:20", to: "12:00" },
  { n: 5, from: "12:00", to: "12:40" },
  { n: 6, from: "12:40", to: "13:20" },
  { n: 7, from: "13:40", to: "14:20" },
  { n: 8, from: "14:20", to: "15:00" },
];

const SUBJECTS = {
  EN: "English Language",
  PHY: "ACT Physics",
  CHEM: "ACT Chemistry",
  BIO: "ACT Biology",
  PE: "Physical Education",
  TR: "Turkish Language",
  SAT: "SAT",
  REL: "Religion",
  ICT: "ICT",
  MUS: "Music",
  AR: "Arabic Language",
  ART: "Art",
  ECO: "Economics",
  FP: "Friday Praying",
};

// 0 = الأحد ... 6 = السبت (الجمعة والسبت مفيش حصص)
const WEEK = {
  1: ["EN", "PHY", "CHEM", "PE", "TR", "EN", "SAT", "BIO"],
  2: ["BIO", "CHEM", "REL", "EN", "PHY", "EN", "PE", "SAT"],
  3: ["ICT", "TR", "PHY", "SAT", "MUS", "EN", "AR", "EN"],
  4: ["EN", "CHEM", "SAT", "AR", "PE", "TR", "BIO", "ART"],
  5: ["AR", "BIO", "ECO", "TR", "EN", "EN", "FP", "ICT"],
};

function lessonsFor(dayIndex) {
  const row = WEEK[dayIndex];
  if (!row) return [];
  const out = [];
  for (let i = 0; i < row.length; i++) {
    const p = PERIODS[i];
    if (!p) continue;
    out.push({ n: p.n, time: p.from + "–" + p.to, subject: SUBJECTS[row[i]] || row[i] });
  }
  return out;
}

function cairoNow() {
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  return {
    day: local.getDay(),
    hour: local.getHours(),
    label: local.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }),
  };
}

async function rpc(fn, args) {
  const r = await fetch(SUPABASE + "/rest/v1/rpc/" + fn, {
    method: "POST",
    headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  try { return text ? JSON.parse(text) : null; } catch (e) { return null; }
}

function asList(v) {
  if (Array.isArray(v)) return v;
  if (v && Array.isArray(v.data)) return v.data;
  return [];
}

async function send(token, chat, text) {
  const r = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  return await r.json().catch(() => ({}));
}

function arNum(n, one, two, few, many) {
  const v = Math.abs(Number(n) || 0);
  if (v === 1) return one;
  if (v === 2) return two;
  if (v >= 3 && v <= 10) return v + " " + few;
  return v + " " + many;
}

function todayItems(lectures, questions, days, minutes) {
  const ML = 25, MQ = 1.5;
  const cap = Math.max(30, minutes);
  const left = Math.max(1, days);
  let l = lectures > 0 ? Math.ceil(lectures / left) : 0;
  let q = questions > 0 ? Math.ceil(questions / left) : 0;
  while (l * ML + q * MQ > cap && q > 0) q--;
  while (l * ML > cap && l > 1) l--;
  return { lectures: l, questions: q };
}

function buildMorning(plan, lessons, t) {
  const lines = ["صباح الخير ☀️"];

  if (plan) {
    const days = Math.max(0, Number(plan.days_left) || 0);
    const items = todayItems(Number(plan.lectures_left) || 0, Number(plan.questions_left) || 0, days || 1, Number(plan.daily_minutes) || 60);
    const parts = [];
    if (items.lectures > 0) parts.push(arNum(items.lectures, "محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"));
    if (items.questions > 0) parts.push(arNum(items.questions, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"));
    lines.push("باقي <b>" + arNum(days, "يوم واحد", "يومين", "أيام", "يوم") + "</b> على امتحان <b>" + String(plan.course_title || "") + "</b>.");
    lines.push("النهاردة في خطتك: <b>" + (parts.length ? parts.join(" + ") : "مراجعة خفيفة") + "</b>");
    lines.push("");
  }

  lines.push("🗓️ <b>جدول 12C</b> — " + t.label);
  if (!lessons.length) {
    lines.push("مفيش حصص النهاردة 🎉");
  } else {
    for (const l of lessons) lines.push(l.n + ") " + l.time + " · " + l.subject);
  }

  lines.push("");
  lines.push("المنصة: " + SITE);
  return lines.join("\n");
}

module.exports = async (req, res) => {
  const url = new URL(req.url, "https://sat-academy-eg.vercel.app");
  const key = url.searchParams.get("key") || String(req.headers["authorization"] || "").replace("Bearer ", "");
  if (key !== KEY) {
    res.status(401).json({ ok: false });
    return;
  }

  const cfg = await rpc("bot_cfg", { p_secret: KEY });
  const token = cfg && cfg.token ? cfg.token : null;
  if (!token) {
    res.status(500).json({ ok: false, error: "no token" });
    return;
  }

  const t = cairoNow();
  const dayOverride = url.searchParams.get("day");
  const dayIndex = dayOverride !== null && dayOverride !== "" ? Number(dayOverride) : t.day;
  const lessons = lessonsFor(dayIndex);

  // خطة المذاكرة (لو اتسجلت) — بنجيبها الأول عشان تتحط في نفس الرسالة
  const planRows = asList(await rpc("bot_due_plans", { p_secret: KEY }));
  const planByChat = new Map();
  for (const r of planRows) {
    if (r && r.chat_id) planByChat.set(String(r.chat_id), r);
  }

  // الساعة 7:00 بتوقيت القاهرة بالظبط. الكرون بيضرب 4 و5 UTC، والفرق بينهم ساعة
  // عشان التوقيت الصيفي (مصر UTC+2 شتاء وUTC+3 صيفا) — اللي بيوصل 7:00 هو اللي بيبعت.
  if (!force && t.hour !== 7) {
    res.status(200).json({ ok: true, skipped: "not 7:00 Cairo", cairo_hour: t.hour });
    return;
  }

  const recips = asList(await rpc("bot_recipients", { p_secret: KEY }));
  const chats = new Map();
  for (const r of recips) {
    if (r && r.chat_id) chats.set(String(r.chat_id), r.chat_id);
  }
  for (const [k, r] of planByChat) {
    if (!chats.has(k)) chats.set(k, r.chat_id);
  }

  let targets = Array.from(chats.values());
  const preview = url.searchParams.get("preview");
  if (preview) targets = [preview];

  const dry = url.searchParams.get("dry") === "1";
  const force = url.searchParams.get("force") === "1" || dry || !!preview;

  let sent = 0;
  let last = "";
  for (const chat of targets) {
    const plan = planByChat.get(String(chat)) || null;
    const text = buildMorning(plan, lessons, t);
    last = text;
    if (dry) continue;
    const out = await send(token, chat, text);
    if (out && out.ok) sent++;
  }

  res.status(200).json({
    ok: true,
    plans: planRows.length,
    students: targets.length,
    lessons: lessons.length,
    sent: sent,
    text: last,
  });
};
