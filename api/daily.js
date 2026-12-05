// SAT Academy — رسالة المذاكرة كل صباح
// Vercel cron calls this once a day. No secrets in this file.

const SUPABASE = "https://pmnawwgidpglbvggqmkh.supabase.co";
const ANON = "sb_publishable_e2zErounNFLnIxh5pp1enw_lBBjDsLG";
const SITE = "https://sat-academy-eg.vercel.app/";
const KEY = process.env.PLAN_KEY || "d1cae3bea618e5f4b3fa84b1c2d0523375aedca728a71207";

async function rpc(fn, args) {
  const r = await fetch(SUPABASE + "/rest/v1/rpc/" + fn, {
    method: "POST",
    headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  try { return text ? JSON.parse(text) : null; } catch (e) { return null; }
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

  const rows = await rpc("bot_due_plans", { p_secret: KEY });
  const list = Array.isArray(rows) ? rows : [];
  let sent = 0;
  for (const r of list) {
    if (!r || !r.chat_id) continue;
    const days = Math.max(0, Number(r.days_left) || 0);
    const items = todayItems(Number(r.lectures_left) || 0, Number(r.questions_left) || 0, days || 1, Number(r.daily_minutes) || 60);
    const parts = [];
    if (items.lectures > 0) parts.push(arNum(items.lectures, "محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"));
    if (items.questions > 0) parts.push(arNum(items.questions, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"));
    const plan = parts.length ? parts.join(" + ") : "مراجعة خفيفة";
    const text = "صباح الخير " + String(r.name || "") + " ☀️\n" +
      "باقي <b>" + arNum(days, "يوم واحد", "يومين", "أيام", "يوم") + "</b> على امتحان <b>" + String(r.course_title || "") + "</b>.\n" +
      "النهاردة: <b>" + plan + "</b>\n" +
      "خطتك: " + SITE;
    const out = await send(token, r.chat_id, text);
    if (out && out.ok) sent++;
  }
  res.status(200).json({ ok: true, plans: list.length, sent: sent });
};
