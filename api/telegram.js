// SAT Academy — بوت تليجرام
// Vercel serverless function. No secrets live in this file.
// The bot token and the shared secret are stored in Supabase (bot_config)
// and can only be read back with the secret that Telegram sends on every call.

const SUPABASE = "https://pmnawwgidpglbvggqmkh.supabase.co";
const ANON = "sb_publishable_e2zErounNFLnIxh5pp1enw_lBBjDsLG";
const SITE = "https://sat-academy-eg.vercel.app/";

async function rpc(fn, args) {
  const r = await fetch(SUPABASE + "/rest/v1/rpc/" + fn, {
    method: "POST",
    headers: {
      apikey: ANON,
      Authorization: "Bearer " + ANON,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  return { ok: r.ok, status: r.status, data: data };
}

async function tg(token, method, body) {
  const r = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json().catch(() => ({}));
}

async function send(token, chat, text) {
  return await tg(token, "sendMessage", {
    chat_id: chat,
    text: text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return Promise.resolve(req.body);
  if (typeof req.body === "string") {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve({}); }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => { raw += c; });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
    req.on("error", () => resolve({}));
  });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(200).json({ ok: true, bot: "sat-academy" });
    return;
  }

  const secret =
    String(req.headers["x-telegram-bot-api-secret-token"] || "") ||
    String(req.headers["x-bot-secret"] || "");

  if (!secret) {
    res.status(401).json({ ok: false });
    return;
  }

  const cfg = await rpc("bot_cfg", { p_secret: secret });
  const token = cfg.ok && cfg.data ? cfg.data.token : null;
  if (!token) {
    res.status(401).json({ ok: false });
    return;
  }

  const body = await readBody(req);
  const msg = body.message || body.edited_message;

  // 1) رسالة جاية من تليجرام
  if (msg) {
    const chat = msg.chat && msg.chat.id;
    const text = String(msg.text || "").trim();
    if (chat && text.indexOf("/start") === 0) {
      const parts = text.split(/\s+/);
      const code = parts.length > 1 ? parts[1] : "";
      if (!code) {
        await send(token, chat, "أهلاً بيك في SAT Academy 👋\nافتح المنصة ← ملفي ← اربط تليجرام، وهيطلعلك كود تحطه هنا.");
        res.status(200).json({ ok: true });
        return;
      }
      const linked = await rpc("bot_consume_code", { p_secret: secret, p_code: code, p_chat: chat });
      const done = linked.ok && linked.data === true;
      await send(token, chat, done
        ? "تم الربط ✅\nهبعتلك هنا أول ما ينزل محاضرة أو امتحان جديد، ودرجتك بعد كل امتحان."
        : "الكود مش مظبوط أو انتهى. ارجع للمنصة واعمل كود جديد.");
      res.status(200).json({ ok: true, linked: done });
      return;
    }
    if (chat) await send(token, chat, "المنصة: " + SITE);
    res.status(200).json({ ok: true });
    return;
  }

  // 2) نداء داخلي من الداتابيز لما ينزل محتوى أو حد يسلّم امتحان
  if (body.kind === "content") {
    const rows = await rpc("bot_recipients", { p_secret: secret });
    const list = rows.ok && Array.isArray(rows.data) ? rows.data : [];
    const isExam = body.table === "exams";
    const text = isExam
      ? "📝 نزل امتحان جديد: <b>" + String(body.title || "") + "</b>\nادخل امتحنه: " + SITE
      : "🎬 نزلت محاضرة جديدة: <b>" + String(body.title || "") + "</b>\nاتفرج عليها: " + SITE;
    let sent = 0;
    for (const row of list) {
      if (!row || !row.chat_id) continue;
      const out = await send(token, row.chat_id, text);
      if (out && out.ok) sent++;
    }
    res.status(200).json({ ok: true, sent: sent });
    return;
  }

  if (body.kind === "score") {
    const one = await rpc("bot_chat_for_user", { p_secret: secret, p_user: body.user_id });
    const chat = one.ok && Array.isArray(one.data) && one.data[0] ? one.data[0].chat_id : null;
    if (chat) {
      await send(token, chat, "📊 نتيجتك في <b>" + String(body.exam || "") + "</b>: <b>" + String(body.score) + " / " + String(body.total) + "</b>\nشوف نتيجتك: " + SITE);
    }
    res.status(200).json({ ok: true, sent: chat ? 1 : 0 });
    return;
  }

  res.status(200).json({ ok: true });
};
