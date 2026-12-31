// GERADO a partir de supabase/functions/telegram (esbuild). Não editar à mão: rode scripts/build-edge.sh.
// supabase/functions/telegram/db.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

// supabase/functions/telegram/kb.ts
var byText = /* @__PURE__ */ new Map();
var TTL = 12e4;
var key = (t) => t.trim().slice(0, 300);
function rememberButtons(payload) {
  const kb = payload.reply_markup?.inline_keyboard;
  const text = payload.text ?? payload.caption;
  if (!Array.isArray(kb) || typeof text !== "string" || !kb.length) return;
  if (byText.size > 300) {
    const cut = Date.now() - TTL;
    for (const [k, v] of byText) if (v.t < cut) byText.delete(k);
    if (byText.size > 300) byText.clear();
  }
  byText.set(key(text), { rows: kb.map((r) => r.map((b) => String(b?.text ?? "")).join("	")), t: Date.now() });
}
function buttonsFor(text) {
  if (!text) return void 0;
  const v = byText.get(key(text));
  return v && Date.now() - v.t < TTL ? v.rows : void 0;
}
function tappedLabel(cq) {
  const kb = cq?.message?.reply_markup?.inline_keyboard;
  if (!Array.isArray(kb)) return null;
  for (const row of kb) for (const b of row ?? []) if (b?.callback_data === cq.data) return String(b.text ?? "");
  return null;
}

// supabase/functions/telegram/db.ts
var SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
var db = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false }
});
var asUser = (authHeader) => createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
  auth: { persistSession: false },
  global: { headers: { Authorization: authHeader } }
});
async function readSecret(id) {
  if (!id) return null;
  const { data, error } = await db.rpc("tg_read_secret", { _secret: id });
  if (error) throw new Error(error.message);
  return data ?? null;
}
var memo = /* @__PURE__ */ new Map();
var loading = /* @__PURE__ */ new Map();
async function cached(key2, ms, fn) {
  const load3 = () => {
    let p = loading.get(key2);
    if (!p) {
      p = fn().then((v) => {
        if (v != null) memo.set(key2, { at: Date.now(), v });
        return v;
      }).finally(() => loading.delete(key2));
      loading.set(key2, p);
    }
    return p;
  };
  const hit = memo.get(key2);
  if (!hit) {
    const v = await load3();
    if (memo.size > 2e3) memo.delete(memo.keys().next().value);
    return v;
  }
  if (Date.now() - hit.at >= ms) later(load3());
  return hit.v;
}
function later(p) {
  const q = p.catch((e) => console.error("depois", e.message));
  const rt = globalThis.EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(q);
  return q;
}
async function loadBot(id) {
  const { data } = await db.from("bots").select("*").eq("id", id).maybeSingle();
  return data ?? null;
}
async function loadGateway(id) {
  const { data } = await db.from("gateways").select("*").eq("id", id).maybeSingle();
  return data ?? null;
}
async function botToken(bot) {
  const t = await cached(`tok:${bot.token_secret_id}`, 3e5, () => readSecret(bot.token_secret_id));
  if (!t) throw new Error("Bot sem token salvo.");
  return t;
}
async function webhookSecret(botId) {
  const { data } = await db.from("bot_secrets").select("webhook_secret").eq("bot_id", botId).maybeSingle();
  if (data?.webhook_secret) return data.webhook_secret;
  const { data: row, error } = await db.from("bot_secrets").insert({ bot_id: botId }).select("webhook_secret").single();
  if (error) throw new Error(error.message);
  return row.webhook_secret;
}
function sameText(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
var paint = (b, s) => s ? { ...b, style: s } : b;
var colorOf = (flow, key2) => flow?.settings.button_colors?.[key2] ?? null;
async function loadFlow(bot) {
  if (!bot.default_flow_id) return null;
  const id = bot.default_flow_id;
  return await cached(`flow:${id}`, 15e3, async () => {
    const { data } = await db.from("bot_flows").select("id,name,settings").eq("id", id).maybeSingle();
    return data ?? null;
  });
}
async function logMessage(ws, leadId, direction, text, kind2 = "text", payload, at) {
  if (!leadId) return;
  const buttons = direction === "out" && payload == null ? buttonsFor(text) : void 0;
  const row = { workspace_id: ws, lead_id: leadId, direction, kind: kind2, text: text?.slice(0, 4e3) ?? null, payload: payload ?? (buttons ? { buttons } : null), ...at ? { at: at.toISOString() } : {} };
  later((async () => {
    await db.from("bot_messages").insert(row);
  })());
}
function fill(text, vars2) {
  const h = Number((/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  const all = { saudacao: h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite", ...vars2 };
  return text.replace(/\{([\w.]+)\}/g, (m, k) => k in all ? all[k] : m);
}

// supabase/functions/telegram/tg.ts
// QRCode vem do arquivo de entrada da função (npm: só funciona lá).
var QRCode = { toBuffer: (...a) => globalThis.__SF_QR.toBuffer(...a) };

// supabase/functions/telegram/vdims.ts
var memo2 = /* @__PURE__ */ new Map();
async function range(url, from, to) {
  const r = await fetch(url, { headers: { Range: `bytes=${from}-${to}` } });
  const b = new Uint8Array(await r.arrayBuffer());
  return r.status === 206 ? b : b.slice(from, to + 1);
}
var u32 = (b, i) => (b[i] << 24 >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
var s32 = (b, i) => u32(b, i) | 0;
var type = (b, i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
async function moovOf(url) {
  let pos = 0;
  for (let n = 0; n < 20; n++) {
    const h = await range(url, pos, pos + 15);
    if (h.length < 8) return null;
    let size = u32(h, 0);
    if (size === 1) size = u32(h, 8) * 2 ** 32 + u32(h, 12);
    if (type(h, 4) === "moov") return await range(url, pos, pos + size - 1);
    if (size < 8) return null;
    pos += size;
  }
  return null;
}
function duration(m) {
  for (let i = 4; i + 4 < m.length; i++) {
    if (type(m, i) !== "mvhd") continue;
    const st = i - 4, v = m[st + 8];
    const scale = v === 1 ? u32(m, st + 28) : u32(m, st + 20);
    const dur = v === 1 ? u32(m, st + 32) * 2 ** 32 + u32(m, st + 36) : u32(m, st + 24);
    return scale ? Math.round(dur / scale) : 0;
  }
  return 0;
}
function parse(m) {
  const secs = duration(m);
  for (let i = 4; i + 4 < m.length; i++) {
    if (type(m, i) !== "tkhd") continue;
    const start = i - 4, size = u32(m, start);
    const w = u32(m, start + size - 8) >>> 16, h = u32(m, start + size - 4) >>> 16;
    if (!w || !h) continue;
    const a = s32(m, start + size - 44);
    const d = a === 0 ? { width: h, height: w } : { width: w, height: h };
    return secs ? { ...d, duration: secs } : d;
  }
  return null;
}
async function videoDims(url) {
  if (memo2.has(url)) return memo2.get(url) ?? null;
  const d = await moovOf(url).then((m) => m ? parse(m) : null).catch(() => null);
  memo2.set(url, d);
  return d;
}
async function videoExtra(m) {
  if (m.type !== "video") return {};
  const d = await videoDims(m.url);
  return { supports_streaming: true, ...d ?? {} };
}

// supabase/functions/telegram/tg.ts
var API = "https://api.telegram.org";
var noToken = (e) => {
  throw new Error(String(e?.message ?? e).replace(/bot\d+:[\w-]+/g, "bot***"));
};
var isNetwork = (m) => /error sending request|connection (reset|closed|error)|timed out/i.test(m);
async function call(url, init) {
  try {
    return await fetch(url, init());
  } catch (e) {
    if (!isNetwork(String(e?.message ?? e))) return noToken(e);
    await new Promise((r) => setTimeout(r, 1e3));
    return await fetch(url, init()).catch(noToken);
  }
}
function withoutFormat(payload) {
  const strip = (o) => {
    const { parse_mode: _p, ...rest } = o;
    for (const k of ["text", "caption"]) if (typeof rest[k] === "string") {
      rest[k] = rest[k].replace(/<\/?[a-zA-Z][^<>]*>?/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    }
    return rest;
  };
  if (Array.isArray(payload.media)) return { ...payload, media: payload.media.map((m) => strip(m)) };
  return payload.parse_mode ? strip(payload) : null;
}
async function tg(token2, method, payload = {}, retried = false) {
  const r = await call(`${API}/bot${token2}/${method}`, () => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }));
  const b = await r.json().catch(() => ({}));
  if (!b?.ok) {
    const plain = /can't parse entities/i.test(b?.description ?? "") ? withoutFormat(payload) : null;
    if (plain && !retried) {
      console.error("formata\xE7\xE3o quebrada, enviado sem formata\xE7\xE3o", method, b.description);
      return await tg(token2, method, plain, true);
    }
    throw new Error(b?.description ?? `Telegram ${method} falhou (${r.status})`);
  }
  rememberButtons(payload);
  return b.result;
}
async function sendQr(token2, chatId, code, caption, extra = {}) {
  const png = await QRCode.toBuffer(code, { type: "png", width: 480, margin: 2 });
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", caption);
  for (const [k, v] of Object.entries(extra)) form.append(k, typeof v === "string" ? v : JSON.stringify(v));
  form.append("photo", new Blob([new Uint8Array(png)], { type: "image/png" }), "pix.png");
  const r = await call(`${API}/bot${token2}/sendPhoto`, () => ({ method: "POST", body: form }));
  const b = await r.json().catch(() => ({}));
  if (!b?.ok) throw new Error(b?.description ?? "sendPhoto falhou");
}
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var brl = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
var FIELD = { photo: "photo", video: "video", audio: "audio" };
var fileIdOf = (msg, type2) => (type2 === "photo" ? msg?.photo?.at?.(-1)?.file_id : msg?.[FIELD[type2] ?? "document"]?.file_id) ?? null;
async function cachedIds(botKey, urls) {
  if (!urls.length) return /* @__PURE__ */ new Map();
  const out2 = /* @__PURE__ */ new Map();
  for (let i = 0; i < urls.length; i += 25) {
    const { data, error } = await db.from("tg_media_cache").select("url,file_id").eq("bot_key", botKey).in("url", urls.slice(i, i + 25));
    if (error) throw new Error(`cache de m\xEDdias: ${error.message}`);
    for (const r of data ?? []) out2.set(r.url, r.file_id);
  }
  return out2;
}
async function remember(botKey, url, fileId, hash) {
  if (fileId) await db.from("tg_media_cache").upsert({ bot_key: botKey, url, file_id: fileId, ...hash ? { hash } : {} }).then(() => void 0, () => void 0);
}
async function sendMedia(token2, chatId, media, extra = {}) {
  const list = media.filter((m) => m?.url).slice(0, 3);
  const key2 = token2.split(":")[0];
  const ids = await cachedIds(key2, list.map((m) => m.url)).catch(() => /* @__PURE__ */ new Map());
  const src = (m) => ids.get(m.url) ?? m.url;
  const sent = [];
  const visual = list.filter((m) => m.type !== "audio");
  if (visual.length > 1) {
    const r = await tg(token2, "sendMediaGroup", { chat_id: chatId, ...extra, media: await Promise.all(visual.map(async (m) => ({ type: m.type === "video" ? "video" : "photo", media: src(m), ...await videoExtra(m) }))) });
    for (const [i, msg] of (r ?? []).entries()) {
      sent.push(msg.message_id);
      if (!ids.has(visual[i].url)) await remember(key2, visual[i].url, fileIdOf(msg, visual[i].type === "video" ? "video" : "photo"));
    }
  } else if (visual.length === 1) {
    const m = visual[0], type2 = m.type === "video" ? "video" : "photo";
    const r = await tg(token2, type2 === "video" ? "sendVideo" : "sendPhoto", { chat_id: chatId, ...extra, [type2]: src(m), ...await videoExtra(m) });
    sent.push(r.message_id);
    if (!ids.has(m.url)) await remember(key2, m.url, fileIdOf(r, type2));
  }
  for (const a of list.filter((m) => m.type === "audio")) {
    const r = await tg(token2, "sendAudio", { chat_id: chatId, ...extra, audio: src(a) });
    sent.push(r.message_id);
    if (!ids.has(a.url)) await remember(key2, a.url, fileIdOf(r, "audio"));
  }
  return sent;
}

// supabase/functions/telegram/i18n.ts
var PT_LOC = { en: false, m: brl, t: (s) => s };
var EN = {
  "Ainda d\xE1 tempo! Liberei um desconto no <b>{vip}</b>:": "There's still time! I unlocked a discount on <b>{vip}</b>:",
  "Ainda d\xE1 tempo! Liberei um desconto para voc\xEA:": "There's still time! I unlocked a discount for you:",
  "Escolha seu plano:": "Choose your plan:",
  "(Nenhum plano dispon\xEDvel no momento.)": "(No plans available right now.)",
  "\u{1F441} Toque aqui para ver a pr\xE9via": "\u{1F441} Tap here to see a preview",
  "\u21A9\uFE0F Voltar": "\u21A9\uFE0F Back",
  "\u21A9\uFE0F Voltar ao combo": "\u21A9\uFE0F Back to the bundle",
  "Qual pr\xE9via voc\xEA quer ver?": "Which preview do you want to see?",
  "Pr\xE9via indispon\xEDvel.": "Preview unavailable.",
  "\u{1F4B0} Finalizar": "\u{1F4B0} Checkout",
  "\u27A1\uFE0F N\xE3o, quero s\xF3 o meu plano": "\u27A1\uFE0F No, just my plan",
  "Antes de pagar: quer levar mais grupos com desconto? \u{1F447}": "Before you pay: want more groups at a discount? \u{1F447}",
  "Monte seu combo \u{1F447}": "Build your bundle \u{1F447}",
  "Escolha um plano primeiro.": "Choose a plan first.",
  "Escolha um plano primeiro \u{1F447}": "Choose a plan first \u{1F447}",
  "Marque pelo menos um item.": "Select at least one item.",
  "\u2705 Sim, quero ({valor})": "\u2705 Yes, I want it ({valor})",
  "N\xE3o, obrigado": "No, thanks",
  "\u{1F381} <b>Oferta s\xF3 para quem acabou de entrar!</b>\n\nLeve tamb\xE9m:\n{produtos}\n\nDe <s>{de}</s> por apenas <b>{valor}</b>": "\u{1F381} <b>Offer only for new members!</b>\n\nAlso get:\n{produtos}\n\nFrom <s>{de}</s> for only <b>{valor}</b>",
  "\u2705 Quero os {quantidade} por {valor}": "\u2705 I want all {quantidade} for {valor}",
  "Antes de pagar: quer levar tamb\xE9m <b>{produto}</b> por mais {valor}?": "Before you pay: want to add <b>{produto}</b> for {valor} more?",
  "Quer turbinar seu acesso? <b>{produto}</b> por apenas {valor}:": "Want to boost your access? <b>{produto}</b> for only {valor}:",
  "Essa op\xE7\xE3o n\xE3o est\xE1 mais dispon\xEDvel.": "This option is no longer available.",
  "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.": "This offer is no longer available.",
  "Voc\xEA j\xE1 tem tudo deste pacote \u{1F642}": "You already have everything in this bundle \u{1F642}",
  "Tudo bem!": "No problem!",
  "\u2705 <b>Pagamento confirmado!</b> {plano}": "\u2705 <b>Payment confirmed!</b> {plano}",
  "\u{1F447} Toque para entrar:": "\u{1F447} Tap to join:",
  "\u26A0\uFE0F <i>Cada link de acesso \xE9 \xFAnico: depois que voc\xEA entrar, ele expira. Se perder o link ou o acesso, ser\xE1 preciso fazer uma nova compra.</i>": "\u26A0\uFE0F <i>Each access link is single-use: it expires once you join. If you lose the link or the access, you'll need to buy again.</i>",
  "O suporte ainda n\xE3o foi configurado. Tente de novo mais tarde.": "Support isn't set up yet. Please try again later.",
  "\u{1F4AC} Precisa de ajuda? Fale com o nosso suporte \u{1F447}": "\u{1F4AC} Need help? Talk to our support \u{1F447}",
  "\u{1F4AC} Falar com o suporte": "\u{1F4AC} Contact support",
  "\u{1F50E} Voc\xEA ainda n\xE3o tem nenhum acesso ativo.\n\nToque em /start para ver os planos.": "\u{1F50E} You don't have any active access yet.\n\nTap /start to see the plans.",
  "\u{1F50E} <b>Seus acessos</b>": "\u{1F50E} <b>Your access</b>",
  "vital\xEDcio": "lifetime",
  "Acesso": "Access",
  "Bom dia": "Good morning",
  "Boa tarde": "Good afternoon",
  "Boa noite": "Good evening"
};
var fmt = (cur) => (n) => {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(Number(n));
  } catch {
    return `${cur} ${Number(n).toFixed(2)}`;
  }
};
function loc(flow) {
  const s = flow?.settings ?? {};
  const en = s.lang === "en";
  if (!en && !s.currency) return PT_LOC;
  return { en, m: s.currency ? fmt(s.currency) : brl, t: en ? (x) => EN[x] ?? x : (x) => x };
}
function greeting(L) {
  const h = Number((/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  return L.t(h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite");
}
var dateOf = (L, d) => new Date(d).toLocaleDateString(L.en ? "en-US" : "pt-BR", { timeZone: "America/Sao_Paulo" });

// supabase/functions/telegram/commands.ts
var DEFAULT_COMMANDS = [
  { command: "start", description: "\u{1F680} Iniciar", action: "start" },
  { command: "suporte", description: "\u{1F4AC} Falar com o suporte", action: "suporte" },
  { command: "status", description: "\u{1F50E} Ver meus acessos", action: "status" }
];
var commandsOf = (flow) => flow?.settings?.commands?.filter((c) => /^[a-z0-9_]{1,32}$/.test(c.command) && c.description) ?? DEFAULT_COMMANDS;
async function applyCommands(token2, flow) {
  const cmds = commandsOf(flow);
  if (!cmds.length) return await tg(token2, "deleteMyCommands", {});
  await tg(token2, "setMyCommands", { commands: cmds.map((c) => ({ command: c.command, description: c.description.slice(0, 256) })) });
}
function ensureCommands(bot, token2, flow) {
  const key2 = `cmds:${bot.id}:${JSON.stringify(commandsOf(flow)).length}`;
  later(cached(key2, 6 * 36e5, async () => {
    await applyCommands(token2, flow).catch((e) => console.error("menu", e.message));
    return true;
  }));
}
var supportUrl = (flow) => {
  const s = flow?.settings ?? {};
  if (s.pix_help_url) return String(s.pix_help_url);
  const at = String(s.support ?? "").replace(/^@/, "");
  return at ? `https://t.me/${at}` : null;
};
async function sendSupport(token2, chatId, flow) {
  const url = supportUrl(flow);
  const L = loc(flow);
  if (!url) return await tg(token2, "sendMessage", { chat_id: chatId, text: L.t("O suporte ainda n\xE3o foi configurado. Tente de novo mais tarde.") });
  await tg(token2, "sendMessage", { chat_id: chatId, text: L.t("\u{1F4AC} Precisa de ajuda? Fale com o nosso suporte \u{1F447}"), reply_markup: { inline_keyboard: [[{ text: L.t("\u{1F4AC} Falar com o suporte"), url }]] } });
}
async function sendStatus(bot, token2, chatId, userId, flow) {
  const L = loc(flow);
  const { data: lead } = await db.from("bot_leads").select("id").eq("bot_id", bot.id).eq("telegram_user_id", userId).maybeSingle();
  const { data: subs } = lead ? await db.from("subscriptions").select("ends_at,vip_groups(title),offers(name)").eq("lead_id", lead.id).eq("status", "ativa").order("ends_at", { ascending: false, nullsFirst: true }) : { data: [] };
  if (!subs?.length) {
    return await tg(token2, "sendMessage", { chat_id: chatId, text: L.t("\u{1F50E} Voc\xEA ainda n\xE3o tem nenhum acesso ativo.\n\nToque em /start para ver os planos.") });
  }
  const lines = subs.map((s) => `\u2705 <b>${esc(s.vip_groups?.title ?? s.offers?.name ?? L.t("Acesso"))}</b> \u2014 ${s.ends_at ? `${L.en ? "valid until" : "vale at\xE9"} ${dateOf(L, s.ends_at)}` : L.t("vital\xEDcio")}`);
  await tg(token2, "sendMessage", { chat_id: chatId, text: `${L.t("\u{1F50E} <b>Seus acessos</b>")}

${lines.join("\n")}`, parse_mode: "HTML" });
}
async function onCommand(bot, token2, msg, flow) {
  const name = String(msg.text ?? "").split(/[\s@]/)[0].slice(1).toLowerCase();
  const cmd = commandsOf(flow).find((c) => c.command === name) ?? DEFAULT_COMMANDS.find((c) => c.command === name && c.action !== "start");
  if (!cmd) return false;
  if (cmd.action === "start") return "start";
  const chatId = msg.chat.id;
  if (cmd.action === "suporte") await sendSupport(token2, chatId, flow);
  else if (cmd.action === "status") await sendStatus(bot, token2, chatId, msg.from?.id, flow);
  else await tg(token2, "sendMessage", { chat_id: chatId, text: cmd.text || cmd.description, parse_mode: "HTML" });
  return true;
}

// supabase/functions/telegram/plans.ts
var COLS = "id,name,description,price,access_days,gateway_id,business_id,role,delivery,tag";
async function offersOf(bot, roles = ["plano"]) {
  return await cached(`offers:${bot.default_flow_id ?? bot.id}:${roles.join(",")}`, 15e3, async () => {
    let q = db.from("offers").select(COLS).eq("active", true).in("role", roles);
    q = bot.default_flow_id ? q.eq("flow_id", bot.default_flow_id) : q.eq("bot_id", bot.id);
    const { data } = await q.order("position").order("price");
    return data ?? [];
  });
}
async function offerById(id) {
  if (!id) return null;
  const { data } = await db.from("offers").select(COLS).eq("id", id).maybeSingle();
  return data ?? null;
}
var period = (d) => d == null ? "vital\xEDcio" : d === 1 ? "1 dia" : `${d} dias`;
var discounted = (price, pct) => pct > 0 ? Math.max(0.01, Math.round(price * (100 - pct)) / 100) : Number(price);
var clampPct = (n) => Math.min(90, Math.max(0, Number(n ?? 0) || 0));
async function sendPlans(bot, flow, token2, chatId, intro, opts = {}) {
  const offers = opts.offers ?? await offersOf(bot);
  if (!offers.length) {
    const r2 = await tg(token2, "sendMessage", { chat_id: chatId, text: `${intro}

(Nenhum plano dispon\xEDvel no momento.)`, parse_mode: "HTML" });
    opts.sent?.(r2.message_id);
    return intro;
  }
  const pct = clampPct(opts.pct);
  const cb = opts.cb ?? ((_i, o) => `buy:${o.id}`);
  const lines = offers.map((o) => {
    const now = discounted(o.price, pct);
    const was = pct ? `<s>${brl(o.price)}</s> ` : "";
    return `\u2022 <b>${esc(o.name)}</b> \u2014 ${was}${brl(now)} (${period(o.access_days)})${o.description ? `
  ${esc(o.description)}` : ""}`;
  });
  const list = opts.list ?? flow?.settings.list_plans === true;
  const text = list ? `${intro}

${lines.join("\n")}` : intro;
  const r = await tg(token2, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [
      ...offers.map((o, i) => [paint({ text: `${o.name} \xB7 ${brl(discounted(o.price, pct))}`, callback_data: cb(i, o) }, flow?.settings.button_colors?.plan?.[o.id] ?? colorOf(flow, "plans"))]),
      ...opts.extra ?? []
    ] }
  });
  opts.sent?.(r.message_id);
  return text;
}

// supabase/functions/telegram/steps.ts
async function stepsOf(flowId, kind2) {
  if (!flowId) return [];
  return await cached(`steps:${flowId}:${kind2}`, 15e3, async () => {
    const { data } = await db.from("flow_steps").select("*").eq("flow_id", flowId).eq("kind", kind2).eq("enabled", true).order("position").order("created_at");
    return data ?? [];
  });
}
async function stepById(id) {
  const { data } = await db.from("flow_steps").select("*").eq("id", id).maybeSingle();
  return data ?? null;
}
var later2 = (min) => new Date(Date.now() + min * 6e4).toISOString();
async function enqueue(rows) {
  for (const r of rows) await db.from("step_sends").insert(r);
}
async function scheduleDownsells(bot, leadId) {
  const steps = (await stepsOf(bot.default_flow_id, "downsell")).filter((s) => !s.options.pix_seq);
  await enqueue(steps.map((s) => ({ workspace_id: bot.workspace_id, step_id: s.id, lead_id: leadId, bot_id: bot.id, due_at: later2(s.delay_min) })));
}
async function scheduleUpsell(p, afterStep) {
  if (!p.bot_id || !p.lead_id || !["inicial", "downsell", "upsell"].includes(p.kind ?? "inicial")) return;
  const bot = await loadBot(p.bot_id);
  const steps = await stepsOf(bot?.default_flow_id, "upsell");
  const ref = afterStep ?? (p.kind === "upsell" ? p.step_id : null);
  const idx = ref ? steps.findIndex((s) => s.id === ref) + 1 : 0;
  const next = steps[idx];
  if (!next || ref && idx === 0) return;
  await enqueue([{ workspace_id: p.workspace_id, step_id: next.id, lead_id: p.lead_id, bot_id: p.bot_id, payment_id: p.id || null, due_at: later2(next.delay_min) }]);
}
async function leadOf(id) {
  const { data } = await db.from("bot_leads").select("id,workspace_id,first_name,chat_id,is_blocked,total_spent").eq("id", id).maybeSingle();
  return data;
}
async function deleteLater(botId, chatId, ids, s) {
  const h = Math.min(47.9, Math.max(0, Number(s.options?.delete_hours ?? 0)));
  if (h > 0 && ids.length) await db.from("tg_scheduled_deletes").insert({ bot_id: botId, chat_id: chatId, message_ids: ids, due_at: new Date(Date.now() + h * 36e5).toISOString() });
}
async function sendDownsell(bot, flow, token2, lead, s) {
  const ids = [];
  if (s.media?.length) ids.push(...await sendMedia(token2, lead.chat_id, s.media).catch((e) => {
    console.error("m\xEDdia", e.message);
    return [];
  }));
  const intro = fill(s.message || "Ainda d\xE1 tempo! Liberei um desconto especial para voc\xEA:", { nome: esc(lead.first_name ?? "") });
  const text = await sendPlans(bot, flow, token2, lead.chat_id, intro, { pct: clampPct(s.discount), cb: (i) => `dwn:${s.id}:${i}`, sent: (id) => ids.push(id) });
  await deleteLater(bot.id, lead.chat_id, ids, s);
  return text;
}
async function sendUpsell(botId, flow, token2, lead, s) {
  const offer = await offerById(s.offer_id);
  if (!offer) return null;
  const ids = [];
  if (s.media?.length) ids.push(...await sendMedia(token2, lead.chat_id, s.media).catch((e) => {
    console.error("m\xEDdia", e.message);
    return [];
  }));
  const price = discounted(offer.price, clampPct(s.discount));
  const text = fill(s.message || "Quer turbinar seu acesso? <b>{produto}</b> por apenas {valor}:", { nome: esc(lead.first_name ?? ""), produto: esc(offer.name), valor: brl(price) });
  const kb = [[paint({ text: s.options.accept_text || `\u2705 Quero (${brl(price)})`, callback_data: `up:${s.id}:y` }, flow ? colorOf(flow, "accept") : null)]];
  if (!s.options.hide_decline) kb.push([paint({ text: s.options.decline_text || "N\xE3o, obrigado", callback_data: `up:${s.id}:n` }, flow ? colorOf(flow, "decline") : null)]);
  const r = await tg(token2, "sendMessage", { chat_id: lead.chat_id, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb } });
  await deleteLater(botId, lead.chat_id, [...ids, r.message_id], s);
  return text;
}
async function boughtSince(leadId, since2) {
  const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("lead_id", leadId).in("status", ["pago", "teste"]).gte("created_at", since2);
  return (count ?? 0) > 0;
}
async function hasPix(leadId) {
  const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("lead_id", leadId);
  return (count ?? 0) > 0;
}
async function runQueue() {
  const { data: due } = await db.from("step_sends").select("id").eq("status", "agendado").lte("due_at", (/* @__PURE__ */ new Date()).toISOString()).order("due_at").limit(100);
  if (!due?.length) return 0;
  const { data } = await db.from("step_sends").update({ status: "enviando" }).in("id", due.map((d) => d.id)).eq("status", "agendado").select("*");
  let sent = 0;
  for (const row of data ?? []) {
    let status2 = "enviado";
    try {
      const [s, lead, bot] = await Promise.all([stepById(row.step_id), leadOf(row.lead_id), loadBot(row.bot_id)]);
      const flow = bot ? await loadFlow(bot) : null;
      if (!s || !lead || !bot || lead.is_blocked || flow?.settings?.engine === "quadro") status2 = "pulado";
      else if (s.kind === "downsell" && (await boughtSince(lead.id, row.created_at) || s.options.only_pix && !await hasPix(lead.id))) status2 = "pulado";
      else {
        const token2 = await botToken(bot);
        const text = s.kind === "downsell" ? await sendDownsell(bot, flow, token2, lead, s) : await sendUpsell(bot.id, flow, token2, lead, s);
        if (text) {
          await logMessage(lead.workspace_id, lead.id, "out", text, s.kind);
          sent++;
        } else status2 = "pulado";
      }
    } catch (e) {
      status2 = "erro";
      console.error("fila", e.message);
      if (/blocked|deactivated/i.test(e.message)) await db.from("bot_leads").update({ is_blocked: true }).eq("id", row.lead_id);
    }
    await db.from("step_sends").update({ status: status2, sent_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", row.id);
  }
  return sent;
}
async function markAnswer(stepId, leadId, status2) {
  const { data } = await db.from("step_sends").select("id,payment_id").eq("step_id", stepId).eq("lead_id", leadId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (data) await db.from("step_sends").update({ status: status2 }).eq("id", data.id);
  return data;
}
async function bumpOf(flowId, stage = "inicial") {
  const all = (await stepsOf(flowId, "bump")).filter((x) => x.offer_id);
  const stageOf = (x) => x.options?.stage || "inicial";
  const s = all.find((x) => stageOf(x) === stage) ?? (stage !== "inicial" ? all.find((x) => stageOf(x) === "inicial" && x.options?.all_stages) : void 0);
  if (!s) return null;
  const offer = await offerById(s.offer_id);
  return offer ? { step: s, offer } : null;
}
async function runPreview(bot, flow, token2, chatId, leadId, firstName, s) {
  const { error } = await db.from("step_sends").insert({ workspace_id: bot.workspace_id, step_id: s.id, lead_id: leadId, bot_id: bot.id, status: "enviado", sent_at: (/* @__PURE__ */ new Date()).toISOString() });
  if (error) return "Voc\xEA j\xE1 viu a pr\xE9via \u{1F609}";
  const ids = [];
  for (const m of (s.media ?? []).slice(0, 4)) {
    const method = m.type === "video" ? "sendVideo" : m.type === "audio" ? "sendAudio" : "sendPhoto";
    const field = m.type === "video" ? "video" : m.type === "audio" ? "audio" : "photo";
    const r = await tg(token2, method, { chat_id: chatId, [field]: m.url, ...await videoExtra(m), protect_content: true }).catch(() => null);
    if (r) ids.push(r.message_id);
  }
  const secs = Math.min(60, Math.max(3, Number(s.options.seconds ?? 15)));
  const finish2 = (async () => {
    await new Promise((r) => setTimeout(r, secs * 1e3));
    for (const id of ids) await tg(token2, "deleteMessage", { chat_id: chatId, message_id: id }).catch(() => {
    });
    const intro = fill(s.message || "A pr\xE9via acabou \u{1F440} Quer ver tudo? Escolha seu plano:", { nome: esc(firstName) });
    const text = await sendPlans(bot, flow, token2, chatId, intro);
    await logMessage(bot.workspace_id, leadId, "out", text, "previa");
  })();
  const rt = globalThis.EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(finish2);
  else await finish2;
  return `A pr\xE9via some em ${secs} segundos`;
}
async function schedulePixSeq(bot, leadId) {
  const all = await stepsOf(bot.default_flow_id, "downsell");
  const seq = all.filter((s) => s.options.pix_seq);
  if (!seq.length) return;
  const ids = seq.map((s) => s.id);
  const { count } = await db.from("step_sends").select("id", { count: "exact", head: true }).eq("lead_id", leadId).in("step_id", ids).eq("status", "agendado");
  if ((count ?? 0) > 0) return;
  const general = all.filter((s) => !s.options.pix_seq).map((s) => s.id);
  if (general.length) await db.from("step_sends").update({ status: "pulado" }).eq("lead_id", leadId).in("step_id", general).eq("status", "agendado");
  await enqueue(seq.map((s) => ({ workspace_id: bot.workspace_id, step_id: s.id, lead_id: leadId, bot_id: bot.id, due_at: later2(s.delay_min) })));
}

// supabase/functions/telegram/gwrule.ts
var MIN_AGE_MIN = 10;
var HOLD_H = 3;
var BACK_H = 12;
var STREAK = 6;
var LAST = 10;
var LAST_MIN = 2;
function onBackup(b, now = Date.now()) {
  if (!b.backup_gateway_id || b.gw_mode === "principal") return false;
  if (b.gw_mode === "reserva") return !b.gw_until || Date.parse(b.gw_until) > now;
  return !!b.gw_until && Date.parse(b.gw_until) > now;
}
function gatewayOrder(b, principal, now = Date.now()) {
  const list = onBackup(b, now) ? [b.backup_gateway_id, principal] : [principal, b.backup_gateway_id];
  return [...new Set(list.filter(Boolean))];
}
function byPerson(rows) {
  const m = /* @__PURE__ */ new Map();
  rows.forEach((r, i) => {
    const k = r.lead_id ?? `sem-${i}`;
    m.set(k, (m.get(k) ?? false) || r.paid);
  });
  return [...m.values()];
}
function badApproval(people) {
  if (people.length >= STREAK && people.slice(0, STREAK).every((p) => !p)) return `${STREAK} pessoas seguidas geraram o PIX e n\xE3o pagaram`;
  const last = people.slice(0, LAST), paid = last.filter(Boolean).length;
  return last.length === LAST && paid <= LAST_MIN ? `s\xF3 ${paid} das \xFAltimas ${LAST} pessoas pagaram` : null;
}

// supabase/functions/telegram/nxgate.ts
var base = (c) => c.sandbox ? "https://sandbox.nxgate.com.br" : "https://api.nxgate.com.br";
async function post(c, path, body, headers = {}) {
  const r = await fetch(base(c) + path, {
    method: "POST",
    signal: AbortSignal.timeout(12e3),
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ api_key: c.apiKey, ...body })
  });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b?.status === "error" || b?.error) {
    throw new Error(`NXGate: ${b?.error ?? b?.message ?? `erro ${r.status}`}`);
  }
  return b;
}
var pixCode = (b) => {
  const pi = b?.paymentInstruction ?? b?.payment_instruction;
  if (typeof pi === "string") return pi || null;
  return b?.paymentCode ?? pi?.pixCopyAndPaste ?? null;
};
async function createCharge(c, p) {
  const b = await post(c, "/v2/cobranca", {
    valor: Number(p.amount.toFixed(2)),
    moeda: "BRL",
    metodo: "PIX",
    descricao: p.description.slice(0, 255),
    magic_id: p.magicId,
    webhook: p.webhook,
    ...p.payerName ? { nome_pagador: p.payerName.slice(0, 255) } : {}
  }, { "X-Idempotency-Key": crypto.randomUUID() });
  let code = pixCode(b);
  const externalId = String(b.idTransaction ?? "");
  if (!externalId) throw new Error("NXGate n\xE3o devolveu o id da cobran\xE7a.");
  for (let i = 0; !code && i < 3; i++) {
    await new Promise((r) => setTimeout(r, 2e3));
    code = pixCode(await post(c, "/v2/consultar", { transaction_id: externalId }));
  }
  return { externalId, code, status: String(b.status ?? "waiting"), raw: b };
}
async function isPaid(c, externalId) {
  const b = await post(c, "/v2/consultar", { transaction_id: externalId });
  return { paid: b?.status === "paid", raw: b };
}
async function validSignature(secret, timestamp, header, rawBody) {
  if (!timestamp || !header?.startsWith("sha256=")) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1e3 - ts) > 300) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  const got = header.slice(7).toLowerCase();
  let diff = hex.length ^ got.length;
  for (let i = 0; i < Math.max(hex.length, got.length); i++) diff |= (hex.charCodeAt(i) || 0) ^ (got.charCodeAt(i) || 0);
  return diff === 0;
}
function readWebhook(body) {
  if (body?.type === "QR_CODE_COPY_AND_PASTE_PAID") {
    return { externalId: body?.data?.tx_id ?? null, magicId: body?.data?.magic_id ?? null, event: "paid" };
  }
  return { externalId: body?.transaction_id ?? body?.data?.tx_id ?? null, magicId: body?.data?.magic_id ?? null, event: String(body?.type ?? body?.status ?? "desconhecido") };
}

// supabase/functions/telegram/simplepix.ts
async function call2(name, url, init) {
  const r = await fetch(url, { ...init, headers: { Accept: "application/json", "Content-Type": "application/json", ...init.headers ?? {} } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b?.error) {
    const why = b?.message ?? b?.error ?? b?.errors?.[0]?.message ?? `erro ${r.status}`;
    const ip = r.status === 403 || /ip/i.test(String(why)) ? ` (confira se o IP est\xE1 liberado no painel da ${name})` : "";
    throw new Error(`${name}: ${typeof why === "string" ? why : JSON.stringify(why)}${ip}`);
  }
  return b;
}
var first = (...v) => v.find((x) => x != null && x !== "");
var pushBase = (c) => c.sandbox ? "https://api-sandbox.pushinpay.com.br/api" : "https://api.pushinpay.com.br/api";
var pushAuth = (c) => ({ Authorization: `Bearer ${c.token}` });
var pushinpay = {
  async create(c, p) {
    const cents = Math.round(p.amount * 100);
    if (cents < 50) throw new Error("PushinPay: valor m\xEDnimo \xE9 R$ 0,50.");
    const b = await call2("PushinPay", `${pushBase(c)}/pix/cashIn`, { method: "POST", headers: pushAuth(c), body: JSON.stringify({ value: cents, webhook_url: p.webhook }) });
    if (!b?.id) throw new Error("PushinPay n\xE3o devolveu o id da cobran\xE7a.");
    return { externalId: String(b.id), code: b.qr_code ?? null, status: String(b.status ?? "created"), raw: b };
  },
  async check(c, id) {
    const b = await call2("PushinPay", `${pushBase(c)}/transactions/${encodeURIComponent(id)}`, { method: "GET", headers: pushAuth(c) });
    return { paid: String(b?.status ?? "").toLowerCase() === "paid", raw: b, code: b?.qr_code ?? null };
  },
  async test(c) {
    try {
      await this.check(c, "00000000-0000-0000-0000-000000000000");
      return { ok: true, message: "A PushinPay respondeu com o token salvo." };
    } catch (e) {
      const m = e.message;
      const accepted = /n[aã]o encontrad|not found|404/i.test(m);
      return { ok: accepted, message: accepted ? "Token aceito pela PushinPay." : m };
    }
  },
  read(body) {
    const id = first(body?.id, body?.transaction_id, body?.data?.id);
    return { externalId: id ? String(id) : null, event: String(first(body?.status, "notificacao")).toLowerCase() };
  }
};
var WIIN = "https://api-v2.wiinpay.com.br";
var wiinpay = {
  async create(c, p) {
    if (p.amount < 3) throw new Error("WiinPay: valor m\xEDnimo \xE9 R$ 3,00.");
    const b = await call2("WiinPay", `${WIIN}/payment/create`, {
      method: "POST",
      body: JSON.stringify({
        api_key: c.token,
        value: Number(p.amount.toFixed(2)),
        name: (p.payerName || "Cliente Telegram").slice(0, 80),
        // O Telegram não informa e-mail: usamos um endereço de exemplo (domínio reservado, nunca recebe e-mail).
        email: `cliente${Date.now()}@example.com`,
        description: p.description.slice(0, 120),
        webhook_url: p.webhook,
        metadata: { origem: "superflow" }
      })
    });
    const d = b?.data ?? b;
    const id = first(d?.paymentId, d?.payment_id, d?.id, d?.payment?.id, b?.paymentId, b?.id);
    if (!id) throw new Error("WiinPay n\xE3o devolveu o id da cobran\xE7a.");
    const code = first(d?.qr_code, d?.qrCode, d?.pix_code, d?.pixCode, d?.copy_paste, d?.brcode, d?.payment?.qr_code, b?.qr_code) ?? null;
    return { externalId: String(id), code: typeof code === "string" ? code : null, status: "waiting", raw: b };
  },
  async check(c, id) {
    const b = await call2("WiinPay", `${WIIN}/payment/list/${encodeURIComponent(id)}`, { method: "GET", headers: { Authorization: `Bearer ${c.token}` } });
    const pay = b?.data?.payment ?? b?.data ?? b;
    const st = String(first(pay?.status, b?.status, "")).toUpperCase();
    return { paid: ["PAID", "APPROVED", "COMPLETED"].includes(st), raw: b, code: first(pay?.qr_code, pay?.qrCode) ?? null };
  },
  async test(c) {
    try {
      await this.check(c, "pay_teste_superflow");
      return { ok: true, message: "A WiinPay respondeu com a chave salva." };
    } catch (e) {
      const m = e.message;
      const accepted = /n[aã]o encontrad|not found|404/i.test(m);
      return { ok: accepted, message: accepted ? "Chave aceita pela WiinPay." : m };
    }
  },
  read(body) {
    const d = body?.data ?? body;
    const id = first(d?.payment_id, d?.paymentId, d?.id, d?.payment?.id, body?.payment_id);
    return { externalId: id ? String(id) : null, event: String(first(d?.status, body?.status, "notificacao")).toLowerCase() };
  }
};

// supabase/functions/telegram/syncpay.ts
var BASE = "https://api.syncpayments.com.br";
var PAID = /* @__PURE__ */ new Set(["paid", "completed", "approved", "confirmed", "success", "succeeded", "pago", "aprovado", "concluido"]);
var tokens = /* @__PURE__ */ new Map();
async function call3(path, init) {
  const r = await fetch(BASE + path, { signal: AbortSignal.timeout(12e3), ...init });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b?.error) {
    const why = b?.message ?? b?.error ?? `erro ${r.status}`;
    const ip = /ip|forbidden|n[aã]o autorizad/i.test(String(why)) || r.status === 403 ? " (confira se o IP est\xE1 liberado no painel da SyncPay)" : "";
    throw new Error(`SyncPay: ${why}${ip}`);
  }
  return b;
}
async function token(c) {
  const hit = tokens.get(c.gatewayId);
  if (hit && hit.exp > Date.now() + 6e4) return hit.token;
  const b = await call3("/api/partner/v1/auth-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: c.clientId, client_secret: c.clientSecret })
  });
  if (!b?.access_token) throw new Error("SyncPay n\xE3o devolveu o token de acesso.");
  const secs = Number(b.expires_in ?? 3e3);
  tokens.set(c.gatewayId, { token: b.access_token, exp: Date.now() + Math.max(300, secs) * 1e3 });
  return b.access_token;
}
var auth = async (c) => ({ "Content-Type": "application/json", Authorization: `Bearer ${await token(c)}` });
async function createCharge2(c, p) {
  const b = await call3("/api/partner/v1/cash-in", {
    method: "POST",
    headers: await auth(c),
    body: JSON.stringify({ amount: Number(p.amount.toFixed(2)), description: p.description.slice(0, 120), webhook_url: p.webhook })
  });
  const id = String(b?.identifier ?? b?.data?.identifier ?? b?.id ?? "");
  if (!id) throw new Error("SyncPay n\xE3o devolveu o id da cobran\xE7a.");
  return { externalId: id, code: b?.pix_code ?? b?.data?.pix_code ?? null, status: "waiting", raw: b };
}
function statusOf(raw) {
  return String(raw?.data?.status ?? raw?.status ?? "").toLowerCase();
}
async function check(c, id) {
  const b = await call3(`/api/partner/v1/transaction/${encodeURIComponent(id)}`, { method: "GET", headers: await auth(c) });
  return { paid: PAID.has(statusOf(b)), raw: b, code: b?.data?.pix_code ?? null };
}
async function testAuth(c) {
  tokens.delete(c.gatewayId);
  await token(c);
}
function readWebhook2(body) {
  const d = body?.data ?? body ?? {};
  const id = d.identifier ?? d.id ?? d.reference_id ?? d.transaction_id ?? body?.identifier ?? null;
  return { externalId: id ? String(id) : null, event: statusOf(body) || "notificacao" };
}

// supabase/functions/telegram/gateways.ts
var PROVIDERS = ["nxgate", "syncpay", "pushinpay", "wiinpay"];
var SIMPLE = { pushinpay, wiinpay };
async function configOf(g) {
  const secret = await readSecret(g.secret_id);
  if (!secret) throw new Error(`${g.name}: falta salvar a chave.`);
  if (g.provider === "nxgate") return { kind: "nxgate", nx: { apiKey: secret, sandbox: g.sandbox } };
  if (g.provider === "pushinpay" || g.provider === "wiinpay") return { kind: g.provider, tk: { token: secret, sandbox: g.sandbox } };
  if (g.provider === "syncpay") {
    let j = {};
    try {
      j = JSON.parse(secret);
    } catch {
    }
    if (!j.client_id || !j.client_secret) throw new Error(`${g.name}: credenciais da SyncPay incompletas.`);
    return { kind: "syncpay", sync: { gatewayId: g.id, clientId: j.client_id, clientSecret: j.client_secret } };
  }
  throw new Error(`Gateway ${g.provider} ainda n\xE3o suportado.`);
}
async function createCharge3(g, p) {
  const c = await configOf(g);
  if (c.kind === "nxgate") return await createCharge(c.nx, p);
  if (c.kind === "syncpay") return await createCharge2(c.sync, p);
  return await SIMPLE[c.kind].create(c.tk, p);
}
async function check2(g, externalId) {
  const c = await configOf(g);
  if (c.kind === "syncpay") return await check(c.sync, externalId);
  if (c.kind !== "nxgate") return await SIMPLE[c.kind].check(c.tk, externalId);
  const r = await isPaid(c.nx, externalId);
  const raw = r.raw;
  const pi = raw?.payment_instruction ?? raw?.paymentInstruction;
  return { ...r, code: typeof pi === "string" ? pi || null : pi?.pixCopyAndPaste ?? raw?.paymentCode ?? null };
}
async function test(g) {
  const c = await configOf(g);
  if (c.kind === "pushinpay" || c.kind === "wiinpay") return await SIMPLE[c.kind].test(c.tk);
  if (c.kind === "syncpay") {
    try {
      await testAuth(c.sync);
      return { ok: true, message: "A SyncPay aceitou as credenciais." };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
  if (c.kind !== "nxgate") throw new Error("Gateway n\xE3o suportado.");
  try {
    await isPaid(c.nx, "00000000-0000-0000-0000-000000000000");
    return { ok: true, message: "A NXGate respondeu com a chave salva." };
  } catch (e) {
    const m = e.message;
    const accepted = /n[aã]o encontrad|not found/i.test(m);
    return { ok: accepted, message: accepted ? "Chave aceita pela NXGate." : m };
  }
}
async function candidatesOnly(ws, ids) {
  if (!ids.length) return [];
  const { data } = await db.from("gateways").select("*").eq("workspace_id", ws).eq("active", true).in("provider", PROVIDERS).not("secret_id", "is", null).in("id", ids);
  const list = data ?? [];
  return ids.map((id) => list.find((g) => g.id === id)).filter(Boolean);
}
var principalOf = (bot, flow, shared = false) => shared ? bot.gateway_id : flow?.settings?.gateway_id || bot.gateway_id;
async function selectedForBot(bot, flow) {
  const { data: activeBots, error } = await db.from("bots").select("id,default_flow_id,gateway_id,backup_gateway_id").eq("workspace_id", bot.workspace_id).eq("mode", "ativo");
  if (error || !activeBots) return [];
  const shared = !!flow && activeBots.filter((b) => b.default_flow_id === flow.id).length > 1;
  const ids = gatewayOrder(bot, principalOf(bot, flow, shared));
  if (!ids.length) return [];
  const others = activeBots.filter((b) => b.id !== bot.id);
  const { data: flows, error: flowsError } = others.length ? await db.from("bot_flows").select("id,settings").in("id", others.map((b) => b.default_flow_id).filter(Boolean)) : { data: [], error: null };
  if (flowsError) return [];
  const taken = new Set([...others.flatMap((b) => [b.gateway_id, b.backup_gateway_id]), ...(flows ?? []).filter((f) => f.id !== flow?.id).map((f) => f.settings?.gateway_id)].filter(Boolean));
  return (await candidatesOnly(bot.workspace_id, ids.filter((id) => !taken.has(id)))).filter((g) => !g.reserved_for || g.reserved_for === bot.id);
}
async function markFailure(g, message) {
  await db.from("gateways").update({ last_error: message.slice(0, 300), last_error_at: (/* @__PURE__ */ new Date()).toISOString(), fail_count: (g.fail_count ?? 0) + 1 }).eq("id", g.id);
}
async function markSuccess(g) {
  if (g.fail_count) await db.from("gateways").update({ fail_count: 0 }).eq("id", g.id);
}
async function chargeWithFallback(list, p) {
  let last = null;
  const tried = [];
  for (const g of list) {
    try {
      const charge = await createCharge3(g, { ...p, webhook: p.webhookFor(g) });
      await markSuccess(g);
      return { gateway: g, charge, tried };
    } catch (e) {
      last = e;
      tried.push(g.name);
      console.error("gateway falhou", g.name, last.message);
      await markFailure(g, last.message);
    }
  }
  throw last ?? new Error("Nenhum gateway ligado com chave salva.");
}
function readWebhook3(provider, body) {
  if (provider === "syncpay" || provider === "pushinpay" || provider === "wiinpay") {
    const w2 = provider === "syncpay" ? readWebhook2(body) : SIMPLE[provider].read(body);
    return { externalId: w2.externalId, magicId: null, event: w2.event, shouldCheck: !!w2.externalId };
  }
  const w = readWebhook(body);
  return { ...w, shouldCheck: w.event === "paid" && !!(w.externalId || w.magicId) };
}
async function verifySignature(provider, secret, req, raw) {
  if (!secret || provider !== "nxgate") return null;
  return await validSignature(secret, req.headers.get("x-nxgate-timestamp"), req.headers.get("x-nxgate-signature"), raw);
}

// supabase/functions/telegram/alerts.ts
async function alert(bot, what, detail = "") {
  try {
    const flow = await loadFlow(bot);
    const gid = flow?.settings.alert_group_id;
    if (!gid) return;
    const { data: ok2 } = await db.rpc("rate_ok", { _key: `alert:${bot.id}:${what}:${detail.slice(0, 80)}`, _max: 1, _secs: 900 });
    if (ok2 === false) return;
    const { data: grp } = await db.from("vip_groups").select("chat_id").eq("id", gid).maybeSingle();
    if (!grp) return;
    const text = `\u26A0\uFE0F <b>Alerta \xB7 @${esc(bot.username ?? bot.name)}</b>
${esc(what)}${detail ? `
<code>${esc(detail.slice(0, 500))}</code>` : ""}`;
    await tg(await botToken(bot), "sendMessage", { chat_id: grp.chat_id, text, parse_mode: "HTML" });
  } catch (e) {
    console.error("alerta", e.message);
  }
}

// supabase/functions/telegram/tracking.ts
var META = { start: "Lead", pix: "InitiateCheckout", paid: "Purchase" };
var TIKTOK = { start: "Contact", pix: "InitiateCheckout", paid: "CompletePayment" };
async function sha(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return void 0;
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
var utc = (iso2) => iso2 ? new Date(iso2).toISOString().slice(0, 19).replace("T", " ") : null;
async function profileOf(bot) {
  if (!bot.default_flow_id) return null;
  const { data: f } = await db.from("bot_flows").select("tracking_profile_id").eq("id", bot.default_flow_id).maybeSingle();
  if (!f?.tracking_profile_id) return null;
  const { data } = await db.from("tracking_profiles").select("*").eq("id", f.tracking_profile_id).eq("active", true).maybeSingle();
  return data;
}
async function leadData(leadId) {
  if (!leadId) return { lead: null, click: null };
  const { data: lead } = await db.from("bot_leads").select("id,telegram_user_id,first_name,last_name,username,click_id,start_param").eq("id", leadId).maybeSingle();
  const { data: click2 } = lead?.click_id ? await db.from("tracking_clicks").select("params,ip,user_agent,created_at").eq("id", lead.click_id).maybeSingle() : { data: null };
  return { lead, click: click2 };
}
async function paymentData(id) {
  if (!id) return null;
  const { data } = await db.from("payments").select("id,amount,fee,status,created_at,paid_at,offer_id,offers(name)").eq("id", id).maybeSingle();
  return data;
}
async function reserve(ws, profile, platform, kind2, key2, leadId, paymentId) {
  const { data, error } = await db.from("tracking_events").insert({ workspace_id: ws, profile_id: profile, platform, event: kind2, event_key: `${kind2}:${key2}`, lead_id: leadId, payment_id: paymentId }).select("id").maybeSingle();
  return error ? null : data?.id;
}
async function finish(id, ok2, response) {
  await db.from("tracking_events").update({ status: ok2 ? "ok" : "erro", response: response.slice(0, 500) }).eq("id", id);
}
async function post2(url, body, headers = {}) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  const text = await r.text();
  return { ok: r.ok, status: r.status, text };
}
async function sendMeta(tp, token2, kind2, eventId, d) {
  const p = d.click?.params ?? {};
  const clickMs = d.click?.created_at ? new Date(d.click.created_at).getTime() : Date.now();
  const user = {
    external_id: [await sha(String(d.lead?.telegram_user_id ?? ""))].filter(Boolean),
    fn: [await sha(d.lead?.first_name)].filter(Boolean),
    ln: [await sha(d.lead?.last_name)].filter(Boolean),
    client_ip_address: d.click?.ip || void 0,
    client_user_agent: d.click?.user_agent || void 0,
    fbc: p.fbc || (p.fbclid ? `fb.1.${clickMs}.${p.fbclid}` : void 0),
    fbp: p.fbp || void 0
  };
  const ev = {
    event_name: META[kind2],
    event_time: Math.floor(Date.now() / 1e3),
    event_id: eventId,
    action_source: user.client_user_agent ? "website" : "chat",
    event_source_url: p.page || void 0,
    user_data: user
  };
  if (d.pay) ev.custom_data = { currency: "BRL", value: Number(d.pay.amount), content_name: d.pay.offers?.name ?? void 0, content_ids: d.pay.offer_id ? [d.pay.offer_id] : void 0, order_id: d.pay.id };
  const r = await post2(`https://graph.facebook.com/v21.0/${encodeURIComponent(tp.meta_pixel_id)}/events`, { data: [ev], access_token: token2, ...tp.meta_test_code ? { test_event_code: tp.meta_test_code } : {} });
  return { ok: r.ok, text: `${r.status} ${r.text}` };
}
async function sendTikTok(tp, token2, kind2, eventId, d) {
  const p = d.click?.params ?? {};
  const ev = {
    event: TIKTOK[kind2],
    event_time: Math.floor(Date.now() / 1e3),
    event_id: eventId,
    user: { external_id: await sha(String(d.lead?.telegram_user_id ?? "")), ttclid: p.ttclid || void 0, ttp: p.ttp || void 0, ip: d.click?.ip || void 0, user_agent: d.click?.user_agent || void 0 },
    ...p.page ? { page: { url: p.page } } : {}
  };
  if (d.pay) ev.properties = { currency: "BRL", value: Number(d.pay.amount), content_type: "product", contents: [{ content_id: d.pay.offer_id ?? d.pay.id, content_name: d.pay.offers?.name ?? "Produto", price: Number(d.pay.amount), quantity: 1 }] };
  const r = await post2("https://business-api.tiktok.com/open_api/v1.3/event/track/", { event_source: "web", event_source_id: tp.tiktok_pixel_id, data: [ev] }, { "Access-Token": token2 });
  let code = -1;
  try {
    code = JSON.parse(r.text)?.code ?? -1;
  } catch {
  }
  return { ok: r.ok && code === 0, text: `${r.status} ${r.text}` };
}
async function sendUtmify(token2, kind2, d) {
  const p = d.click?.params ?? {};
  const pay = d.pay;
  const cents = Math.round(Number(pay.amount) * 100), fee = Math.round(Number(pay.fee ?? 0) * 100);
  const name = [d.lead?.first_name, d.lead?.last_name].filter(Boolean).join(" ") || d.lead?.username || "Cliente Telegram";
  const body = {
    orderId: pay.id,
    platform: "Superflow",
    paymentMethod: "pix",
    status: kind2 === "paid" ? "paid" : "waiting_payment",
    createdAt: utc(pay.created_at),
    approvedDate: kind2 === "paid" ? utc(pay.paid_at ?? (/* @__PURE__ */ new Date()).toISOString()) : null,
    refundedAt: null,
    // O Telegram não informa e-mail: usamos um endereço técnico com o id do usuário (domínio reservado, nunca recebe e-mail).
    customer: { name, email: `tg${d.lead?.telegram_user_id ?? "0"}@telegram.invalid`, phone: null, document: null, country: "BR", ip: d.click?.ip || void 0 },
    products: [{ id: pay.offer_id ?? pay.id, name: pay.offers?.name ?? "Produto", planId: null, planName: null, quantity: 1, priceInCents: cents }],
    trackingParameters: { src: p.src ?? null, sck: p.sck ?? null, utm_source: p.utm_source ?? null, utm_campaign: p.utm_campaign ?? null, utm_medium: p.utm_medium ?? null, utm_content: p.utm_content ?? null, utm_term: p.utm_term ?? null },
    commission: { totalPriceInCents: cents, gatewayFeeInCents: fee, userCommissionInCents: Math.max(0, cents - fee), currency: "BRL" }
  };
  const r = await post2("https://api.utmify.com.br/api-credentials/orders", body, { "x-api-token": token2 });
  return { ok: r.ok, text: `${r.status} ${r.text}` };
}
async function run(kind2, c) {
  const tp = await profileOf(c.bot);
  if (!tp || tp.events?.[kind2] === false) return;
  const [ld, pay] = await Promise.all([leadData(c.leadId), paymentData(c.payment?.id)]);
  const d = { ...ld, pay };
  const key2 = kind2 === "start" ? c.leadId ?? "" : c.payment?.id ?? "";
  if (!key2) return;
  const eventId = `${kind2}_${key2}`;
  const jobs = [];
  if (tp.meta_pixel_id && tp.meta_token_secret_id) jobs.push({ platform: "meta", go: async () => sendMeta(tp, await readSecret(tp.meta_token_secret_id), kind2, eventId, d) });
  if (tp.tiktok_pixel_id && tp.tiktok_token_secret_id) jobs.push({ platform: "tiktok", go: async () => sendTikTok(tp, await readSecret(tp.tiktok_token_secret_id), kind2, eventId, d) });
  if (tp.utmify_token_secret_id && kind2 !== "start" && pay) jobs.push({ platform: "utmify", go: async () => sendUtmify(await readSecret(tp.utmify_token_secret_id), kind2, d) });
  await Promise.all(jobs.map(async (j) => {
    const id = await reserve(c.bot.workspace_id, tp.id, j.platform, kind2, key2, c.leadId, c.payment?.id ?? null);
    if (!id) return;
    try {
      const r = await j.go();
      await finish(id, r.ok, r.text);
    } catch (e) {
      await finish(id, false, e.message);
    }
  }));
}
async function track(kind2, c) {
  if (c.leadId) {
    const { data: l } = await db.from("bot_leads").select("is_test").eq("id", c.leadId).maybeSingle();
    if (l?.is_test) return;
  }
  const work = run(kind2, c).catch((e) => console.error("rastreio", e.message));
  const rt = globalThis.EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(work);
  else await work;
}
async function attachOrigin(ws, leadId, param) {
  if (!param) return;
  if (/^c[0-9a-f]{32}$/.test(param)) {
    const h = param.slice(1);
    const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    const { data: click2 } = await db.from("tracking_clicks").select("id,link_id").eq("id", id).eq("workspace_id", ws).maybeSingle();
    if (click2) await db.from("bot_leads").update({ click_id: click2.id, link_id: click2.link_id }).eq("id", leadId).is("click_id", null);
    return;
  }
  const { data: link } = await db.from("tracking_links").select("id").eq("slug", param).eq("workspace_id", ws).maybeSingle();
  if (link) await db.from("bot_leads").update({ link_id: link.id }).eq("id", leadId).is("link_id", null);
}

// supabase/functions/telegram/card.ts
var PENDING = "\u{1F4B3} <b>{plano}</b> \u2014 {valor}\n\nCard checkout is being set up and will be available very soon. Tap below to talk to our support and get access now \u{1F447}";
var isCard = (flow) => flow?.settings.pay_method === "card";
async function cardPayment(bot, flow, token2, chatId, leadId, o) {
  const L = loc(flow);
  const extras = o.extras ?? [];
  const total = o.total != null ? o.total : o.amount + extras.reduce((s, x) => s + Number(x.price), 0);
  const label = [o.offer.name, ...extras.map((x) => x.name)].join(" + ");
  const text = fill(flow.settings.card?.pending_text || PENDING, { plano: esc(label), valor: L.m(total) });
  const at = String(flow.settings.support ?? "").replace(/^@/, "");
  const url = flow.settings.pix_help_url || (at ? `https://t.me/${at}` : "");
  await tg(token2, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...url ? { reply_markup: { inline_keyboard: [[{ text: L.t("\u{1F4AC} Falar com o suporte"), url }]] } } : {} });
  await logMessage(bot.workspace_id, leadId, "out", text, "cartao");
  later(alert(bot, "Pagamento por cart\xE3o ainda n\xE3o ligado (escolher a gateway)", `${label} \xB7 ${L.m(total)}`));
  return "";
}

// supabase/functions/telegram/pix.ts
var DEFAULT_PIX = "\u{1F4B8} <b>{plano}</b> \u2014 {valor}\n\nCopie o c\xF3digo abaixo e pague no app do seu banco (PIX copia e cola):";
var NAMES = ["Lucas", "Ana", "Pedro", "Julia", "Rafael", "Bruna", "Gabriel", "Camila", "Mateus", "Larissa", "Felipe", "Beatriz"];
async function socialProof(flow, token2, chatId, label) {
  const sp = flow?.settings.social_proof;
  const list = (sp?.messages ?? []).map((m) => m.trim()).filter(Boolean);
  if (!sp?.enabled || !list.length) return;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: fill(pick(list), { nome: pick(NAMES), plano: esc(label) }) }).catch(() => {
  });
}
async function sendPix(bot, flow, token2, chatId, p, label, firstName) {
  const s = flow?.settings ?? {};
  const buttons = { inline_keyboard: [[paint({ text: "\u2705 J\xE1 paguei", callback_data: `check:${p.id}` }, colorOf(flow, "pay"))]] };
  if (s.pix_media?.length) await sendMedia(token2, chatId, s.pix_media).catch((e) => console.error("m\xEDdia pix", e.message));
  const head = fill(s.pix_text || ((s.pix_layout ?? "passos") === "passos" ? DEFAULT_STEPS : DEFAULT_PIX), { nome: esc(firstName), plano: esc(label), valor: brl(p.amount) });
  const tail = "Assim que o pagamento cair, eu libero seu acesso aqui. Se demorar, toque em <b>J\xE1 paguei</b>.";
  const showQr = s.pix_show_qr !== false;
  let text;
  if (!p.pix_code) {
    text = `\u{1F4B8} Seu PIX de ${brl(p.amount)} est\xE1 sendo gerado. Toque em <b>J\xE1 paguei</b> depois de pagar, ou em alguns segundos para ver o c\xF3digo.`;
    await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", reply_markup: buttons, text });
  } else if ((s.pix_layout ?? "passos") === "passos") {
    text = await sendPixSteps(flow, token2, chatId, p, head, showQr);
  } else if (s.pix_layout === "compacto" && showQr) {
    text = `${head}

<code>${esc(p.pix_code)}</code>`;
    const ok2 = await sendQr(token2, chatId, p.pix_code, text.slice(0, 1024), { parse_mode: "HTML", reply_markup: buttons }).then(() => true, () => false);
    if (!ok2) await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", reply_markup: buttons, text: `${text}

${tail}` });
  } else {
    if (showQr) await sendQr(token2, chatId, p.pix_code, `PIX de ${brl(p.amount)} \u2014 ${label}`).catch((e) => console.error("qr", e.message));
    if (s.pix_code_separate) {
      text = `${head}

${tail}`;
      await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text });
      await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", reply_markup: buttons, text: `<code>${esc(p.pix_code)}</code>` });
    } else {
      text = `${head}

<code>${esc(p.pix_code)}</code>

${tail}`;
      await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", reply_markup: buttons, text });
    }
  }
  await logMessage(bot.workspace_id, p.lead_id, "out", text, "pix");
  await socialProof(flow, token2, chatId, label);
}
var DEFAULT_STEPS = '\u2705 <b>Como realizar o pagamento:</b>\n\n1. Abra o aplicativo do seu banco.\n2. Selecione a op\xE7\xE3o "Pagar" ou "PIX".\n3. Escolha "PIX Copia e Cola".\n4. Cole o c\xF3digo abaixo e finalize o pagamento com seguran\xE7a.';
function helpUrl(flow) {
  const s = flow?.settings ?? {};
  if (/^https:\/\//.test(s.pix_help_url ?? "")) return s.pix_help_url;
  const sup = (s.support ?? "").trim().replace(/^@/, "");
  return /^[A-Za-z0-9_]{4,32}$/.test(sup) ? `https://t.me/${sup}` : null;
}
async function sendPixSteps(flow, token2, chatId, p, head, showQr) {
  const s = flow?.settings ?? {};
  const code = p.pix_code ?? "";
  if (showQr) await sendQr(token2, chatId, code, (s.pix_qr_caption || "Escaneie o QR Code para pagar").slice(0, 1024)).catch((e) => console.error("qr", e.message));
  await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: head });
  await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: s.pix_copy_label || "Copie o c\xF3digo abaixo:" });
  await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: `<code>${esc(code)}</code>` });
  const kb = [[paint({ text: s.pix_check_text || "\u2705 Verificar status", callback_data: `check:${p.id}` }, colorOf(flow, "pay"))]];
  if (code.length <= 256) kb.push([{ text: s.pix_copy_text || "\u{1F4CB} Copiar c\xF3digo", copy_text: { text: code } }]);
  const help = helpUrl(flow);
  if (help && s.pix_help_text !== "-") kb.push([{ text: s.pix_help_text || "\u2753 Problemas com o PIX? Fale com o suporte", url: help }]);
  const cta = s.pix_cta || "Ap\xF3s efetuar o pagamento, clique no bot\xE3o abaixo \u2935\uFE0F";
  await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: cta, reply_markup: { inline_keyboard: kb } });
  return `${head}

<code>${esc(code)}</code>`;
}
var fakeCharge = (gateway, id) => ({
  gateway,
  tried: [],
  charge: { externalId: `teste-${id}`, code: `00020126TESTE-SUPERFLOW-NAO-PAGUE-${id.replace(/-/g, "").slice(0, 16).toUpperCase()}6304TEST`, raw: { teste: true } }
});
async function createPix(bot, flow, token2, chatId, leadId, from, o) {
  if (flow && isCard(flow)) return await cardPayment(bot, flow, token2, chatId, leadId, o);
  const extras = o.extras ?? [];
  const cents = flow?.settings.price_variation && !o.exact ? parseInt(leadId.replace(/-/g, "").slice(-6), 16) % 9 + 1 : 0;
  const { data: lead } = await db.from("bot_leads").select("is_test,test_real_pix").eq("id", leadId).maybeSingle();
  const realOne = !!lead?.is_test && !!lead?.test_real_pix;
  const base2 = o.total != null ? o.total : o.amount + extras.reduce((s, x) => s + Number(x.price), 0);
  const total = realOne ? 1 : Math.round(base2 * 100 + cents) / 100;
  const label = [o.offer.name, ...extras.map((x) => x.name)].join(" + ");
  const since2 = new Date(Date.now() - 20 * 6e4).toISOString();
  const chosen = o.only ? await candidatesOnly(bot.workspace_id, o.only) : await selectedForBot(bot, flow);
  const list = o.avoid ? [...chosen.filter((g) => g.id !== o.avoid), ...chosen.filter((g) => g.id === o.avoid)] : chosen;
  if (!list.length) return "Pagamento indispon\xEDvel no momento.";
  let rq = db.from("payments").select("*").eq("lead_id", leadId).eq("offer_id", o.offer.id).eq("kind", o.kind).eq("gateway_id", list[0].id).eq("amount", total).eq("status", "gerado").gte("created_at", since2);
  if (o.cxTarget) rq = rq.eq("cx_target", o.cxTarget);
  const { data: recent } = await rq.order("created_at", { ascending: false }).limit(1).maybeSingle();
  const intro = async () => {
    if (!o.intro) return;
    await tg(token2, "sendMessage", { chat_id: chatId, text: o.intro });
    await logMessage(bot.workspace_id, leadId, "out", o.intro, "painel");
  };
  if (recent) {
    await intro();
    await sendPix(bot, flow, token2, chatId, recent, label, from.first_name ?? "");
    return "Reenviei o seu PIX.";
  }
  const id = crypto.randomUUID();
  const test2 = !!lead?.is_test && !realOne;
  const { gateway: gw, charge, tried } = test2 ? fakeCharge(list[0], id) : await chargeWithFallback(list, {
    amount: total,
    description: label.slice(0, 255),
    magicId: id,
    webhookFor: (g) => `${SUPABASE_URL}/functions/v1/telegram/pay/${g.id}`,
    payerName: [from.first_name, from.last_name].filter(Boolean).join(" ") || void 0
  });
  const { data: p, error } = await db.from("payments").insert({
    id,
    workspace_id: bot.workspace_id,
    bot_id: bot.id,
    lead_id: leadId,
    offer_id: o.offer.id,
    gateway_id: gw.id,
    kind: o.kind,
    extra_offer_ids: extras.map((x) => x.id),
    step_id: o.stepId ?? null,
    campaign_id: o.campaignId ?? null,
    is_test: test2,
    cx_target: o.cxTarget ?? null,
    rescue_of: o.rescueOf ?? null,
    external_id: charge.externalId,
    amount: total,
    pix_code: charge.code,
    raw: tried.length ? { gateway: charge.raw, fallback_de: tried } : charge.raw,
    qr_sent: !!charge.code
  }).select("*").single();
  if (error) throw new Error(error.message);
  if (o.onCreated) await o.onCreated(p).catch((e) => console.error("quadro pix", e.message));
  if (tried.length) later(alert(bot, `${tried.join(" e ")} falhou ao gerar um PIX. Saiu pela ${gw.name}, o cliente n\xE3o percebeu.`));
  await intro();
  await sendPix(bot, flow, token2, chatId, p, label, from.first_name ?? "");
  if (test2) {
    await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: "\u{1F9EA} <b>Modo teste:</b> este PIX \xE9 de mentira. Toque em <b>Verificar status</b> (ou J\xE1 paguei) para simular o pagamento aprovado." });
    return "PIX de teste gerado!";
  }
  if (realOne) await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: "\u{1F9EA} <b>Conta do dono:</b> este PIX \xE9 de verdade, mas sai por <b>R$ 1,00</b> (o pre\xE7o real seria " + brl(base2) + "). Pagando, a entrega \xE9 a real." });
  await track("pix", { bot, leadId, payment: p, label });
  if (flow?.settings?.engine !== "quadro" && o.kind !== "renovacao" && !o.rescueOf) later(schedulePixSeq(bot, leadId));
  return "PIX gerado!";
}

// supabase/functions/telegram/combo.ts
function allPrice(cfg, have) {
  const ids = cfg.offer_ids ?? [], price = Number(cfg.all_price ?? 0);
  if (!(price > 0) || ids.length < 2 || cfg.all_until && Date.now() >= new Date(cfg.all_until).getTime()) return 0;
  if (ids.filter((x) => cfg.exclusive?.includes(x)).length > 1) return 0;
  return ids.every((id) => have.some((o) => o.id === id)) ? price : 0;
}
var allLabel = (total, full) => ` (-${Math.floor((1 - total / full) * 100)}%)`;
var fixedFor = (cfg, n) => (cfg.prices ?? []).find((p) => Number(p.qty) === n && Number(p.price) > 0);
var comboPct = (cfg, n) => Math.min(90, Math.max(0, ...(cfg.tiers ?? []).filter((t) => n >= Number(t.min)).map((t) => Number(t.pct))));
function comboPrice(cfg, sel, L = PT_LOC) {
  const full = Math.round(sel.reduce((t, o) => t + Number(o.price), 0) * 100) / 100;
  const every = allPrice(cfg, sel);
  if (every && every < full) return { total: every, full, label: allLabel(every, full) };
  if (cfg.price_mode === "fixed") {
    const f = fixedFor(cfg, sel.length);
    const total = f ? Math.min(full, Number(f.price)) : full;
    return { total, full, label: f && total < full ? ` (${L.en ? "was" : "de"} ${L.m(full)})` : "" };
  }
  const pct = comboPct(cfg, sel.length);
  return { total: discounted(full, pct), full, label: pct ? ` (-${pct}%)` : "" };
}
function comboRules(cfg, L = PT_LOC, have = []) {
  const every = allPrice(cfg, have);
  return [tierRules(cfg, L), every ? `\u{1F525} ${L.en ? "All" : "Todos os"} ${cfg.offer_ids.length}: <b>${L.m(every)}</b>` : ""].filter(Boolean).join("\n");
}
function tierRules(cfg, L) {
  const items = (n) => n === 1 ? "item" : L.en ? "items" : "itens";
  if (cfg.price_mode === "fixed") {
    return (cfg.prices ?? []).filter((p) => Number(p.price) > 0).sort((a, b) => a.qty - b.qty).map((p) => `${p.qty} ${items(p.qty)}: <b>${L.m(Number(p.price))}</b>`).join("\n");
  }
  return (cfg.tiers ?? []).filter((t) => t.pct > 0).map((t) => `${t.min}+ ${items(2)}: <b>-${t.pct}%</b>`).join("\n");
}
function toggle(cfg, picked, id) {
  if (id === "all") return [...cfg.offer_ids ?? []];
  const ex = cfg.exclusive ?? [];
  return picked.includes(id) ? picked.filter((x) => x !== id) : [...picked.filter((x) => !(ex.includes(id) && ex.includes(x))), id];
}
function allButton(cfg, have, picked, cb, L = PT_LOC) {
  const every = allPrice(cfg, have);
  return every && !allPrice(cfg, picked) ? [[{ text: `\u{1F525} ${L.en ? "Select all" : "Marcar todos os"} ${cfg.offer_ids.length} \xB7 ${L.m(every)}`, callback_data: cb }]] : [];
}
function comboKeyboard(cfg, offers, picked, cb, ok2, paint2, L = PT_LOC) {
  const custom = cfg.plan_buttons ?? {};
  const rows = offers.map((o) => [paint2({ text: `${picked.includes(o.id) ? "\u2705" : "\u2B1C"} ${(custom[o.id]?.text || `${o.name} \xB7 {valor}`).replace(/\{valor\}/g, L.m(Number(o.price)))}`.slice(0, 64), callback_data: cb(o.id) }, custom[o.id]?.color ?? null)]);
  const sel = offers.filter((o) => picked.includes(o.id));
  rows.push(...allButton(cfg, offers, sel, cb("all"), L));
  if (sel.length) {
    const p = comboPrice(cfg, sel, L);
    rows.push([paint2({ text: `${cfg.finish_text || L.t("\u{1F4B0} Finalizar")} \xB7 ${L.m(p.total)}${p.label}`.slice(0, 64), callback_data: ok2 }, "success")]);
  }
  return rows;
}
var comboOffers = (cfg, all) => (cfg.offer_ids ?? []).map((id) => all.find((o) => o.id === id)).filter(Boolean);
var isUpgrade = (base2, o) => !!base2.tag && o.tag === base2.tag && o.id !== base2.id;
function bumpSel(base2, sel) {
  const up = sel.find((o) => isUpgrade(base2, o));
  const extras = sel.filter((o) => o !== up);
  return { main: up ?? base2, extras, all: [up ?? base2, ...extras] };
}
function bumpPrice(cfg, base2, sel, L = PT_LOC) {
  const b = bumpSel(base2, sel);
  if (!cfg.extras_only) return { ...comboPrice(cfg, b.all, L), b };
  const round = (n) => Math.round(n * 100) / 100;
  const every = allPrice(cfg, b.all), sum = round(b.all.reduce((t, o) => t + Number(o.price), 0));
  if (every && every < sum) return { total: every, full: sum, label: allLabel(every, sum), b };
  const main = Number(b.main.price);
  const fullEx = round(b.extras.reduce((t, o) => t + Number(o.price), 0));
  let ex = fullEx, label = "";
  if (cfg.price_mode === "fixed") {
    const f = fixedFor(cfg, b.extras.length);
    if (f && Number(f.price) < fullEx) {
      ex = Number(f.price);
      label = ` (${L.en ? "was" : "de"} ${L.m(round(main + fullEx))})`;
    }
  } else {
    const pct = comboPct(cfg, b.all.length);
    if (pct && b.extras.length) {
      ex = discounted(fullEx, pct);
      label = L.en ? ` (-${pct}% on new ones)` : ` (-${pct}% nos novos)`;
    }
  }
  return { total: round(main + ex), full: round(main + fullEx), label, b };
}
var upgradeNote = (base2, offers, L = PT_LOC) => {
  const up = offers.find((o) => isUpgrade(base2, o));
  if (up && L.en) return `\u2B06\uFE0F <i>Upgrade: selecting <b>${up.name}</b> replaces your ${base2.name}. You only pay the difference, not both.</i>`;
  return up ? `\u2B06\uFE0F <i>Upgrade: marcando <b>${up.name}</b>, ele substitui o seu ${base2.name}. Voc\xEA paga s\xF3 a diferen\xE7a, n\xE3o os dois.</i>` : "";
};

// supabase/functions/telegram/pack.ts
function stillActive(rows, days, now = Date.now()) {
  const out2 = /* @__PURE__ */ new Set();
  for (const p of rows) {
    const at = new Date(p.paid_at ?? p.created_at).getTime();
    for (const id of [p.offer_id, ...p.extra_offer_ids ?? []]) {
      if (!id) continue;
      const d = days.get(id);
      if (d == null || at + d * 864e5 > now) out2.add(id);
    }
  }
  return out2;
}
async function ownedOffers(leadId) {
  const { data } = await db.from("payments").select("offer_id,extra_offer_ids,paid_at,created_at").eq("lead_id", leadId).in("status", ["pago", "teste"]).limit(200);
  const rows = data ?? [];
  const ids = [...new Set(rows.flatMap((p) => [p.offer_id, ...p.extra_offer_ids ?? []]).filter(Boolean))];
  if (!ids.length) return /* @__PURE__ */ new Set();
  const { data: offs } = await db.from("offers").select("id,access_days").in("id", ids);
  return stillActive(rows, new Map((offs ?? []).map((o) => [o.id, o.access_days])));
}
async function notOwned(leadId) {
  const ids = await ownedOffers(leadId);
  if (!ids.size) return () => true;
  const { data } = await db.from("offers").select("tag").in("id", [...ids]);
  const tags = new Set((data ?? []).map((o) => o.tag?.trim().toLowerCase()).filter(Boolean));
  return (o) => !ids.has(o.id) && !(o.tag && tags.has(o.tag.trim().toLowerCase()));
}
async function packFor(cfg, all, leadId, L = PT_LOC) {
  const keep = cfg.skip_owned === false ? () => true : await notOwned(leadId);
  const items = comboOffers(cfg, all).filter(keep);
  const price = comboPrice(cfg, items, L);
  return { items, ...price };
}
var packVars = (items, total, full, L = PT_LOC) => ({
  produtos: items.map((o) => `\u2022 <b>${esc(o.name)}</b>`).join("\n"),
  produto: items.map((o) => esc(o.name)).join(", "),
  quantidade: String(items.length),
  valor: L.m(total),
  de: L.m(full)
});

// supabase/functions/telegram/focus.ts
async function getFocus(leadId, flowId) {
  const { data } = await db.from("tg_board_state").select("focus").eq("lead_id", leadId).eq("flow_id", flowId).maybeSingle();
  return data?.focus ?? null;
}
async function setFocus(leadId, flowId, focus) {
  await db.from("tg_board_state").upsert({ lead_id: leadId, flow_id: flowId, focus });
}
var cleanLabel = (t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
function lifetimeOf(offers) {
  const life = offers.filter((o) => o.access_days == null);
  return [...life.length ? life : offers].sort((a, b) => Number(b.price) - Number(a.price))[0];
}
var focusVars = (f) => ({ vip: f?.label ?? "VIP", VIP: (f?.label ?? "VIP").toLocaleUpperCase("pt-BR") });
async function mediaForFocus(media, only, leadId, flowId) {
  if (!only || !Object.values(only).some((v) => v?.length)) return media;
  const node = (await getFocus(leadId, flowId))?.node;
  return media.filter((m) => !only[m.url]?.length || !!node && only[m.url].includes(node));
}

// supabase/functions/telegram/board.ts
function boardOf(flow) {
  const b = flow?.settings?.board;
  return flow?.settings?.engine === "quadro" && b?.nodes?.length ? b : null;
}
var nodeOf = (c, id) => c.board.nodes.find((n) => n.id === id) ?? null;
var targets = (c, id, handle) => c.board.edges.filter((e) => e.source === id && (e.sourceHandle ?? "out") === handle).map((e) => e.target);
async function getState(c) {
  const { data } = await db.from("tg_board_state").select("ctx").eq("lead_id", c.leadId).eq("flow_id", c.flow.id).maybeSingle();
  return data?.ctx ?? {};
}
async function setState(c, s) {
  await db.from("tg_board_state").upsert({ lead_id: c.leadId, flow_id: c.flow.id, ctx: s, updated_at: (/* @__PURE__ */ new Date()).toISOString() });
}
async function follow(c, id, handle) {
  for (const t of targets(c, id, handle)) await run2(c, t);
}
var kind = (m) => m.type === "video" ? "video" : "photo";
async function sendRich(c, d, text, kb) {
  const media = (await mediaForFocus((d.media ?? []).filter((m) => m?.url), d.media_for, c.leadId, c.flow.id)).slice(0, 10);
  const vis = media.filter((m) => m.type !== "audio");
  const base2 = { chat_id: c.chatId, ...d.protect || c.flow.settings?.protect_all ? { protect_content: true } : {} };
  const markup = kb.length ? { reply_markup: { inline_keyboard: kb } } : {};
  const key2 = c.token.split(":")[0];
  const ids = await cachedIds(key2, media.map((m) => m.url)).catch(() => /* @__PURE__ */ new Map());
  const src = (m) => ids.get(m.url) ?? m.url;
  const keep = async (m, msg) => {
    if (!ids.has(m.url)) await remember(key2, m.url, fileIdOf(msg, m.type === "audio" ? "audio" : kind(m)));
  };
  const spoiler = d.media_spoiler ? { has_spoiler: true } : {};
  const audios = async () => {
    for (const a of media.filter((m) => m.type === "audio")) await keep(a, await tg(c.token, "sendAudio", { ...base2, audio: src(a) }));
  };
  const textMsg = async () => {
    if (!text && !kb.length) return;
    await tg(c.token, "sendMessage", { ...base2, text: text || "\u{1F447}", parse_mode: "HTML", ...markup, ...d.no_preview ? { link_preview_options: { is_disabled: true } } : {} });
  };
  const groups = [...new Set(vis.map((m) => m.g ?? ""))];
  if (groups.length > 1) return await sendGroups(c, d, groups.map((g) => vis.filter((m) => (m.g ?? "") === g)), { base: base2, src, keep, spoiler, audios, textMsg });
  const above = d.text_pos === "acima";
  if (above) await textMsg();
  if (vis.length > 1 && (d.group_mode?.[groups[0]] ?? d.media_mode) !== "soltas") {
    const r = await tg(c.token, "sendMediaGroup", { ...base2, media: await Promise.all(vis.map(async (m) => ({ type: kind(m), media: src(m), ...await videoExtra(m), ...spoiler }))) });
    for (const [i, msg] of (r ?? []).entries()) await keep(vis[i], msg);
  } else {
    for (const m of vis) await keep(m, await tg(c.token, m.type === "video" ? "sendVideo" : "sendPhoto", { ...base2, [kind(m)]: src(m), ...await videoExtra(m), ...spoiler }));
  }
  await audios();
  if (!above) await textMsg();
}
async function sendGroups(c, d, groups, k) {
  const above = d.text_pos === "acima";
  if (above) await k.textMsg();
  for (const list of groups) {
    const g = list[0].g ?? "";
    const mode = d.group_mode?.[g] ?? d.media_mode ?? "album";
    if (list.length > 1 && mode !== "soltas") {
      const r = await tg(c.token, "sendMediaGroup", { ...k.base, media: await Promise.all(list.map(async (m) => ({ type: kind(m), media: k.src(m), ...await videoExtra(m), ...k.spoiler }))) });
      for (const [i, msg] of (r ?? []).entries()) await k.keep(list[i], msg);
    } else {
      for (const m of list) await k.keep(m, await tg(c.token, m.type === "video" ? "sendVideo" : "sendPhoto", { ...k.base, [kind(m)]: k.src(m), ...await videoExtra(m), ...k.spoiler }));
    }
  }
  await k.audios();
  if (!above) await k.textMsg();
}
var vars = (c) => ({ ...loc(c.flow).en ? { saudacao: greeting(loc(c.flow)) } : {}, nome: esc(c.from.first_name ?? ""), "bot.nome": esc(c.bot.name), "bot.username": c.bot.username ?? "" });
async function runMessage(c, n) {
  const d = n.data ?? {};
  if ((d.offer_ids ?? []).length) {
    await runPlans(c, n);
    await follow(c, n.id, "next");
    return;
  }
  const btns = (d.buttons ?? []).filter((b) => b.text);
  const text = d.text ? fill(d.text, vars(c)) : "";
  const kb = btns.map((b) => [paint(/^https?:\/\//.test(b.url ?? "") ? { text: b.text.slice(0, 64), url: b.url } : { text: b.text.slice(0, 64), callback_data: `g:${n.id}:${b.id}` }, b.color ?? null)]);
  await sendRich(c, d, text, kb).catch(async (e) => {
    console.error("quadro mensagem", e.message);
    if (text || kb.length) await tg(c.token, "sendMessage", { chat_id: c.chatId, text: text || "\u{1F447}", parse_mode: "HTML", ...kb.length ? { reply_markup: { inline_keyboard: kb } } : {} });
  });
  if (text) await logMessage(c.bot.workspace_id, c.leadId, "out", text, "quadro");
  await follow(c, n.id, "next");
}
async function focusOffer(c, all) {
  const f = await getFocus(c.leadId, c.flow.id);
  const offer = lifetimeOf((f?.offers ?? []).map((id) => all.find((o) => o.id === id)).filter(Boolean));
  return { f, offer };
}
async function runDynamicDownsell(c, n) {
  const d = n.data ?? {};
  const { f, offer } = await focusOffer(c, await offersOf(c.bot, ["plano", "pack"]));
  if (!offer) return;
  const L = loc(c.flow);
  const pct = Math.min(90, Math.max(0, Number(d.discount ?? 0)));
  const price = discounted(offer.price, pct);
  const v = { ...vars(c), ...focusVars(f), produto: esc(offer.name), valor: L.m(price), de: L.m(offer.price) };
  const text = fill(d.text || L.t("Ainda d\xE1 tempo! Liberei um desconto no <b>{vip}</b>:"), v);
  const btn = fill(d.buy_text || "{produto} \xB7 {valor}", v).replace(/<[^>]+>/g, "").slice(0, 64);
  await sendRich(c, d, text, [[paint({ text: btn, callback_data: `g:${n.id}:buy` }, colorOf(c.flow, "plans"))]]);
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, "downsell");
}
async function runPlans(c, n) {
  const d = n.data ?? {};
  if (n.type === "downsell" && d.dynamic) return await runDynamicDownsell(c, n);
  const all = await offersOf(c.bot, ["plano", "pack"]);
  const offers = (d.offer_ids ?? []).map((id) => all.find((o) => o.id === id)).filter(Boolean);
  if (n.type !== "downsell" && offers.length) later(setFocus(c.leadId, c.flow.id, { node: n.id, offers: offers.map((o) => o.id), label: cleanLabel(d.vip_name || c.tap || d.label || offers[0].name) }));
  const L = loc(c.flow);
  const pct = Math.min(90, Math.max(0, Number(d.discount ?? 0)));
  const lines = offers.map((o) => `\u2022 <b>${esc(o.name)}</b> \u2014 ${pct ? `<s>${L.m(o.price)}</s> ` : ""}${L.m(discounted(o.price, pct))}`);
  const head = fill(d.text || L.t(n.type === "downsell" ? "Ainda d\xE1 tempo! Liberei um desconto para voc\xEA:" : "Escolha seu plano:"), vars(c));
  const text = !offers.length ? `${head}

${L.t("(Nenhum plano dispon\xEDvel no momento.)")}` : d.list_plans === true ? `${head}

${lines.join("\n")}` : head;
  const color = colorOf(c.flow, "plans");
  const custom = d.plan_buttons ?? {};
  const kb = offers.map((o) => [paint({ text: (custom[o.id]?.text || `${o.name} \xB7 ${L.m(discounted(o.price, pct))}`).slice(0, 64), callback_data: `g:${n.id}:${o.id}` }, custom[o.id]?.color ?? c.flow.settings.button_colors?.plan?.[o.id] ?? color)]);
  for (const b of (d.buttons ?? []).filter((x) => x.text)) kb.push([paint(b.url ? { text: b.text.slice(0, 64), url: b.url } : { text: b.text.slice(0, 64), callback_data: `g:${n.id}:${b.id}` }, b.color ?? color)]);
  await sendRich(c, d, text, kb);
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, n.type);
}
var comboKb = (c, n, offers, picked) => withEyes(c, n, comboKeyboard(n.data ?? {}, offers, picked, (id) => `g:${n.id}:t:${id}`, `g:${n.id}:ok`, paint, loc(c.flow)));
function withEyes(c, n, rows) {
  if (!n.data?.preview_eye) return rows;
  return [...rows, [{ text: n.data?.preview_btn || loc(c.flow).t("\u{1F441} Toque aqui para ver a pr\xE9via"), callback_data: `g:${n.id}:pvm` }]];
}
var NUMS = ["1\uFE0F\u20E3", "2\uFE0F\u20E3", "3\uFE0F\u20E3", "4\uFE0F\u20E3", "5\uFE0F\u20E3", "6\uFE0F\u20E3", "7\uFE0F\u20E3", "8\uFE0F\u20E3", "9\uFE0F\u20E3", "\u{1F51F}"];
async function eyeMenu(c, n) {
  const s = n.data?.as_bump ? await getState(c) : null;
  const items = (await comboItems(c, n.data ?? {})).filter((o) => o.id !== s?.offer).slice(0, 10);
  const keys = [...items.map((o, i) => ({ text: NUMS[i], callback_data: `g:${n.id}:pv:${o.id}` })), { text: n.data?.preview_back || loc(c.flow).t("\u21A9\uFE0F Voltar"), callback_data: `g:${n.id}:pvx` }];
  const rows = [];
  for (let i = 0; i < keys.length; i += 3) rows.push(keys.slice(i, i + 3));
  const list = items.map((o, i) => `${NUMS[i]} ${o.name}`).join("\n");
  await tg(c.token, "sendMessage", { chat_id: c.chatId, text: `${n.data?.preview_ask || loc(c.flow).t("Qual pr\xE9via voc\xEA quer ver?")}

${list}`, reply_markup: { inline_keyboard: rows } });
  return "";
}
async function onComboPreview(c, n, handle) {
  if (handle === "pvm") return await eyeMenu(c, n);
  if (handle === "pvx") {
    if (c.messageId) await tg(c.token, "deleteMessage", { chat_id: c.chatId, message_id: c.messageId }).catch(() => {
    });
    return "";
  }
  const id = handle.slice(3);
  const tela = c.board.nodes.find((x) => x.type === "plans" && (x.data?.offer_ids ?? []).includes(id));
  if (!tela) return loc(c.flow).t("Pr\xE9via indispon\xEDvel.");
  const d = tela.data ?? {};
  const text = fill(d.text || "", vars(c));
  await sendRich(c, { ...d, protect: d.protect || n.data?.protect }, text, [[{ text: n.data?.preview_back || loc(c.flow).t("\u21A9\uFE0F Voltar ao combo"), callback_data: `g:${n.id}:pvx` }]]);
  return "";
}
async function comboItems(c, d) {
  const offers = comboOffers(d, await offersOf(c.bot, ["plano", "pack", "upsell"]));
  if (!d.as_upsell && !d.as_bump) return offers;
  return offers.filter(await notOwned(c.leadId));
}
async function bumpBase(c) {
  const s = await getState(c);
  const base2 = await offerById2(c, s.offer);
  return base2 ? { base: { ...base2, price: discounted(base2.price, s.pct ?? 0) }, s } : null;
}
function bumpKb(c, n, offers, picked, base2) {
  const d = n.data ?? {};
  const L = loc(c.flow);
  const custom = d.plan_buttons ?? {};
  const label = (o) => isUpgrade(base2, o) ? `\u2B06\uFE0F Upgrade: ${o.name} \xB7 +${L.m(Math.max(0, Number(o.price) - Number(base2.price)))}` : `${o.name} \xB7 ${L.m(Number(o.price))}`;
  const rows = offers.map((o) => [paint({ text: `${picked.includes(o.id) ? "\u2705" : "\u2B1C"} ${custom[o.id]?.text ? custom[o.id].text.replace(/\{valor\}/g, L.m(Number(o.price))) : label(o)}`.slice(0, 64), callback_data: `g:${n.id}:t:${o.id}` }, custom[o.id]?.color ?? null)]);
  const sel = offers.filter((o) => picked.includes(o.id));
  const p = bumpPrice(d, base2, sel, L);
  rows.push(...allButton(d, [base2, ...offers], p.b.all, `g:${n.id}:t:all`, L));
  rows.push([sel.length ? paint({ text: `${d.finish_text || L.t("\u{1F4B0} Finalizar")} \xB7 ${L.m(p.total)}${p.label}`.slice(0, 64), callback_data: `g:${n.id}:ok` }, "success") : paint({ text: `${d.skip_text || L.t("\u27A1\uFE0F N\xE3o, quero s\xF3 o meu plano")} \xB7 ${L.m(base2.price)}`.slice(0, 64), callback_data: `g:${n.id}:ok` }, null)]);
  return withEyes(c, n, rows);
}
async function runCombo(c, n) {
  const d = n.data ?? {};
  const bb = d.as_bump ? await bumpBase(c) : null;
  if (d.as_bump && !bb) return await follow(c, n.id, "ok");
  const offers = (await comboItems(c, d)).filter((o) => o.id !== bb?.base.id);
  if (!offers.length) {
    if (bb) await setState(c, { ...bb.s, combo: [] });
    return await follow(c, n.id, "ok");
  }
  await setState(c, { ...bb?.s ?? await getState(c), combo: [] });
  const L = loc(c.flow);
  const rules = [comboRules(d, L, bb ? [bb.base, ...offers] : offers), bb ? upgradeNote(bb.base, offers, L) : ""].filter(Boolean).join("\n\n");
  const v = { ...vars(c), produto: esc(bb?.base.name ?? ""), valor: L.m(bb?.base.price ?? 0) };
  const text = `${fill(d.text || L.t(bb ? "Antes de pagar: quer levar mais grupos com desconto? \u{1F447}" : "Monte seu combo \u{1F447}"), v)}${rules ? `

${rules}` : ""}`;
  await sendRich(c, d, text, bb ? bumpKb(c, n, offers, [], bb.base) : comboKb(c, n, offers, []));
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, bb ? "bump" : "combo");
}
async function finishBump(c, n, offers, bb) {
  const sel = offers.filter((o) => (bb.s.combo ?? []).includes(o.id));
  const { total, b } = bumpPrice(n.data ?? {}, bb.base, sel, loc(c.flow));
  const up = b.main.id !== bb.base.id ? { offer: b.main.id, pct: 0 } : {};
  await setState(c, { ...bb.s, ...up, extras: b.extras.map((o) => o.id), ...sel.length ? { total } : {}, combo: [] });
  if (targets(c, n.id, "ok").length) await follow(c, n.id, "ok");
  else await runPix(c, { id: n.id, type: "pix", data: {} });
  return "";
}
async function onCombo(c, n, handle) {
  if (handle.startsWith("pv")) return await onComboPreview(c, n, handle);
  const d = n.data ?? {};
  const bb = d.as_bump ? await bumpBase(c) : null;
  if (d.as_bump && !bb) return loc(c.flow).t("Escolha um plano primeiro.");
  const s = bb?.s ?? await getState(c);
  const offers = (await comboItems(c, d)).filter((o) => o.id !== bb?.base.id);
  if (handle.startsWith("t:")) {
    const id = handle.slice(2);
    let picked = toggle(d, s.combo ?? [], id);
    const isUp = (x) => {
      const o = offers.find((y) => y.id === x);
      return !!bb && !!o && isUpgrade(bb.base, o);
    };
    if (picked.includes(id) && isUp(id)) picked = picked.filter((x) => x === id || !isUp(x));
    await setState(c, { ...s, combo: picked });
    const kb = bb ? bumpKb(c, n, offers, picked, bb.base) : comboKb(c, n, offers, picked);
    if (c.messageId) await tg(c.token, "editMessageReplyMarkup", { chat_id: c.chatId, message_id: c.messageId, reply_markup: { inline_keyboard: kb } }).catch(() => {
    });
    return "";
  }
  if (bb) return await finishBump(c, n, offers, bb);
  const sel = offers.filter((o) => (s.combo ?? []).includes(o.id));
  if (!sel.length) return loc(c.flow).t("Marque pelo menos um item.");
  const { total } = comboPrice(d, sel, loc(c.flow));
  await setState(c, { offer: sel[0].id, extras: sel.slice(1).map((o) => o.id), pct: 0, total, stage: d.as_upsell ? "upsell" : "inicial", combo: [] });
  if (targets(c, n.id, "ok").length) await follow(c, n.id, "ok");
  else await runPix(c, { id: n.id, type: "pix", data: {} });
  return "";
}
async function runYesNo(c, n, offer, fallback) {
  const d = n.data ?? {};
  if (!offer) return;
  const L = loc(c.flow);
  const price = discounted(offer.price, Number(d.discount ?? 0));
  const text = fill(d.text || L.t(fallback), { ...vars(c), produto: esc(offer.name), valor: L.m(price) });
  await sendRich(c, d, text, [
    [paint({ text: (d.yes_text || L.t("\u2705 Sim, quero ({valor})").replace("{valor}", L.m(price))).slice(0, 64), callback_data: `g:${n.id}:yes` }, colorOf(c.flow, "accept"))],
    [paint({ text: (d.no_text || L.t("N\xE3o, obrigado")).slice(0, 64), callback_data: `g:${n.id}:no` }, colorOf(c.flow, "decline"))]
  ]);
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, n.type);
}
async function runUpsellPack(c, n) {
  const d = n.data ?? {};
  const L = loc(c.flow);
  const { items, total, full } = await packFor(d, await offersOf(c.bot, ["plano", "pack", "upsell"]), c.leadId, L);
  if (!items.length) return await follow(c, n.id, "no");
  const v = { ...vars(c), ...packVars(items, total, full, L) };
  const text = fill(d.text || L.t("\u{1F381} <b>Oferta s\xF3 para quem acabou de entrar!</b>\n\nLeve tamb\xE9m:\n{produtos}\n\nDe <s>{de}</s> por apenas <b>{valor}</b>"), v);
  await sendRich(c, d, text, [
    [paint({ text: fill(d.yes_text || L.t("\u2705 Quero os {quantidade} por {valor}"), v).slice(0, 64), callback_data: `g:${n.id}:yes` }, colorOf(c.flow, "accept"))],
    [paint({ text: (d.no_text || L.t("N\xE3o, obrigado")).slice(0, 64), callback_data: `g:${n.id}:no` }, colorOf(c.flow, "decline"))]
  ]);
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, "upsell");
}
async function acceptUpsell(c, n) {
  const d = n.data ?? {};
  if (!d.offer_ids?.length) return await setState(c, { offer: d.offer_id, pct: Number(d.discount ?? 0), extras: [], stage: "upsell" }).then(() => true);
  const { items, total } = await packFor(d, await offersOf(c.bot, ["plano", "pack", "upsell"]), c.leadId, loc(c.flow));
  if (!items.length) return false;
  await setState(c, { offer: items[0].id, extras: items.slice(1).map((o) => o.id), pct: 0, total, stage: "upsell" });
  return true;
}
async function offerById2(c, id) {
  if (!id) return void 0;
  return (await offersOf(c.bot, ["plano", "pack", "upsell", "bump"])).find((o) => o.id === id);
}
async function runPix(c, n) {
  const s = await getState(c);
  const offer = await offerById2(c, s.offer);
  if (!offer) {
    await tg(c.token, "sendMessage", { chat_id: c.chatId, text: loc(c.flow).t("Escolha um plano primeiro \u{1F447}") }).catch(() => {
    });
    return;
  }
  const extras = (await Promise.all((s.extras ?? []).map((id) => offerById2(c, id)))).filter(Boolean);
  const minutes = Math.max(1, Math.min(1440, Number(n.data?.unpaid_min ?? 30)));
  await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.from, {
    offer,
    amount: discounted(offer.price, s.pct ?? 0),
    kind: s.stage ?? "inicial",
    extras,
    total: s.total,
    onCreated: async (p) => {
      const base2 = { workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, flow_id: c.flow.id, node_id: n.id, payment_id: p.id, ctx: s };
      await db.from("tg_board_runs").insert([
        { ...base2, handle: "paid", status: "aguardando", due_at: null },
        { ...base2, handle: "unpaid", status: "agendado", due_at: new Date(Date.now() + minutes * 6e4).toISOString() }
      ]);
    }
  });
}
async function runDelay(c, n) {
  const min = Math.max(0, Math.min(43200, Number(n.data?.minutes ?? 0)));
  if (n.data?.restart) await db.from("tg_board_runs").update({ status: "cancelado" }).eq("lead_id", c.leadId).eq("flow_id", c.flow.id).eq("handle", "out").eq("status", "agendado");
  if (!min) return await follow(c, n.id, "out");
  await db.from("tg_board_runs").insert({
    workspace_id: c.bot.workspace_id,
    bot_id: c.bot.id,
    lead_id: c.leadId,
    flow_id: c.flow.id,
    node_id: n.id,
    handle: "out",
    status: "agendado",
    due_at: new Date(Date.now() + min * 6e4).toISOString(),
    cancel_if_paid: n.data?.only_if_not_bought !== false
  });
}
async function mark(c, node, acao, saida) {
  later((async () => {
    await db.from("bot_events").insert({ workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, type: "quadro", meta: { quadro: node, acao, ...saida ? { saida } : {} } });
  })());
}
async function run2(c, id) {
  const depth = (c.depth ?? 0) + 1;
  if (depth > 30) return console.error("quadro: muitas setas seguidas (la\xE7o?)", id);
  const n = nodeOf(c, id);
  if (!n) return;
  const cc = { ...c, depth };
  if (n.type !== "start") await mark(cc, n.id, "visto");
  if (n.type === "message") return await runMessage(cc, n);
  if (n.type === "plans" || n.type === "downsell") return await runPlans(cc, n);
  if (n.type === "combo") return await runCombo(cc, n);
  if (n.type === "bump") return await runYesNo(cc, n, await offerById2(cc, n.data?.offer_id), "Antes de pagar: quer levar tamb\xE9m <b>{produto}</b> por mais {valor}?");
  if (n.type === "upsell" && n.data?.offer_ids?.length) return await runUpsellPack(cc, n);
  if (n.type === "upsell") return await runYesNo(cc, n, await offerById2(cc, n.data?.offer_id), "Quer turbinar seu acesso? <b>{produto}</b> por apenas {valor}:");
  if (n.type === "pix") return await runPix(cc, n);
  if (n.type === "delay") return await runDelay(cc, n);
  if (n.type === "start") return await follow(cc, n.id, "out");
}
async function startBoard(c) {
  const start = c.board.nodes.find((n) => n.type === "start");
  if (start) await follow(c, start.id, "out");
}
async function onBoardClick(c, id, handle) {
  const n = nodeOf(c, id);
  if (!n) return loc(c.flow).t("Essa op\xE7\xE3o n\xE3o est\xE1 mais dispon\xEDvel.");
  await mark(c, n.id, "toque", handle);
  const has = (h) => targets(c, n.id, h).length > 0;
  if (n.type === "combo") return await onCombo(c, n, handle);
  const btn = (n.data?.buttons ?? []).find((b) => b.id === handle);
  if (btn) {
    await follow({ ...c, tap: btn.text }, n.id, handle);
    return "";
  }
  if (n.type === "downsell" && n.data?.dynamic && handle === "buy") return await onDynamicBuy(c, n, has("buy"));
  if ((n.data?.offer_ids ?? []).includes(handle) && ["plans", "downsell", "message"].includes(n.type)) {
    const s = { offer: handle, pct: Number(n.data?.discount ?? 0), extras: [], stage: n.type === "downsell" ? "downsell" : "inicial" };
    await setState(c, s);
    await db.from("bot_events").insert({ workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, type: "clique", offer_id: handle, meta: { etapa: s.stage, quadro: n.id } }).then(() => void 0, () => void 0);
    if (has(handle)) await follow(c, n.id, handle);
    else await runPix(c, { id: n.id, type: "pix", data: {} });
    return "";
  }
  if (n.type === "bump") {
    const s = await getState(c);
    if (handle === "yes" && n.data?.offer_id) {
      const add = s.total != null ? Number((await offerById2(c, n.data.offer_id))?.price ?? 0) : 0;
      await setState(c, { ...s, extras: [.../* @__PURE__ */ new Set([...s.extras ?? [], n.data.offer_id])], ...s.total != null ? { total: Math.round((s.total + add) * 100) / 100 } : {} });
    }
    if (has(handle)) await follow(c, n.id, handle);
    else await runPix(c, { id: n.id, type: "pix", data: {} });
    return "";
  }
  if (n.type === "upsell") {
    if (handle === "yes") {
      if (!await acceptUpsell(c, n)) return loc(c.flow).t("Voc\xEA j\xE1 tem tudo deste pacote \u{1F642}");
      if (has("yes")) await follow(c, n.id, "yes");
      else await runPix(c, { id: n.id, type: "pix", data: {} });
      return "";
    }
    await follow(c, n.id, "no");
    return loc(c.flow).t("Tudo bem!");
  }
  await follow(c, n.id, handle);
  return "";
}
async function onDynamicBuy(c, n, linked) {
  const { offer } = await focusOffer(c, await offersOf(c.bot, ["plano", "pack"]));
  if (!offer) return loc(c.flow).t("Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.");
  await setState(c, { offer: offer.id, pct: Number(n.data?.discount ?? 0), extras: [], stage: "downsell" });
  await db.from("bot_events").insert({ workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, type: "clique", offer_id: offer.id, meta: { etapa: "downsell", quadro: n.id } }).then(() => void 0, () => void 0);
  if (linked) await follow(c, n.id, "buy");
  else await runPix(c, { id: n.id, type: "pix", data: {} });
  return "";
}
async function ctxFor(botId, leadId) {
  const bot = await loadBot(botId);
  const flow = bot ? await loadFlow(bot) : null;
  const board = boardOf(flow);
  if (!bot || !flow || !board) return null;
  const { data: lead } = await db.from("bot_leads").select("chat_id,first_name,last_name,is_blocked").eq("id", leadId).maybeSingle();
  if (!lead || lead.is_blocked) return null;
  return { bot, flow, board, token: await botToken(bot), chatId: lead.chat_id, leadId, from: { first_name: lead.first_name ?? void 0, last_name: lead.last_name ?? void 0 } };
}
async function boardPaid(p) {
  const { data: rows } = await db.from("tg_board_runs").select("*").eq("payment_id", p.id).in("status", ["aguardando", "agendado"]);
  if (!rows?.length || !p.bot_id || !p.lead_id) return;
  await db.from("tg_board_runs").update({ status: "cancelado" }).eq("payment_id", p.id).eq("handle", "unpaid").eq("status", "agendado");
  const paid = rows.find((r) => r.handle === "paid" && r.status === "aguardando");
  if (!paid) return;
  const { data: claimed } = await db.from("tg_board_runs").update({ status: "feito" }).eq("id", paid.id).eq("status", "aguardando").select("id");
  if (!claimed?.length) return;
  const c = await ctxFor(p.bot_id, p.lead_id);
  if (c) await follow(c, paid.node_id, "paid");
}
async function boughtSince2(leadId, since2) {
  const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("lead_id", leadId).in("status", ["pago", "teste"]).gte("paid_at", since2);
  return (count ?? 0) > 0;
}
async function isPaused(leadId) {
  const { data } = await db.from("bot_leads").select("paused").eq("id", leadId).maybeSingle();
  return !!data?.paused;
}
async function runBoardQueue() {
  const { data: due } = await db.from("tg_board_runs").select("id").eq("status", "agendado").lte("due_at", (/* @__PURE__ */ new Date()).toISOString()).order("due_at").limit(100);
  if (!due?.length) return 0;
  const { data: rows } = await db.from("tg_board_runs").update({ status: "rodando" }).in("id", due.map((d) => d.id)).eq("status", "agendado").select("*");
  let n = 0;
  for (const r of rows ?? []) {
    let status2 = "feito";
    try {
      const paidNow = r.payment_id ? ["pago", "teste"].includes((await db.from("payments").select("status").eq("id", r.payment_id).maybeSingle()).data?.status) : false;
      if (r.handle === "unpaid" && paidNow || r.cancel_if_paid && await boughtSince2(r.lead_id, r.created_at)) status2 = "cancelado";
      else if (await isPaused(r.lead_id)) {
        await db.from("tg_board_runs").update({ status: "agendado", due_at: new Date(Date.now() + 6e5).toISOString() }).eq("id", r.id);
        continue;
      } else {
        const c = await ctxFor(r.bot_id, r.lead_id);
        if (!c) status2 = "cancelado";
        else {
          if (r.handle === "unpaid" && r.ctx) await setState(c, r.ctx);
          await follow(c, r.node_id, r.handle);
          n++;
        }
      }
    } catch (e) {
      status2 = "erro";
      console.error("quadro", e.message);
    }
    await db.from("tg_board_runs").update({ status: status2 }).eq("id", r.id);
  }
  return n;
}

// supabase/functions/telegram/testmode.ts
var TEST_COMMANDS = [
  { command: "proxima", description: "\u{1F9EA} Teste: pular para a pr\xF3xima etapa" },
  { command: "recomecar", description: "\u{1F9EA} Teste: recome\xE7ar do zero" }
];
async function setTestMenu(token2, chatId, flow, on) {
  const scope = { type: "chat", chat_id: chatId };
  if (!on) return await tg(token2, "deleteMyCommands", { scope });
  const cmds = [...commandsOf(flow).map((c) => ({ command: c.command, description: c.description.slice(0, 256) })), ...TEST_COMMANDS];
  await tg(token2, "setMyCommands", { scope, commands: cmds });
}
async function skipWait(leadId) {
  const { data: next } = await db.from("tg_board_runs").select("id").eq("lead_id", leadId).eq("status", "agendado").order("due_at").limit(1).maybeSingle();
  if (!next) return false;
  await db.from("tg_board_runs").update({ due_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", next.id);
  await runBoardQueue();
  return true;
}
async function reset(leadId) {
  await db.from("tg_board_runs").update({ status: "cancelado" }).eq("lead_id", leadId).in("status", ["agendado", "aguardando"]);
  await db.from("tg_board_state").delete().eq("lead_id", leadId);
  await db.from("payments").update({ status: "cancelado" }).eq("lead_id", leadId).eq("is_test", true).in("status", ["teste", "gerado"]);
}
async function onTestCommand(bot, token2, msg) {
  const name = String(msg.text ?? "").split(/[\s@]/)[0].slice(1).toLowerCase();
  if (name !== "proxima" && name !== "recomecar") return false;
  const { data: lead } = await db.from("bot_leads").select("id,is_test").eq("bot_id", bot.id).eq("telegram_user_id", msg.from?.id).maybeSingle();
  if (!lead?.is_test) return false;
  const chat_id = msg.chat.id;
  if (name === "recomecar") {
    await reset(lead.id);
    await tg(token2, "sendMessage", { chat_id, text: "\u{1F9EA} Teste zerado: esperas canceladas e compras de teste desfeitas. Toque em /start para come\xE7ar de novo." });
    return true;
  }
  const ok2 = await skipWait(lead.id);
  if (!ok2) await tg(token2, "sendMessage", { chat_id, text: "\u{1F9EA} Nada esperando agora: o funil est\xE1 parado aguardando um toque seu." });
  return true;
}

// supabase/functions/telegram/testcharge.ts
var TEST_CHARGE = "cobranca_teste";
async function testCharge(bot, amount) {
  const value = Math.round(Number(amount) * 100) / 100;
  if (!(value >= 1 && value <= 50)) throw new Error("Escolha um valor entre R$ 1,00 e R$ 50,00.");
  const { data: lead } = await db.from("bot_leads").select("id,chat_id,first_name,last_name").eq("bot_id", bot.id).eq("is_test", true).eq("is_blocked", false).order("last_seen_at", { ascending: false }).limit(1).maybeSingle();
  if (!lead) throw new Error('Nenhuma conta de teste neste rob\xF4. Mande /start com a sua conta e, em Clientes, ligue "Conta de teste" na sua ficha.');
  const list = await selectedForBot(bot, await loadFlow(bot));
  if (!list.length) throw new Error("Nenhum gateway ligado para gerar o PIX.");
  const id = crypto.randomUUID();
  const { gateway, charge, tried } = await chargeWithFallback(list, {
    amount: value,
    description: "Cobran\xE7a de teste",
    magicId: id,
    webhookFor: (g) => `${SUPABASE_URL}/functions/v1/telegram/pay/${g.id}`,
    payerName: [lead.first_name, lead.last_name].filter(Boolean).join(" ") || void 0
  });
  const { data: p, error } = await db.from("payments").insert({
    id,
    workspace_id: bot.workspace_id,
    bot_id: bot.id,
    lead_id: lead.id,
    offer_id: null,
    gateway_id: gateway.id,
    kind: TEST_CHARGE,
    external_id: charge.externalId,
    amount: value,
    pix_code: charge.code,
    qr_sent: !!charge.code,
    raw: tried.length ? { gateway: charge.raw, fallback_de: tried } : charge.raw
  }).select("*").single();
  if (error) throw new Error(error.message);
  await sendPix(bot, await loadFlow(bot), await botToken(bot), lead.chat_id, p, "Cobran\xE7a de teste", lead.first_name ?? "");
  return { valor: value, gateway: gateway.name };
}

// supabase/functions/telegram/charge.ts
var CUSTOM = "personalizada";
async function customCharge(auth2, b) {
  const { data: lead } = await db.from("bot_leads").select("id,workspace_id,bot_id,chat_id,first_name,last_name,is_blocked,banned").eq("id", b.lead_id).maybeSingle();
  if (!lead) throw new Error("Lead n\xE3o encontrado.");
  const { data: lvl } = await asUser(auth2).rpc("member_level", { _ws: lead.workspace_id, _module: "telegram" });
  if (Number(lvl) < 2) throw new Error("Voc\xEA n\xE3o tem permiss\xE3o para cobrar.");
  if (lead.is_blocked || lead.banned) throw new Error("Essa pessoa est\xE1 bloqueada: n\xE3o d\xE1 para mandar a cobran\xE7a.");
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!(amount >= 1 && amount <= 5e3)) throw new Error("Escolha um valor entre R$ 1,00 e R$ 5.000,00.");
  const bot = await loadBot(lead.bot_id);
  if (!bot || bot.mode !== "ativo") throw new Error("Esse rob\xF4 n\xE3o vende pelo Superflow.");
  const ids = [...new Set((Array.isArray(b.offer_ids) ? b.offer_ids : []).map(String))].slice(0, 12);
  const all = await offersOf(bot, ["plano", "pack", "upsell", "bump"]);
  const offers = ids.map((id) => all.find((o) => o.id === id));
  if (!offers.length || !offers.every(Boolean)) throw new Error("Escolha pelo menos um produto \xE0 venda neste rob\xF4.");
  const [offer, ...extras] = offers;
  const said = await createPix(bot, await loadFlow(bot), await botToken(bot), lead.chat_id, lead.id, { first_name: lead.first_name ?? void 0, last_name: lead.last_name ?? void 0 }, {
    offer,
    extras,
    amount,
    total: amount,
    exact: true,
    kind: CUSTOM,
    intro: String(b.text ?? "").trim().slice(0, 2e3) || void 0
  });
  if (/indispon/i.test(said)) throw new Error("Nenhuma gateway ligada para este rob\xF4. Confira em Telegram \u203A Gateways.");
  return { ok: true, message: said };
}

// supabase/functions/telegram/talk.ts
var wait = (ms) => new Promise((r) => setTimeout(r, ms));
var typing = (t) => Math.min(5e3, 1500 + t.length * 30);
var TYPES = { photo: "\u{1F4F7} Imagem", video: "\u{1F3AC} V\xEDdeo", audio: "\u{1F3B5} \xC1udio" };
function readBody(b) {
  const raw = Array.isArray(b.msgs) ? b.msgs : [b.text];
  const msgs = raw.map((t) => String(t ?? "").trim().slice(0, 4e3)).filter(Boolean).slice(0, 5);
  const m = b.media;
  const media = m && /^https:\/\//.test(String(m.url ?? "")) && m.type in TYPES ? { url: String(m.url), type: m.type } : null;
  if (!msgs.length && !media) throw new Error("Escreva a mensagem.");
  return { msgs, media };
}
async function sendToLead(auth2, b) {
  const { data: lead } = await db.from("bot_leads").select("id,workspace_id,bot_id,chat_id").eq("id", b.lead_id).maybeSingle();
  if (!lead) throw new Error("Lead n\xE3o encontrado.");
  const { data: lvl } = await asUser(auth2).rpc("member_level", { _ws: lead.workspace_id, _module: "telegram" });
  if (Number(lvl) < 2) throw new Error("Voc\xEA n\xE3o tem permiss\xE3o para mandar mensagens.");
  const { msgs, media } = readBody(b);
  const bot = await loadBot(lead.bot_id);
  if (!bot) throw new Error("Rob\xF4 n\xE3o encontrado.");
  const token2 = await botToken(bot);
  const log = (text) => logMessage(lead.workspace_id, lead.id, "out", text, "painel", void 0, /* @__PURE__ */ new Date());
  let sent = 0;
  try {
    if (media) {
      await sendMedia(token2, lead.chat_id, [media]);
      await log(TYPES[media.type]);
      sent++;
    }
    for (const text of msgs) {
      if (sent) {
        await tg(token2, "sendChatAction", { chat_id: lead.chat_id, action: "typing" }).catch(() => {
        });
        await wait(typing(text));
      }
      await tg(token2, "sendMessage", { chat_id: lead.chat_id, text });
      await log(text);
      sent++;
    }
  } catch (e) {
    const m = e.message;
    if (/blocked|deactivated/i.test(m)) {
      await db.from("bot_leads").update({ is_blocked: true }).eq("id", lead.id);
      throw new Error("Esse lead bloqueou o rob\xF4.");
    }
    throw new Error(sent ? `S\xF3 ${sent} de ${msgs.length + (media ? 1 : 0)} foram enviadas: ${m}` : m);
  }
  return { ok: true, sent };
}

// supabase/functions/telegram/webhooks.ts
var MAX_TRIES = 4;
var MAX_FAILS = 5;
async function sign(secret, ts, body) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${ts}.${body}`)));
  return [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function deliver(hook, event, payload) {
  const body = JSON.stringify(payload);
  const ts = String(Math.floor(Date.now() / 1e3));
  try {
    const r = await fetch(hook.url, {
      method: "POST",
      signal: AbortSignal.timeout(8e3),
      headers: { "Content-Type": "application/json", "User-Agent": "Superflow-Webhooks/1", "X-Superflow-Event": event, "X-Superflow-Timestamp": ts, "X-Superflow-Signature": `sha256=${await sign(hook.signing_secret, ts, body)}` },
      body
    });
    return { ok: r.ok, code: r.status, text: (await r.text().catch(() => "")).slice(0, 500) };
  } catch (e) {
    return { ok: false, code: 0, text: e.message.slice(0, 500) };
  }
}
async function after(hook, ok2, code) {
  const fails = ok2 ? 0 : (hook.fail_count ?? 0) + 1;
  await db.from("outgoing_webhooks").update({ fail_count: fails, last_status: code, last_at: (/* @__PURE__ */ new Date()).toISOString(), ...fails >= MAX_FAILS ? { active: false } : {} }).eq("id", hook.id);
  hook.fail_count = fails;
}
async function runWebhooks() {
  const { data: due } = await db.from("webhook_deliveries").select("id").eq("status", "pendente").lte("next_at", (/* @__PURE__ */ new Date()).toISOString()).order("next_at").limit(60);
  if (!due?.length) return 0;
  const { data: rows } = await db.from("webhook_deliveries").update({ status: "enviando" }).in("id", due.map((d) => d.id)).eq("status", "pendente").select("*");
  const hooks = /* @__PURE__ */ new Map();
  let sent = 0;
  for (const d of rows ?? []) {
    if (!hooks.has(d.webhook_id)) {
      const { data } = await db.from("outgoing_webhooks").select("*").eq("id", d.webhook_id).maybeSingle();
      hooks.set(d.webhook_id, data);
    }
    const hook = hooks.get(d.webhook_id);
    if (!hook?.active) {
      await db.from("webhook_deliveries").update({ status: "falhou", response_body: "webhook desligado" }).eq("id", d.id);
      continue;
    }
    const r = await deliver(hook, d.event, d.payload);
    const attempts = d.attempts + 1;
    const retry = !r.ok && attempts < MAX_TRIES;
    await db.from("webhook_deliveries").update({
      status: r.ok ? "ok" : retry ? "pendente" : "falhou",
      attempts,
      response_code: r.code,
      response_body: r.text,
      ...retry ? { next_at: new Date(Date.now() + 2 ** (attempts - 1) * 6e4).toISOString() } : {}
    }).eq("id", d.id);
    await after(hook, r.ok, r.code);
    if (r.ok) sent++;
  }
  return sent;
}
async function testWebhook(id) {
  const { data: hook } = await db.from("outgoing_webhooks").select("*").eq("id", id).maybeSingle();
  if (!hook) throw new Error("Webhook n\xE3o encontrado.");
  const payload = { event: "teste", created_at: (/* @__PURE__ */ new Date()).toISOString(), data: { mensagem: "Aviso de teste do Superflow" } };
  const r = await deliver(hook, "teste", payload);
  await db.from("webhook_deliveries").insert({ workspace_id: hook.workspace_id, webhook_id: hook.id, event: "teste", payload, status: r.ok ? "ok" : "falhou", attempts: 1, response_code: r.code, response_body: r.text });
  await after(hook, r.ok, r.code);
  return { ok: r.ok, message: r.ok ? `Recebido (HTTP ${r.code}).` : r.code ? `O endere\xE7o respondeu HTTP ${r.code}.` : `N\xE3o consegui chegar no endere\xE7o: ${r.text}` };
}

// supabase/functions/telegram/cache.ts
var MAX = 50 * 1024 * 1024;
var PHOTO_MAX = 10 * 1024 * 1024;
async function flowMedia(flowId) {
  const { data: f } = await db.from("bot_flows").select("settings").eq("id", flowId).maybeSingle();
  const s = f?.settings ?? {};
  const lists = [s.welcome_media, s.pix_media, s.renew_media, s.default_delivery?.media, s.intl?.media, ...(s.board?.nodes ?? []).map((n) => n?.data?.media)];
  const { data: steps } = await db.from("flow_steps").select("media").eq("flow_id", flowId);
  const { data: offers } = await db.from("offers").select("delivery").eq("flow_id", flowId);
  lists.push(...(steps ?? []).map((x) => x.media), ...(offers ?? []).map((o) => o.delivery?.media));
  const all = lists.flat().filter((m) => m?.url && /^https:\/\//.test(m.url));
  return [...new Map(all.map((m) => [m.url, m])).values()];
}
async function chatFor(bot, groupId) {
  const { data: g } = await db.from("vip_groups").select("chat_id").eq("id", groupId).maybeSingle();
  if (!g) return null;
  const { data: mine } = await db.from("vip_groups").select("chat_id,can_post,bot_is_admin,kind").eq("bot_id", bot.id).eq("chat_id", g.chat_id).maybeSingle();
  const ok2 = mine && (mine.can_post || mine.kind === "grupo" && mine.bot_is_admin);
  return ok2 ? Number(g.chat_id) : null;
}
var nameOf = (url) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split("/").pop() || "midia");
  } catch {
    return "midia";
  }
};
async function hashOf(type2, blob) {
  const h = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return `${type2}:${[...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}
async function store(token2, chatId, m) {
  const r = await fetch(m.url);
  if (!r.ok) throw new Error(`n\xE3o consegui baixar (${r.status})`);
  const blob = await r.blob();
  if (blob.size > MAX) throw new Error("acima de 50 MB");
  if (m.type === "photo" && blob.size > PHOTO_MAX) throw new Error("foto acima de 10 MB");
  const field = m.type === "video" ? "video" : m.type === "audio" ? "audio" : "photo";
  const key2 = token2.split(":")[0], hash = await hashOf(field, blob);
  const { data: same2 } = await db.from("tg_media_cache").select("file_id").eq("bot_key", key2).eq("hash", hash).limit(1).maybeSingle();
  if (same2?.file_id) {
    await remember(key2, m.url, same2.file_id, hash);
    return false;
  }
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", `CDN: ${nameOf(m.url)}`.slice(0, 1024));
  form.append("disable_notification", "true");
  for (const [k, v] of Object.entries(await videoExtra(m))) form.append(k, String(v));
  form.append(field, blob, nameOf(m.url));
  const res = await fetch(`https://api.telegram.org/bot${token2}/send${field[0].toUpperCase()}${field.slice(1)}`, { method: "POST", body: form }).catch(noToken);
  const b = await res.json().catch(() => ({}));
  if (!b?.ok) throw new Error(b?.description ?? `Telegram recusou (${res.status})`);
  await remember(key2, m.url, fileIdOf(b.result, field), hash);
  return true;
}
async function cacheFlow(flowId, budget = 4, force = false) {
  const out2 = { enviadas: 0, ja_estavam: 0, falhas: [], sem_permissao: [], total: 0, faltam: 0, robos: 0 };
  const { data: f } = await db.from("bot_flows").select("settings").eq("id", flowId).maybeSingle();
  const groupId = f?.settings?.notify_group_id;
  if (!groupId) return out2;
  const media = await flowMedia(flowId);
  out2.total = media.length;
  const { data: bots } = await db.from("bots").select("*").eq("default_flow_id", flowId).not("token_secret_id", "is", null);
  for (const bot of bots ?? []) {
    const chat = await chatFor(bot, groupId);
    if (!chat) {
      out2.sem_permissao.push(bot.username ? `@${bot.username}` : bot.name);
      continue;
    }
    const token2 = await botToken(bot);
    const key2 = token2.split(":")[0];
    const have = await cachedIds(key2, media.map((m) => m.url));
    out2.robos++;
    for (const m of media) {
      if (have.has(m.url)) {
        out2.ja_estavam++;
        continue;
      }
      if (out2.enviadas >= budget) {
        out2.faltam++;
        continue;
      }
      if (!force) {
        const { data: ok2 } = await db.rpc("rate_ok", { _key: `cache:${key2}:${m.url}`.slice(0, 200), _max: 1, _secs: 21600 });
        if (ok2 === false) {
          out2.faltam++;
          continue;
        }
      }
      try {
        if (await store(token2, chat, m)) out2.enviadas++;
        else out2.ja_estavam++;
      } catch (e) {
        out2.faltam++;
        out2.falhas.push(`${nameOf(m.url)}: ${e.message}`);
      }
    }
  }
  return out2;
}
async function runMediaCache() {
  const { data: flows } = await db.from("bot_flows").select("id,settings").not("settings->>notify_group_id", "is", null).limit(50);
  let budget = 4, sent = 0;
  for (const f of flows ?? []) {
    if (budget <= 0) break;
    const r = await cacheFlow(f.id, budget).catch(() => null);
    if (r) {
      sent += r.enviadas;
      budget -= r.enviadas;
    }
  }
  return sent;
}

// supabase/functions/telegram/member.ts
var INSIDE = ["member", "administrator", "creator", "restricted"];
var memberOf = (m) => INSIDE.includes(m.status ?? "") && m.is_member !== false ? "dentro" : m.status === "kicked" ? "banido" : "fora";
async function saveMember(subIds, st) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await db.from("subscriptions").update({ member_at: now, ...st ? { member_status: st } : {} }).in("id", subIds);
  if (st === "dentro") await db.from("subscriptions").update({ joined_at: now }).in("id", subIds).is("joined_at", null);
}
async function askMember(token2, chatId, userId) {
  try {
    return memberOf(await tg(token2, "getChatMember", { chat_id: chatId, user_id: userId }));
  } catch (e) {
    if (/user not found|participant_id_invalid|member not found/i.test(e.message)) return "fora";
    throw e;
  }
}
async function onMemberChange(bot, u) {
  const user = u.new_chat_member?.user?.id;
  if (!user || !u.chat?.id) return;
  const [{ data: g }, { data: lead }] = await Promise.all([
    db.from("vip_groups").select("id").eq("bot_id", bot.id).eq("chat_id", u.chat.id).maybeSingle(),
    db.from("bot_leads").select("id").eq("bot_id", bot.id).eq("telegram_user_id", user).maybeSingle()
  ]);
  if (!g || !lead) return;
  const { data } = await db.from("subscriptions").select("id").eq("lead_id", lead.id).eq("vip_group_id", g.id).eq("status", "ativa");
  if (data?.length) await saveMember(data.map((s) => s.id), memberOf(u.new_chat_member));
}
async function runMembers() {
  const { data } = await db.from("subscriptions").select("id,bot_leads!inner(telegram_user_id),vip_groups!inner(chat_id,bot_id)").eq("status", "ativa").or(`member_at.is.null,member_at.lt.${new Date(Date.now() - 864e5).toISOString()}`).order("member_at", { nullsFirst: true }).limit(20);
  const tokens2 = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of data ?? []) {
    const id = s.vip_groups.bot_id;
    if (!tokens2.has(id)) {
      const b = await loadBot(id);
      tokens2.set(id, b ? await botToken(b).catch(() => "") : "");
    }
    const token2 = tokens2.get(id);
    const st = token2 ? await askMember(token2, s.vip_groups.chat_id, s.bot_leads.telegram_user_id).catch((e) => {
      console.error("membro", e.message);
      return null;
    }) : null;
    await saveMember([s.id], st);
    if (st) n++;
  }
  return n;
}

// supabase/functions/telegram/access.ts
async function load(subId) {
  const { data: s } = await db.from("subscriptions").select("id,workspace_id,lead_id,vip_group_id,offer_id,status").eq("id", subId).maybeSingle();
  if (!s) throw new Error("Acesso n\xE3o encontrado.");
  const [{ data: lead }, { data: g }] = await Promise.all([
    db.from("bot_leads").select("id,workspace_id,chat_id,telegram_user_id,first_name,is_blocked,banned").eq("id", s.lead_id).maybeSingle(),
    db.from("vip_groups").select("id,bot_id,chat_id,title").eq("id", s.vip_group_id).maybeSingle()
  ]);
  if (!lead || !g) throw new Error("Lead ou grupo n\xE3o encontrado.");
  const bot = await loadBot(g.bot_id);
  if (!bot) throw new Error("O rob\xF4 desse grupo n\xE3o est\xE1 cadastrado.");
  return { s, lead, g, bot, token: await botToken(bot) };
}
async function accessCheck(subId) {
  const { lead, g, token: token2 } = await load(subId);
  const st = await askMember(token2, g.chat_id, lead.telegram_user_id).catch((e) => {
    throw new Error(`O Telegram n\xE3o respondeu: ${e.message}`);
  });
  await saveMember([subId], st);
  return { inside: st === "dentro", status: st, label: st === "dentro" ? "Est\xE1 no grupo" : st === "banido" ? "Banido do grupo" : "Fora do grupo" };
}
async function accessResend(subId) {
  const { s, lead, g, token: token2 } = await load(subId);
  if (lead.banned) throw new Error("Esse lead est\xE1 bloqueado. Desbloqueie antes de reenviar.");
  if (s.status !== "ativa") throw new Error("Esse acesso n\xE3o est\xE1 ativo (venceu ou foi removido).");
  const link = await tg(token2, "createChatInviteLink", { chat_id: g.chat_id, member_limit: 1, name: `Reenvio ${s.id.slice(0, 8)}` });
  await db.from("subscriptions").update({ invite_link: link.invite_link }).eq("id", s.id);
  const text = `\u{1F511} <b>Aqui est\xE1 o seu acesso de novo</b>

Toque no bot\xE3o para entrar em <b>${esc(g.title ?? "")}</b>.
\u26A0\uFE0F <i>O link \xE9 \xFAnico: depois que voc\xEA entrar, ele expira.</i>`;
  try {
    await tg(token2, "sendMessage", { chat_id: lead.chat_id, text, parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: `Entrar: ${g.title}`.slice(0, 64), url: link.invite_link }]] } });
  } catch (e) {
    if (/blocked|deactivated/i.test(e.message)) {
      await db.from("bot_leads").update({ is_blocked: true }).eq("id", lead.id);
      throw new Error("Esse lead bloqueou o rob\xF4 \u2014 n\xE3o d\xE1 para mandar o convite.");
    }
    throw e;
  }
  await logMessage(lead.workspace_id, lead.id, "out", text, "reenvio");
  return { ok: true };
}
async function accessRemove(subId) {
  const { s, lead, g, bot, token: token2 } = await load(subId);
  await tg(token2, "banChatMember", { chat_id: g.chat_id, user_id: lead.telegram_user_id });
  await tg(token2, "unbanChatMember", { chat_id: g.chat_id, user_id: lead.telegram_user_id, only_if_banned: true });
  await db.from("subscriptions").update({ status: "removido", removed_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", s.id);
  await db.from("bot_events").insert({ workspace_id: lead.workspace_id, bot_id: bot.id, lead_id: lead.id, type: "vip_removido", offer_id: s.offer_id, meta: { painel: true } });
  return { ok: true };
}
async function sendAccess(token2, lead, c) {
  const gid = c.message?.access?.group_id;
  const { data: s } = await db.from("subscriptions").select("id,invite_link,ends_at,vip_groups!inner(chat_id,title)").eq("lead_id", lead.id).eq("vip_group_id", gid).eq("status", "ativa").order("ends_at", { ascending: false, nullsFirst: true }).limit(1).maybeSingle();
  const g = s?.vip_groups;
  if (!s || !g || s.ends_at && new Date(s.ends_at).getTime() <= Date.now()) throw new Error("sem acesso ativo a este grupo");
  const link = await tg(token2, "createChatInviteLink", { chat_id: g.chat_id, member_limit: 1, name: `Acesso ${s.id.slice(0, 8)}` });
  if (s.invite_link) await tg(token2, "revokeChatInviteLink", { chat_id: g.chat_id, invite_link: s.invite_link }).catch(() => {
  });
  await db.from("subscriptions").update({ invite_link: link.invite_link }).eq("id", s.id);
  const text = fill(c.message?.text || "\u{1F511} {nome}, aqui est\xE1 o seu acesso \u{1F447}", { nome: esc(lead.first_name ?? "") });
  const label = (c.message?.access?.button || `Entrar: ${g.title}`).slice(0, 64);
  const extra = { parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: label, url: link.invite_link }]] } };
  const media = (c.message?.media ?? []).filter((m) => m?.url);
  if (media.length === 1 && media[0].type !== "audio" && text.length <= 1024) {
    await sendMedia(token2, lead.chat_id, media, { ...extra, caption: text });
    return text;
  }
  if (media.length) await sendMedia(token2, lead.chat_id, media);
  await tg(token2, "sendMessage", { chat_id: lead.chat_id, text, ...extra });
  return text;
}

// supabase/functions/telegram/admin.ts
var UPDATES = ["message", "callback_query", "my_chat_member", "chat_member"];
async function canManage(auth2, ws) {
  const { data, error } = await asUser(auth2).rpc("is_manager", { _ws: ws });
  if (error || data !== true) throw new Error("S\xF3 quem administra o espa\xE7o pode fazer isso.");
}
var HOOK_BASE = (Deno.env.get("TG_WEBHOOK_BASE") ?? "").replace(/\/+$/, "") || `${SUPABASE_URL}/functions/v1`;
var HOOK_REGION = Deno.env.get("TG_WEBHOOK_BASE") ? "" : `?forceFunctionRegion=${Deno.env.get("TG_FUNCTION_REGION") ?? "sa-east-1"}`;
var ourUrl = (bot) => `${HOOK_BASE}/telegram/tg/${bot.id}${HOOK_REGION}`;
var isOurs = (bot, url) => !!url && url.split("?")[0] === ourUrl(bot).split("?")[0];
async function setWebhook(bot, token2) {
  await tg(token2, "setWebhook", {
    url: ourUrl(bot),
    secret_token: await webhookSecret(bot.id),
    allowed_updates: UPDATES,
    drop_pending_updates: true
  });
  await db.from("bots").update({ webhook_set_at: (/* @__PURE__ */ new Date()).toISOString(), status: "ativo", last_error: null }).eq("id", bot.id);
}
var TOKEN_RE = /^\d+:[\w-]{20,}$/;
async function notTaken(me, ws, selfId) {
  let q = db.from("bots").select("id,name,workspace_id").eq("telegram_bot_id", me.id);
  if (selfId) q = q.neq("id", selfId);
  const { data: other } = await q.limit(1).maybeSingle();
  if (!other) return;
  if (other.workspace_id === ws) throw new Error(`Esse token \xE9 do @${me.username}, que j\xE1 est\xE1 cadastrado aqui como "${other.name}". Para vender com ele, abra esse rob\xF4 em Meus rob\xF4s \u203A Editar \u203A "Vender pelo Superflow". Para um rob\xF4 novo, crie outro bot no @BotFather.`);
  throw new Error(`O @${me.username} j\xE1 est\xE1 ligado a outro espa\xE7o do Superflow. Use um bot novo do @BotFather.`);
}
async function createBot(auth2, b) {
  const token2 = String(b.token ?? "").trim();
  if (!TOKEN_RE.test(token2)) throw new Error("Esse n\xE3o parece um token do BotFather (formato 123456:ABC...).");
  const me = await tg(token2, "getMe").catch(() => {
    throw new Error("O Telegram recusou esse token. Copie de novo do @BotFather.");
  });
  await notTaken(me, b.workspace_id, null);
  const { data: row, error } = await asUser(auth2).from("bots").insert({
    workspace_id: b.workspace_id,
    business_id: b.business_id ?? null,
    name: String(b.name ?? "").trim() || me.first_name || me.username,
    default_flow_id: b.default_flow_id || null,
    gateway_id: b.gateway_id || null,
    mode: "registro"
  }).select("*").single();
  if (error) throw new Error(error.message);
  try {
    await saveBotToken(auth2, { bot_id: row.id, token: token2 });
  } catch (e) {
    await db.from("bots").delete().eq("id", row.id);
    throw e;
  }
  const fresh = b.mode === "ativo" ? await loadBot(row.id) : null;
  if (fresh) await setMode(fresh, "ativo");
  return { id: row.id, username: me.username, mode: b.mode === "ativo" ? "ativo" : "registro" };
}
async function saveBotToken(auth2, b) {
  const bot = await loadBot(b.bot_id);
  if (!bot) throw new Error("Rob\xF4 n\xE3o encontrado.");
  const token2 = String(b.token ?? "").trim();
  if (!TOKEN_RE.test(token2)) throw new Error("Esse n\xE3o parece um token do BotFather (formato 123456:ABC...).");
  const me = await tg(token2, "getMe").catch(() => {
    throw new Error("O Telegram recusou esse token. Copie de novo do @BotFather.");
  });
  await notTaken(me, bot.workspace_id, bot.id);
  const { error } = await asUser(auth2).rpc("tg_store_secret", { _kind: "bot_token", _id: bot.id, _value: token2 });
  if (error) throw new Error(error.message);
  const { error: upErr } = await db.from("bots").update({ username: me.username, telegram_bot_id: me.id, name: bot.name || me.first_name }).eq("id", bot.id);
  if (upErr) throw new Error(upErr.message);
  if (bot.mode === "ativo") await setWebhook({ ...bot }, token2);
  return { username: me.username, mode: bot.mode ?? "registro" };
}
var hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
};
async function setMode(bot, mode) {
  if (mode !== "ativo" && mode !== "registro") throw new Error("Modo inv\xE1lido.");
  await db.from("bots").update({ mode }).eq("id", bot.id);
  const token2 = bot.token_secret_id ? await botToken(bot) : null;
  if (!token2) return { mode };
  if (mode === "ativo") {
    await setWebhook(bot, token2);
    return { mode };
  }
  const info = await tg(token2, "getWebhookInfo");
  if (isOurs(bot, info.url)) await tg(token2, "deleteWebhook", { drop_pending_updates: false });
  await db.from("bots").update({ webhook_set_at: null, status: "inativo" }).eq("id", bot.id);
  return { mode, released: isOurs(bot, info.url) };
}
async function deleteBot(bot) {
  if (bot.token_secret_id) await setMode(bot, "registro").catch((e) => console.error("remover rob\xF4", e.message));
  await db.from("bot_flows").update({ bot_id: null }).eq("bot_id", bot.id);
  const { error } = await db.from("bots").delete().eq("id", bot.id);
  if (error) throw new Error(error.message);
  return { ok: true };
}
async function botStatus(bot) {
  const token2 = await botToken(bot);
  const info = await tg(token2, "getWebhookInfo");
  const connected = isOurs(bot, info.url);
  return {
    connected,
    pending: info.pending_update_count ?? 0,
    mode: bot.mode ?? "registro",
    // Onde o robô está ligado hoje (só o endereço do site, sem o resto do link).
    elsewhere: !connected && info.url ? hostOf(info.url) : null,
    last_error: info.last_error_message ?? null,
    last_error_at: info.last_error_date ? new Date(info.last_error_date * 1e3).toISOString() : null
  };
}
async function refreshGroups(bot) {
  const token2 = await botToken(bot);
  const { data: groups } = await db.from("vip_groups").select("id,chat_id").eq("bot_id", bot.id);
  let ok2 = 0;
  for (const g of groups ?? []) {
    try {
      const m = await tg(token2, "getChatMember", { chat_id: g.chat_id, user_id: bot.telegram_bot_id });
      const admin = m.status === "administrator";
      const { data: chat } = await db.from("vip_groups").select("kind").eq("id", g.id).maybeSingle();
      await db.from("vip_groups").update({
        bot_is_admin: admin,
        can_invite: admin && !!m.can_invite_users,
        can_ban: admin && !!m.can_restrict_members,
        can_post: admin && (chat?.kind !== "canal" || !!m.can_post_messages),
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      }).eq("id", g.id);
      if (admin) ok2++;
    } catch {
      await db.from("vip_groups").update({ bot_is_admin: false, can_invite: false, can_ban: false, can_post: false }).eq("id", g.id);
    }
  }
  return { total: groups?.length ?? 0, admin: ok2 };
}
async function saveGatewayKeys(auth2, b) {
  const gw = await loadGateway(b.gateway_id);
  if (!gw) throw new Error("Gateway n\xE3o encontrado.");
  const user = asUser(auth2);
  const key2 = gw.provider === "syncpay" ? b.client_id || b.client_secret ? JSON.stringify({ client_id: String(b.client_id ?? "").trim(), client_secret: String(b.client_secret ?? "").trim() }) : null : b.api_key;
  if (gw.provider === "syncpay" && key2 && (!b.client_id?.trim() || !b.client_secret?.trim())) throw new Error("Cole o Client ID e o Client Secret juntos.");
  for (const [kind2, value] of [["gateway_key", key2], ["gateway_webhook", b.hmac]]) {
    if (!value || !String(value).trim()) continue;
    const { error } = await user.rpc("tg_store_secret", { _kind: kind2, _id: gw.id, _value: String(value).trim() });
    if (error) throw new Error(error.message);
  }
  return { webhook_url: `${SUPABASE_URL}/functions/v1/telegram/pay/${gw.id}` };
}
async function testGateway(b) {
  const gw = await loadGateway(b.gateway_id);
  if (!gw) throw new Error("Gateway n\xE3o encontrado.");
  return await test(gw);
}
async function saveTrackingKeys(auth2, b) {
  const user = asUser(auth2);
  let saved = 0;
  for (const [kind2, value] of [["meta_token", b.meta_token], ["tiktok_token", b.tiktok_token], ["utmify_token", b.utmify_token]]) {
    if (!value || !String(value).trim()) continue;
    const { error } = await user.rpc("tg_store_secret", { _kind: kind2, _id: b.profile_id, _value: String(value).trim() });
    if (error) throw new Error(error.message);
    saved++;
  }
  return { saved };
}
async function ownerOf(b) {
  if (b.bot_id) return (await loadBot(b.bot_id))?.workspace_id ?? null;
  if (b.gateway_id) return (await loadGateway(b.gateway_id))?.workspace_id ?? null;
  const [table, id] = b.profile_id ? ["tracking_profiles", b.profile_id] : b.webhook_id ? ["outgoing_webhooks", b.webhook_id] : b.flow_id ? ["bot_flows", b.flow_id] : b.lead_id ? ["bot_leads", b.lead_id] : b.subscription_id ? ["subscriptions", b.subscription_id] : [null, null];
  if (!table) return null;
  const { data } = await db.from(table).select("workspace_id").eq("id", id).maybeSingle();
  return data?.workspace_id ?? null;
}
async function cxNewSecret(ws) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
  await db.from("conexoes_config").upsert({ workspace_id: ws }, { onConflict: "workspace_id", ignoreDuplicates: true });
  const { error } = await db.rpc("conexoes_secret_set", { _ws: ws, _value: secret });
  if (error) throw new Error(error.message);
  return { secret };
}
async function cxMedia(ws, fileId) {
  if (!/^[\w-]{10,200}$/.test(fileId)) throw new Error("Arquivo inv\xE1lido.");
  const { data: cfg } = await db.from("conexoes_config").select("tg_bot_id").eq("workspace_id", ws).maybeSingle();
  const bot = cfg?.tg_bot_id ? await loadBot(cfg.tg_bot_id) : null;
  if (!bot?.token_secret_id) throw new Error("Cadastre o bot de conex\xF5es em Rob\xF4s (Rob\xF4 pr\xF3prio) para ver as imagens.");
  const token2 = await botToken(bot);
  const f = await tg(token2, "getFile", { file_id: fileId });
  if ((f.file_size ?? 0) > 5 * 1024 * 1024) return { too_big: true };
  const r = await fetch(`https://api.telegram.org/file/bot${token2}/${f.file_path}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
  const ext = f.file_path.split(".").pop()?.toLowerCase() ?? "jpg";
  const mime = ext === "mp4" ? "video/mp4" : ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : "image/jpeg";
  return { data: `data:${mime};base64,${btoa(s)}` };
}
async function handleAdmin(req) {
  const auth2 = req.headers.get("authorization") ?? "";
  const json2 = (b2, status2 = 200) => new Response(JSON.stringify(b2), { status: status2, headers: { "Content-Type": "application/json", ...corsFor(req) } });
  const { data: who } = await asUser(auth2).auth.getUser();
  if (!who?.user) return json2({ error: "Fa\xE7a login de novo." }, 401);
  const { data: okRate } = await db.rpc("rate_ok", { _key: `admin:${who.user.id}`, _max: 60, _secs: 60 });
  if (okRate === false) return json2({ error: "Muitas a\xE7\xF5es seguidas. Espere um minuto e tente de novo." }, 429);
  const b = await req.json().catch(() => ({}));
  try {
    if (b.action === "send_message") return json2(await sendToLead(auth2, b));
    if (b.action === "custom_charge") return json2(await customCharge(auth2, b));
    const ws = ["create_bot", "cx_new_secret", "cx_media"].includes(b.action) ? String(b.workspace_id ?? "") : await ownerOf(b);
    if (!ws) throw new Error("Cadastro n\xE3o encontrado.");
    await canManage(auth2, ws);
    if (b.action === "create_bot") return json2(await createBot(auth2, b));
    if (b.action === "cx_new_secret") return json2(await cxNewSecret(ws));
    if (b.action === "cx_media") return json2(await cxMedia(ws, String(b.file_id ?? "")));
    if (b.action === "save_tracking_keys") return json2(await saveTrackingKeys(auth2, b));
    if (b.action === "test_webhook") return json2(await testWebhook(b.webhook_id));
    if (b.action === "cache_media") return json2(await cacheFlow(String(b.flow_id), 12, true));
    if (b.action === "cache_status") return json2(await cacheFlow(String(b.flow_id), 0, true));
    if (b.action === "set_commands") return json2(await setFlowCommands(String(b.flow_id)));
    if (b.action === "set_test_lead") return json2(await setTestLead(b));
    if (b.action === "access_check") return json2(await accessCheck(String(b.subscription_id)));
    if (b.action === "access_resend") return json2(await accessResend(String(b.subscription_id)));
    if (b.action === "access_remove") return json2(await accessRemove(String(b.subscription_id)));
    if (b.action === "run_block") return json2(await runBlockForTesters(String(b.flow_id), String(b.node_id), b.board));
    const target = b.bot_id ? await loadBot(b.bot_id) : await loadGateway(b.gateway_id);
    if (b.action === "save_bot_token") return json2(await saveBotToken(auth2, b));
    if (b.action === "set_mode") return json2(await setMode(target, String(b.mode)));
    if (b.action === "reset_webhook") {
      if (target.mode !== "ativo") throw new Error('Esse rob\xF4 est\xE1 como "S\xF3 registro". Mude para "Vender pelo Superflow" antes de reconectar.');
      await setWebhook(target, await botToken(target));
      return json2({ ok: true });
    }
    if (b.action === "test_charge") return json2(await testCharge(target, b.amount));
    if (b.action === "bot_status") return json2(await botStatus(target));
    if (b.action === "delete_bot") return json2(await deleteBot(target));
    if (b.action === "refresh_groups") return json2(await refreshGroups(target));
    if (b.action === "save_gateway_keys") return json2(await saveGatewayKeys(auth2, b));
    if (b.action === "test_gateway") return json2(await testGateway(b));
    throw new Error("A\xE7\xE3o desconhecida.");
  } catch (e) {
    return json2({ error: publicMessage(e) }, 400);
  }
}
var EXTRA = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
function allowedOrigin(origin) {
  if (!origin) return null;
  if (EXTRA.includes(origin)) return origin;
  if (/^https:\/\/superflowbyclaude(-[a-z0-9-]+)?\.vercel\.app$/.test(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return null;
}
function corsFor(req) {
  const o = allowedOrigin(req.headers.get("origin"));
  return {
    ...o ? { "Access-Control-Allow-Origin": o } : {},
    Vary: "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
}
var INTERNAL = /violates|relation |column |syntax error|duplicate key|permission denied for|function .* does not exist|null value in|invalid input syntax|JWT|PGRST/i;
function publicMessage(e) {
  const m = e?.message ?? "Erro";
  if (INTERNAL.test(m)) {
    console.error("interno", m);
    return "N\xE3o consegui concluir agora. Tente de novo em instantes.";
  }
  return m;
}
async function setFlowCommands(flowId) {
  const { data: bots } = await db.from("bots").select("*").eq("default_flow_id", flowId).not("token_secret_id", "is", null);
  const { data: flow } = await db.from("bot_flows").select("id,name,settings").eq("id", flowId).maybeSingle();
  let ok2 = 0;
  const falhas = [];
  for (const bot of bots ?? []) {
    try {
      await applyCommands(await botToken(bot), flow);
      ok2++;
    } catch (e) {
      falhas.push(`${bot.name}: ${e.message}`);
    }
  }
  return { robos: ok2, falhas };
}
async function setTestLead(b) {
  const on = b.on === true;
  const { data: lead } = await db.from("bot_leads").update({ is_test: on, ...typeof b.real === "boolean" ? { test_real_pix: on && b.real } : on ? {} : { test_real_pix: false } }).eq("id", b.lead_id).select("id,bot_id,chat_id").maybeSingle();
  if (!lead) throw new Error("Lead n\xE3o encontrado.");
  const bot = await loadBot(lead.bot_id);
  if (bot?.mode === "ativo" && bot.token_secret_id) await setTestMenu(await botToken(bot), lead.chat_id, await loadFlow(bot), on).catch((e) => console.error("menu teste", e.message));
  return { ok: true };
}
async function runBlockForTesters(flowId, nodeId, draft) {
  const screen = Array.isArray(draft?.nodes) && Array.isArray(draft?.edges) ? draft : null;
  const { data: bots } = await db.from("bots").select("id").eq("default_flow_id", flowId).eq("mode", "ativo");
  const ids = (bots ?? []).map((x) => x.id);
  const { data: leads } = ids.length ? await db.from("bot_leads").select("id,bot_id").in("bot_id", ids).eq("is_test", true).eq("is_blocked", false) : { data: [] };
  if (!leads?.length) throw new Error('Nenhuma conta de teste nos rob\xF4s deste fluxo. Mande /start no rob\xF4 com a sua conta e, em Clientes, abra a sua ficha e ligue "Conta de teste".');
  let n = 0;
  for (const l of leads) {
    const c = await ctxFor(l.bot_id, l.id);
    if (c && screen) c.board = screen;
    if (!c || c.flow.id !== flowId || !c.board.nodes.some((x) => x.id === nodeId)) continue;
    await run2(c, nodeId);
    n++;
  }
  if (!n) throw new Error('O rob\xF4 ainda n\xE3o tem esse bloco: salve o quadro (Ctrl+S) e confira se "O rob\xF4 segue este quadro" est\xE1 ligado.');
  return { enviados: n };
}

// supabase/functions/telegram/notify.ts
var CATEGORIA = { inicial: "Plano Normal", downsell: "Plano Downsell", upsell: "Upsell", pack: "Pack avulso", renovacao: "Renova\xE7\xE3o", remarketing: "Remarketing", personalizada: "Cobran\xE7a personalizada", cobranca_teste: "\u{1F9EA} Cobran\xE7a de teste" };
var DURACAO = (d) => d == null ? "Vital\xEDcio" : d === 30 ? "Mensal" : d === 365 ? "Anual" : d === 7 ? "Semanal" : `${d} dias`;
function since(from, to) {
  if (!from) return "\u2014";
  let s = Math.max(0, Math.floor((new Date(to ?? Date.now()).getTime() - new Date(from).getTime()) / 1e3));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  return `${d ? `${d}d ` : ""}${d || h ? `${h}h ` : ""}${m}m ${s}s`;
}
function todayStart() {
  const now = /* @__PURE__ */ new Date();
  const day = now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return (/* @__PURE__ */ new Date(`${day}T00:00:00-03:00`)).toISOString();
}
async function campaignToday(ws, linkId) {
  let q = db.from("payments").select("amount, bot_leads!inner(link_id)").eq("workspace_id", ws).eq("status", "pago").gte("paid_at", todayStart());
  q = linkId ? q.eq("bot_leads.link_id", linkId) : q.is("bot_leads.link_id", null);
  const { data } = await q.limit(5e3);
  const rows = data ?? [];
  return { n: rows.length, total: rows.reduce((t, r) => t + Number(r.amount), 0) };
}
async function campaignName(linkId) {
  if (!linkId) return "Org\xE2nico/Direto";
  const { data } = await db.from("tracking_links").select("name,slug,utm").eq("id", linkId).maybeSingle();
  return data?.name || data?.utm?.utm_campaign || data?.slug || "Link rastreado";
}
async function load2(pid) {
  const { data: p } = await db.from("payments").select("*, offers(name,price,access_days), gateways(provider,name)").eq("id", pid).maybeSingle();
  const { data: lead } = p?.lead_id ? await db.from("bot_leads").select("*").eq("id", p.lead_id).maybeSingle() : { data: null };
  const extraIds = p?.extra_offer_ids ?? [];
  const { data: extras } = extraIds.length ? await db.from("offers").select("name,price").in("id", extraIds) : { data: [] };
  return { p, lead, extras: extras ?? [] };
}
var vipNames = (p, extras) => [p.offers?.name, ...extras.map((x) => x.name)].filter(Boolean).join(" + ") || (p.kind === "cobranca_teste" ? "Cobran\xE7a de teste" : "\u2014");
function priceLines(p, extras) {
  const base2 = Number(p.offers?.price ?? p.amount) + extras.reduce((t, x) => t + Number(x.price), 0);
  const lines = [];
  if (extras.length) lines.push(`\u2795 <b>Order bump:</b> ${esc(extras.map((x) => x.name).join(", "))}`);
  const pct = base2 > 0 ? Math.round((1 - Number(p.amount) / base2) * 100) : 0;
  if (pct >= 1) lines.push(`\u{1F4B8} <b>Desconto:</b> ${pct}% (de ${brl(base2)} por ${brl(Number(p.amount))})`);
  return lines;
}
async function saleText(bot, pid) {
  const { p, lead, extras } = await load2(pid);
  if (!p) return null;
  const linkId = lead?.link_id ?? null;
  const today = await campaignToday(p.workspace_id, linkId);
  const nome = [lead?.first_name, lead?.last_name].filter(Boolean).join(" ") || "\u2014";
  return [
    "\u{1F4CB} <b>REGISTRO</b>",
    "\u2705 <b>Pagamento Aprovado!</b>",
    `\u{1F48E} <b>VIP:</b> ${esc(vipNames(p, extras))}`,
    "",
    `\u{1F916} <b>Bot:</b> @${esc(bot.username ?? bot.name)}`,
    `\u{1F194} <b>ID Bot:</b> <code>${bot.telegram_bot_id ?? bot.id}</code>`,
    `\u{1F194} <b>ID Cliente:</b> <code>${lead?.telegram_user_id ?? "\u2014"}</code>`,
    `\u{1F464} <b>Nome de Perfil:</b> ${esc(nome)}`,
    `\u{1F517} <b>Username:</b> ${lead?.username ? `@${esc(lead.username)}` : "Sem username"}`,
    `\u{1F30D} <b>Idioma:</b> ${esc(lead?.language_code ?? "\u2014")}`,
    `\u2B50 <b>Telegram Premium:</b> ${lead?.is_premium ? "Sim" : "N\xE3o"}`,
    "",
    `\u{1F4E6} <b>Categoria:</b> ${CATEGORIA[p.kind ?? "inicial"] ?? esc(p.kind ?? "")}`,
    `\u{1F4E6} <b>Plano:</b> ${esc(p.offers?.name ?? (p.kind === "cobranca_teste" ? "Cobran\xE7a de teste" : "\u2014"))}`,
    ...priceLines(p, extras),
    `\u{1F4B5} <b>Valor:</b> ${brl(Number(p.amount))}`,
    `\u23F1 <b>Dura\xE7\xE3o:</b> ${p.offers ? DURACAO(p.offers.access_days) : "\u2014"}`,
    `\u23F3 <b>Tempo Convers\xE3o:</b> ${since(lead?.first_seen_at, p.paid_at)}`,
    "",
    `\u{1F511} <b>ID Transa\xE7\xE3o Interna:</b> <code>${p.id}</code>`,
    `\u{1F3E6} <b>ID Transa\xE7\xE3o Gateway:</b> <code>${esc(String(p.external_id ?? "\u2014"))}</code>`,
    "\u{1F4B1} <b>Tipo Moeda:</b> BRL",
    "\u{1F4B3} <b>M\xE9todo Pagamento:</b> pix",
    `\u{1F3DB} <b>Plataforma Pagamento:</b> ${esc(p.gateways?.provider ?? p.gateways?.name ?? "\u2014")}`,
    "",
    `\u{1F4E3} <b>Campanha:</b> ${esc(await campaignName(linkId))}`,
    `\u{1F4CA} <b>Vendas desta campanha hoje:</b> ${today.n}`,
    `\u{1F4B0} <b>Faturamento desta campanha hoje:</b> ${brl(today.total)}`
  ].join("\n");
}
async function notifyChat(bot) {
  const gid = (await loadFlow(bot))?.settings.notify_group_id;
  if (!gid) return null;
  const { data: g } = await db.from("vip_groups").select("chat_id").eq("id", gid).maybeSingle();
  return g?.chat_id ?? null;
}
async function notifySale(bot, p) {
  const chat = await notifyChat(bot);
  if (!chat) return;
  const text = await saleText(bot, p.id);
  if (text) await tg(await botToken(bot), "sendMessage", { chat_id: chat, parse_mode: "HTML", text, link_preview_options: { is_disabled: true } });
}

// supabase/functions/telegram/conexoes.ts
var CX_KIND = "conexoes";
function parseCx(param) {
  const m = /^cx_(1m|3m|6m)_(\d{5,15})$/.exec(param ?? "");
  return m ? { plan: m[1], tid: Number(m[2]) } : null;
}
async function configFor(bot) {
  const { data } = await db.from("conexoes_config").select("workspace_id,bot_id,plans,gateway_ids").eq("workspace_id", bot.workspace_id).maybeSingle();
  return data && data.bot_id === bot.id ? data : null;
}
async function offerOf(cfg, plan) {
  const id = cfg.plans?.[plan];
  if (!id) return null;
  const { data } = await db.from("offers").select("*").eq("id", id).eq("active", true).maybeSingle();
  return data;
}
async function cxStart(bot, token2, chatId, param) {
  const cx = parseCx(param);
  if (!cx) return false;
  const cfg = await configFor(bot);
  if (!cfg) return false;
  const offer = await offerOf(cfg, cx.plan);
  if (!offer) {
    await tg(token2, "sendMessage", { chat_id: chatId, text: "Este plano n\xE3o est\xE1 dispon\xEDvel no momento. Volte ao bot de conex\xF5es e escolha outro." });
    return true;
  }
  const text = [
    `\u{1F48E} <b>${esc(offer.name)}</b>`,
    `Valor: <b>${brl(Number(offer.price))}</b> \xB7 ${offer.access_days ?? 30} dias de Premium`,
    `Conta que recebe o Premium: <code>${cx.tid}</code>`,
    "Toque abaixo para gerar o PIX. Assim que o pagamento for confirmado, o Premium \xE9 liberado no bot de conex\xF5es."
  ].join("\n\n");
  await tg(token2, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "\u{1F4B3} Gerar PIX", callback_data: `cx:${cx.plan}:${cx.tid}` }]] } });
  return true;
}
async function cxPay(c, plan, tid) {
  const cx = parseCx(`cx_${plan}_${tid}`);
  const cfg = await configFor(c.bot);
  if (!cx || !cfg) return "Link inv\xE1lido. Volte ao bot de conex\xF5es e tente de novo.";
  const offer = await offerOf(cfg, cx.plan);
  if (!offer) return "Plano indispon\xEDvel.";
  if (!(await candidatesOnly(c.bot.workspace_id, cfg.gateway_ids ?? [])).length) {
    await tg(c.token, "sendMessage", { chat_id: c.chatId, text: "Pagamento indispon\xEDvel no momento, tente mais tarde." });
    return "";
  }
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: Number(offer.price), kind: CX_KIND, only: cfg.gateway_ids, cxTarget: cx.tid });
}
async function cxDeliver(p, token2, chatId) {
  if (!p.cx_target || !p.offer_id) return false;
  const { data: o } = await db.from("offers").select("access_days").eq("id", p.offer_id).maybeSingle();
  const days = Number(o?.access_days ?? 30);
  const plan = days >= 180 ? "6m" : days >= 90 ? "3m" : "1m";
  const { data: gw } = await db.from("gateways").select("provider").eq("id", p.gateway_id).maybeSingle();
  const { data: row } = await db.from("conexoes_grants").upsert({
    workspace_id: p.workspace_id,
    telegram_id: p.cx_target,
    plan,
    days,
    payment_id: p.id,
    amount_cents: Math.round(Number(p.amount) * 100),
    gateway: gw?.provider ?? null
  }, { onConflict: "payment_id", ignoreDuplicates: true }).select("id").maybeSingle();
  if (!row) return false;
  if (token2 && chatId) await tg(token2, "sendMessage", { chat_id: chatId, parse_mode: "HTML", text: "\u2705 <b>Pagamento confirmado!</b> Seu Premium foi liberado no bot de conex\xF5es." });
  return true;
}

// supabase/functions/telegram/deliver.ts
async function testLinks(p) {
  const { data: pay } = await db.from("payments").select("extra_offer_ids").eq("id", p.id).maybeSingle();
  const ids = [p.offer_id, ...pay?.extra_offer_ids ?? []].filter(Boolean);
  const { data } = await db.from("offers").select("id,name,offer_vip_groups(vip_group_id)").in("id", ids);
  return (data ?? []).filter((o) => !o.offer_vip_groups?.length).map((o) => [{ text: `Entrar: ${o.name}`, url: `https://t.me/+TESTE-${o.id.slice(0, 8)}` }]);
}
async function sendInvites(token2, p, g, flow) {
  if (!g.chat_id) return;
  const L = loc(flow);
  const buttons = [];
  const failed = [];
  for (const grp of g.groups) {
    try {
      const link = await tg(token2, "createChatInviteLink", {
        chat_id: grp.chat_id,
        member_limit: 1,
        name: `Pedido ${p.id.slice(0, 8)}`
      });
      await db.from("subscriptions").update({ invite_link: link.invite_link }).eq("id", grp.subscription_id);
      buttons.push([{ text: `${L.en ? "Join" : "Entrar"}: ${grp.title}`, url: link.invite_link }]);
    } catch (e) {
      failed.push(grp.title);
      await db.from("vip_groups").update({ bot_is_admin: false, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("chat_id", grp.chat_id).eq("bot_id", p.bot_id);
      console.error("convite falhou", grp.chat_id, e.message);
    }
  }
  const fake = p.is_test ? await testLinks(p).catch(() => []) : [];
  buttons.push(...fake);
  const until = g.ends_at ? `
${L.en ? "Access valid until" : "Acesso v\xE1lido at\xE9"} ${dateOf(L, g.ends_at)}.` : "";
  const { data: lead } = await db.from("bot_leads").select("first_name").eq("id", p.lead_id).maybeSingle();
  const head = fill(flow?.settings.paid_text || L.t("\u2705 <b>Pagamento confirmado!</b> {plano}"), { ...L.en ? { saudacao: greeting(L) } : {}, plano: esc(g.offer ?? ""), valor: L.m(p.amount), nome: esc(lead?.first_name ?? "") });
  const lines = [
    `${head}${until}`,
    buttons.length ? L.t("\u{1F447} Toque para entrar:") : "",
    buttons.length ? L.t("\u26A0\uFE0F <i>Cada link de acesso \xE9 \xFAnico: depois que voc\xEA entrar, ele expira. Se perder o link ou o acesso, ser\xE1 preciso fazer uma nova compra.</i>") : "",
    fake.length ? "\u{1F9EA} Modo teste: os planos sem grupo ligado ganharam um link de mentira (n\xE3o abre nada)." : "",
    failed.length ? L.en ? `\u26A0\uFE0F I couldn't create the invite for: ${esc(failed.join(", "))}. The team has been notified and will send you access.` : `\u26A0\uFE0F N\xE3o consegui gerar o convite de: ${esc(failed.join(", "))}. A equipe j\xE1 foi avisada e vai te mandar o acesso.` : ""
  ].filter(Boolean);
  await tg(token2, "sendMessage", {
    chat_id: g.chat_id,
    text: lines.join("\n\n"),
    parse_mode: "HTML",
    ...buttons.length ? { reply_markup: { inline_keyboard: buttons } } : {}
  });
  await logMessage(p.workspace_id, p.lead_id, "out", lines.join("\n\n"), "entrega");
  for (const d of g.deliveries ?? []) {
    if (d.media?.length) await sendMedia(token2, g.chat_id, d.media, { protect_content: true }).catch((e) => console.error("pack", e.message));
    if (d.text) {
      await tg(token2, "sendMessage", { chat_id: g.chat_id, text: d.text, protect_content: true }).catch((e) => console.error("pack", e.message));
      await logMessage(p.workspace_id, p.lead_id, "out", d.text, "pack");
    }
  }
  const def = flow?.settings.default_delivery;
  if (p.kind !== "cobranca_teste" && !g.groups.length && !(g.deliveries ?? []).length && (def?.text || def?.media?.length)) {
    if (def.media?.length) await sendMedia(token2, g.chat_id, def.media, { protect_content: true }).catch((e) => console.error("entrega padr\xE3o", e.message));
    if (def.text) {
      const txt = fill(def.text, { plano: esc(g.offer ?? ""), nome: esc(lead?.first_name ?? "") });
      await tg(token2, "sendMessage", { chat_id: g.chat_id, text: txt, parse_mode: "HTML", protect_content: true }).catch((e) => console.error("entrega padr\xE3o", e.message));
      await logMessage(p.workspace_id, p.lead_id, "out", txt, "entrega");
    }
  }
  if (failed.length && p.bot_id) {
    const b = await loadBot(p.bot_id);
    if (b) await alert(b, "Venda paga, mas n\xE3o consegui gerar o convite (o rob\xF4 precisa ser admin com permiss\xE3o de convidar)", failed.join(", "));
    await db.from("bots").update({ last_error: `Convite n\xE3o gerado para: ${failed.join(", ")} (o bot precisa ser admin com permiss\xE3o de convidar)` }).eq("id", p.bot_id);
  }
  if (buttons.length && p.bot_id) {
    await db.from("bot_events").insert({ workspace_id: p.workspace_id, bot_id: p.bot_id, lead_id: p.lead_id, type: "entregue", offer_id: p.offer_id, payment_id: p.id, amount: p.amount });
  }
}
async function cxPaid(p, raw) {
  const { data: upd, error: updError } = await db.from("payments").update({ status: "pago", paid_at: (/* @__PURE__ */ new Date()).toISOString(), ...raw ? { raw: { ...p.raw ?? {}, confirmacao: raw } } : {} }).eq("id", p.id).neq("status", "pago").select("id").maybeSingle();
  if (updError) console.error("conex\xF5es: venda n\xE3o registrada", p.id, updError.message);
  const bot = p.bot_id ? await loadBot(p.bot_id) : null;
  const { data: lead } = p.lead_id ? await db.from("bot_leads").select("chat_id").eq("id", p.lead_id).maybeSingle() : { data: null };
  const fresh = await cxDeliver(p, bot ? await botToken(bot) : null, lead?.chat_id ?? null);
  if (upd && bot && !p.is_test) await notifySale(bot, p).catch((e) => console.error("aviso de venda", e.message));
  return upd || fresh ? "liberado" : "ja_liberado";
}
async function confirmAndDeliver(p, opts) {
  if (p.status !== "pago" && !p.is_test) {
    const gw = await loadGateway(p.gateway_id);
    if (!gw) throw new Error("Gateway do pagamento n\xE3o existe mais.");
    const r = await check2(gw, p.external_id);
    if (!r.paid) return "aguardando";
    opts.raw = { webhook: opts.raw ?? null, consulta: r.raw };
  }
  if (p.kind === CX_KIND) return await cxPaid(p, opts.raw);
  const { data, error } = await db.rpc("tg_grant_access", { _payment: p.id, _raw: opts.raw ?? null });
  if (error) throw new Error(error.message);
  const g = data;
  if (g.already && !opts.resend) return "ja_liberado";
  const bot = p.bot_id ? await loadBot(p.bot_id) : null;
  if (bot) await sendInvites(await botToken(bot), p, g, await loadFlow(bot));
  const board = (bot ? (await loadFlow(bot))?.settings : void 0)?.engine === "quadro";
  if (!g.already && !board) await scheduleUpsell(p).catch((e) => console.error("upsell", e.message));
  if (!g.already && bot) await settleTwins(bot, p).catch((e) => console.error("segundo c\xF3digo pago", e.message));
  if (!g.already) await boardPaid(p).catch((e) => console.error("quadro pago", e.message));
  if (p.is_test) return g.already ? "ja_liberado" : "liberado";
  if (!g.already && bot && p.kind !== "cobranca_teste") await track("paid", { bot, leadId: p.lead_id, payment: p });
  if (!g.already && bot) await notifySale(bot, p).catch((e) => console.error("aviso de venda", e.message));
  if (!g.already && p.campaign_id && p.lead_id) await db.from("remarketing_sends").update({ status: "convertido" }).eq("campaign_id", p.campaign_id).eq("lead_id", p.lead_id);
  return g.already ? "ja_liberado" : "liberado";
}

// supabase/functions/telegram/rescue.ts
var MIN = 6e4;
var ago = (min) => new Date(Date.now() - min * MIN).toISOString();
var PAID2 = ["pago", "teste"];
var RESCUE_TEXT = "Oi, {nome}! N\xE3o conseguiu pagar o PIX? \u{1F615}\n\n\xC0s vezes o banco recusa ou o c\xF3digo d\xE1 erro. Toque no bot\xE3o e receba um c\xF3digo novo, por outro banco, no mesmo valor: <b>{valor}</b> \u{1F447}\n\n<i>Se voc\xEA j\xE1 pagou, pode ignorar esta mensagem.</i>";
async function stillOpen(p) {
  const { data } = await db.from("payments").select("id,status,created_at,paid_at,rescue_sent_at").eq("lead_id", p.lead_id).neq("id", p.id).gte("created_at", ago(12 * 60));
  return !(data ?? []).some((x) => x.created_at > p.created_at || x.paid_at && x.paid_at > p.created_at || x.rescue_sent_at);
}
async function offerOne(bot, flow, token2, p) {
  const { data: lead } = await db.from("bot_leads").select("id,chat_id,first_name,is_blocked,banned,paused").eq("id", p.lead_id).maybeSingle();
  if (!lead || lead.is_blocked || lead.banned || lead.paused || !await stillOpen(p)) return false;
  if (await confirmAndDeliver(p, { resend: false }).catch(() => "aguardando") !== "aguardando") return false;
  const { data: mine } = await db.from("payments").update({ rescue_sent_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", p.id).eq("status", "gerado").is("rescue_sent_at", null).select("id");
  if (!mine?.length) return false;
  const text = fill(bot.gw_rescue_text || RESCUE_TEXT, { nome: esc(lead.first_name ?? ""), valor: brl(Number(p.amount)) });
  const reply_markup = { inline_keyboard: [[{ text: "\u{1F504} Gerar novo c\xF3digo PIX", callback_data: `gwr:${p.id}` }]] };
  await tg(token2, "sendMessage", { chat_id: lead.chat_id, parse_mode: "HTML", text, reply_markup });
  await logMessage(bot.workspace_id, lead.id, "out", text, "pix", { reply_markup });
  return true;
}
async function runRescue() {
  const { data: bots } = await db.from("bots").select("*").eq("mode", "ativo").eq("gw_rescue", true).not("backup_gateway_id", "is", null);
  let n = 0;
  for (const bot of bots ?? []) {
    const { data } = await db.from("payments").select("*").eq("bot_id", bot.id).eq("status", "gerado").is("rescue_of", null).is("rescue_sent_at", null).not("is_test", "is", true).not("kind", "in", "(cobranca_teste,conexoes)").not("lead_id", "is", null).not("offer_id", "is", null).lte("created_at", ago(10)).gte("created_at", ago(20)).order("created_at").limit(20);
    if (!data?.length) continue;
    const flow = await loadFlow(bot);
    if ((await selectedForBot(bot, flow)).length < 2) continue;
    const token2 = await botToken(bot);
    for (const p of data) {
      try {
        if (await offerOne(bot, flow, token2, p)) n++;
      } catch (e) {
        console.error("segundo c\xF3digo", e.message);
      }
    }
  }
  return n;
}
async function followBoard(oldId, p) {
  const { data: rows } = await db.from("tg_board_runs").select("*").eq("payment_id", oldId).in("status", ["aguardando", "agendado"]);
  const paid = (rows ?? []).find((r) => r.handle === "paid" && r.status === "aguardando");
  if (paid) {
    const { id: _i, created_at: _c, ...rest } = paid;
    await db.from("tg_board_runs").insert({ ...rest, payment_id: p.id });
  }
  await db.from("tg_board_runs").update({ payment_id: p.id, due_at: new Date(Date.now() + 30 * MIN).toISOString() }).eq("payment_id", oldId).eq("handle", "unpaid").eq("status", "agendado");
}
async function rescuePix(bot, flow, token2, chatId, leadId, from, paymentId) {
  const { data: p } = await db.from("payments").select("*").eq("id", paymentId).eq("bot_id", bot.id).eq("lead_id", leadId).maybeSingle();
  if (!p) return "Pedido n\xE3o encontrado.";
  const r = PAID2.includes(p.status) ? "ja_liberado" : await confirmAndDeliver(p, { resend: false }).catch(() => "aguardando");
  if (r !== "aguardando") return "Seu pagamento j\xE1 foi aprovado \u2705";
  const { data: twin } = await db.from("payments").select("id").eq("rescue_of", p.id).in("status", PAID2).limit(1).maybeSingle();
  if (twin) return "Seu pagamento j\xE1 foi aprovado \u2705";
  const ids = [p.offer_id, ...p.extra_offer_ids ?? []];
  const { data: found } = await db.from("offers").select("id,name,description,price,access_days,gateway_id,business_id,role,delivery,tag").eq("workspace_id", bot.workspace_id).eq("active", true).in("id", ids);
  const offers = ids.map((id) => (found ?? []).find((o) => o.id === id));
  if (Date.parse(p.created_at) < Date.now() - 1440 * MIN || !offers.every(Boolean)) return "Esse pedido venceu. Toque em /start para ver as ofertas.";
  const [offer, ...extras] = offers;
  return await createPix(bot, flow, token2, chatId, leadId, from, {
    offer,
    extras,
    amount: Number(p.amount),
    total: Number(p.amount),
    exact: true,
    kind: p.kind,
    stepId: p.step_id,
    campaignId: p.campaign_id,
    avoid: p.gateway_id,
    rescueOf: p.id,
    onCreated: (n) => followBoard(p.id, n)
  });
}
async function settleTwins(bot, p) {
  const root = p.rescue_of ?? p.id;
  const { data } = await db.from("payments").select("id,status,amount").or(`id.eq.${root},rescue_of.eq.${root}`).neq("id", p.id);
  if (!data?.length) return;
  await db.from("tg_board_runs").update({ status: "cancelado" }).in("payment_id", data.map((x) => x.id)).in("status", ["aguardando", "agendado"]);
  const twice = data.find((x) => x.status === "pago");
  if (twice) await alert(bot, "Cliente pagou os dois c\xF3digos do mesmo pedido: devolva um deles", `${brl(Number(p.amount))} \xB7 ${p.id} e ${twice.id}`);
}

// supabase/functions/telegram/promo.ts
function withVariant(c) {
  const v = c.variant ? c.message?.variants?.[c.variant - 1] : null;
  if (!v) return c;
  const m = c.message;
  return { ...c, message: { ...m, text: v.text?.trim() ? v.text : m.text, media: v.media?.length ? v.media : m.media } };
}
var ENDED = "Essa promo\xE7\xE3o j\xE1 acabou.";
var comboOf = (c) => {
  const k = c.message?.combo;
  return k?.offer_ids?.length && Number(k.price) >= 1 ? k : null;
};
var promoOver = (k, now = Date.now()) => !!k.until && !(new Date(k.until).getTime() > now);
function parsePromo(param) {
  const m = /^promo_([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/i.exec(param ?? "");
  return m ? m.slice(1).join("-") : null;
}
async function sendCard(token2, chatId, medias, text, button, data) {
  const media = (medias ?? []).filter((m) => m?.url);
  const extra = { parse_mode: "HTML", reply_markup: { inline_keyboard: [[paint({ text: button.slice(0, 64), callback_data: data }, "success")]] } };
  if (media.length === 1 && media[0].type !== "audio" && text.length <= 1024) {
    await sendMedia(token2, chatId, media, { ...extra, caption: text });
    return text;
  }
  if (media.length) await sendMedia(token2, chatId, media);
  await tg(token2, "sendMessage", { chat_id: chatId, text, ...extra });
  return text;
}
async function sendPromo(token2, chatId, c, k, firstName) {
  const text = fill(c.message?.text || "\u{1F525} Oferta especial para voc\xEA, {nome}!", { nome: esc(firstName) });
  const button = (k.button || "\u{1F525} Quero tudo por {valor}").replace(/\{valor\}/g, brl(Number(k.price)));
  return await sendCard(token2, chatId, c.message?.media, text, button, `rmk:${c.id}:c`);
}
async function campaign(bot, id) {
  const { data } = await db.from("remarketing_campaigns").select("id,bot_id,message,variant").eq("id", id).eq("bot_id", bot.id).maybeSingle();
  return data ? withVariant(data) : null;
}
async function promoStart(bot, token2, chatId, param, firstName) {
  const id = parsePromo(param);
  const c = id ? await campaign(bot, id) : null;
  const k = c ? comboOf(c) : null;
  if (!c || !k) return null;
  if (promoOver(k)) {
    await tg(token2, "sendMessage", { chat_id: chatId, text: `\u23F0 ${ENDED} Veja o que est\xE1 dispon\xEDvel agora:` });
    return null;
  }
  return await sendPromo(token2, chatId, c, k, firstName);
}
async function promoOffers(bot, k) {
  const { data } = await db.from("offers").select("id,name,description,price,access_days,gateway_id,business_id,role,delivery,tag").eq("workspace_id", bot.workspace_id).eq("active", true).in("id", k.offer_ids);
  const list = k.offer_ids.map((id) => (data ?? []).find((o) => o.id === id));
  return list.every(Boolean) ? list : null;
}
async function buyPromo(bot, flow, token2, chatId, leadId, from, campaignId) {
  const c = await campaign(bot, campaignId);
  const k = c ? comboOf(c) : null;
  if (!k) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  if (promoOver(k)) {
    await tg(token2, "sendMessage", { chat_id: chatId, text: `\u23F0 ${ENDED} Toque em /start para ver as ofertas de agora.` });
    return ENDED;
  }
  const offers = await promoOffers(bot, k);
  if (!offers) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  const [offer, ...extras] = offers;
  return await createPix(bot, flow, token2, chatId, leadId, from, { offer, extras, amount: Number(k.price), total: Number(k.price), kind: "remarketing", campaignId });
}

// supabase/functions/telegram/lastpix.ts
async function lastPix(bot, leadId) {
  const { data: p } = await db.from("payments").select("offer_id,extra_offer_ids,amount,created_at").eq("bot_id", bot.id).eq("lead_id", leadId).in("status", ["gerado", "expirado"]).not("kind", "in", "(cobranca_teste,conexoes)").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!p?.offer_id) return null;
  const ids = [p.offer_id, ...p.extra_offer_ids ?? []];
  const { data } = await db.from("offers").select("id,name,description,price,access_days,gateway_id,business_id,role,delivery,tag").eq("workspace_id", bot.workspace_id).eq("active", true).in("id", ids);
  const offers = ids.map((id) => (data ?? []).find((o) => o.id === id));
  if (!offers.every(Boolean)) return null;
  const { data: paid } = await db.from("payments").select("id").eq("lead_id", leadId).in("status", ["pago", "teste"]).gte("paid_at", p.created_at).limit(1).maybeSingle();
  return { offers, amount: Number(p.amount), paid: !!paid };
}
var nameOf2 = (l) => l.offers.length > 2 ? `Combo com ${l.offers.length} grupos VIP` : l.offers.map((o) => o.name).join(" + ");
async function sendLastPix(bot, token2, lead, c) {
  const last = await lastPix(bot, lead.id);
  if (!last || last.paid) throw new Error("sem PIX para refazer");
  const vars2 = { nome: esc(lead.first_name ?? ""), oferta: esc(nameOf2(last)), valor: brl(last.amount) };
  const button = fill(c.message?.last_pix?.button || "\u2705 Gerar meu PIX de {valor}", { valor: vars2.valor });
  return await sendCard(token2, lead.chat_id, c.message?.media, fill(c.message?.text || "{nome}, seu PIX de {valor} n\xE3o foi conclu\xEDdo. Quer tentar de novo?", vars2), button, `rmk:${c.id}:p`);
}
async function redoPix(bot, flow, token2, chatId, leadId, from, campaignId) {
  const { data: camp } = await db.from("remarketing_campaigns").select("id").eq("id", campaignId).eq("bot_id", bot.id).maybeSingle();
  const last = camp ? await lastPix(bot, leadId) : null;
  if (!last) return "Esse pedido n\xE3o est\xE1 mais dispon\xEDvel. Toque em /start para ver as ofertas.";
  if (last.paid) return "Seu pagamento j\xE1 foi aprovado \u2705";
  const [offer, ...extras] = last.offers;
  return await createPix(bot, flow, token2, chatId, leadId, from, { offer, extras, amount: last.amount, total: last.amount, exact: true, kind: "remarketing", campaignId });
}

// supabase/functions/telegram/menu.ts
var menuItems = (flow) => flow?.settings.menu?.enabled ? (flow.settings.menu.items ?? []).filter((i) => i?.id && i.text) : [];
var menuRows = (flow) => menuItems(flow).map((i) => [paint({ text: i.text.slice(0, 64), callback_data: `mn:${i.id}`.slice(0, 64) }, i.color ?? colorOf(flow, "plans"))]);
function comboRow(flow) {
  const c = flow?.settings.combo;
  return c?.enabled && (c.offer_ids ?? []).length ? [paint({ text: (c.button_text || "\u{1F381} Monte seu combo").slice(0, 64), callback_data: "cmb:open" }, colorOf(flow, "plans"))] : null;
}
async function sendMenuItem(bot, flow, token2, chatId, itemId, firstName) {
  const item = menuItems(flow).find((i) => i.id === itemId);
  if (!item) return null;
  if (item.media?.length) await sendMedia(token2, chatId, item.media).catch((e) => console.error("m\xEDdia menu", e.message));
  const all = await offersOf(bot, ["plano", "pack"]);
  const offers = (item.offer_ids ?? []).map((id) => all.find((o) => o.id === id)).filter(Boolean);
  const extra = [item.combo !== false ? comboRow(flow) : null, [{ text: "\u21A9\uFE0F Voltar", callback_data: "plans" }]].filter(Boolean);
  const intro = fill(item.message || `<b>${esc(item.text)}</b>`, { nome: esc(firstName) });
  if (!offers.length) {
    await tg(token2, "sendMessage", { chat_id: chatId, text: intro, parse_mode: "HTML", reply_markup: { inline_keyboard: extra } });
    return intro;
  }
  return await sendPlans(bot, flow, token2, chatId, intro, { offers, extra, list: item.list_plans === true ? true : void 0 });
}

// supabase/functions/telegram/intl.ts
var money = (n, cur) => {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(Number(n));
  } catch {
    return `${cur} ${n}`;
  }
};
var intlOn = (flow) => !!flow?.settings.intl?.enabled && (flow.settings.intl.plans ?? []).some((p) => p.name && /^https:\/\//.test(p.url));
var intlButton = (flow) => paint({ text: (flow?.settings.intl?.button_text || "\u{1F30E} Outside Brazil? Tap here").slice(0, 60), callback_data: "intl" }, colorOf(flow, "intl"));
async function sendIntl(bot, flow, token2, chatId, leadId) {
  const o = flow?.settings.intl;
  if (!o || !intlOn(flow)) return "";
  if (o.media?.length) await sendMedia(token2, chatId, o.media).catch(() => {
  });
  const plans = (o.plans ?? []).filter((p) => p.name && /^https:\/\//.test(p.url)).slice(0, 10);
  const rows = plans.map((p) => [paint({ text: `${p.name} \xB7 ${money(p.price, p.currency)}`.slice(0, 64), url: p.url }, colorOf(flow, "pay"))]);
  await tg(token2, "sendMessage", { chat_id: chatId, text: o.text || "\u{1F30E} Choose your plan below. Payment by card:", parse_mode: "HTML", reply_markup: { inline_keyboard: rows } });
  await db.from("bot_events").insert({ workspace_id: bot.workspace_id, bot_id: bot.id, lead_id: leadId, type: "clique", meta: { etapa: "internacional" } }).then(() => void 0, () => void 0);
  return "";
}

// supabase/functions/telegram/bot.ts
var DEFAULT_WELCOME = "Ol\xE1, {nome}! \u{1F44B}\nEscolha uma op\xE7\xE3o abaixo para liberar seu acesso:";
async function upsertLead(bot, from, chatId, startParam) {
  const base2 = {
    chat_id: chatId,
    first_name: from.first_name ?? null,
    last_name: from.last_name ?? null,
    username: from.username ?? null,
    language_code: from.language_code ?? null,
    is_premium: !!from.is_premium,
    last_seen_at: (/* @__PURE__ */ new Date()).toISOString(),
    is_blocked: false
  };
  const known = await cached(`lead:${bot.id}:${from.id}`, 6e5, async () => {
    const { data: data2 } = await db.from("bot_leads").select("id").eq("bot_id", bot.id).eq("telegram_user_id", from.id).maybeSingle();
    return data2?.id ?? null;
  });
  if (known) {
    later((async () => {
      await db.from("bot_leads").update(base2).eq("id", known);
    })());
    return { id: known, isNew: false };
  }
  const { data, error } = await db.from("bot_leads").insert({
    ...base2,
    workspace_id: bot.workspace_id,
    bot_id: bot.id,
    telegram_user_id: from.id,
    start_param: startParam
  }).select("id").single();
  if (error) throw new Error(error.message);
  return { id: data.id, isNew: true };
}
async function welcomeExtras(bot, flow) {
  const rows = [];
  const preview = (await stepsOf(flow?.id, "preview"))[0];
  if (preview) rows.push([{ text: preview.options.button_text || "\u{1F440} Ver pr\xE9via", callback_data: `prev:${preview.id}` }]);
  if ((await offersOf(bot, ["pack"])).length) rows.push([{ text: "\u{1F4E6} Packs avulsos", callback_data: "packs" }]);
  const cmb = flow?.settings.combo;
  if (cmb?.enabled && (cmb.offer_ids ?? []).length) rows.unshift([paint({ text: (cmb.button_text || "\u{1F381} Monte seu combo").slice(0, 64), callback_data: "cmb:open" }, colorOf(flow, "plans"))]);
  const lc = colorOf(flow, "links");
  for (const l of (flow?.settings.welcome_links ?? []).filter((x) => x?.text && /^https?:\/\//.test(x.url)).slice(0, 3)) rows.push([paint({ text: l.text, url: l.url }, lc)]);
  const support = (flow?.settings.support ?? "").trim().replace(/^@/, "");
  if (/^[A-Za-z0-9_]{4,32}$/.test(support)) rows.push([paint({ text: "\u{1F4AC} Suporte", url: `https://t.me/${support}` }, lc)]);
  if (intlOn(flow)) rows.push([intlButton(flow)]);
  return rows;
}
async function sendWelcome(bot, flow, token2, chatId, intro, keep) {
  const s = flow?.settings ?? {};
  const extra = await welcomeExtras(bot, flow);
  const cta = (s.welcome_cta?.text ?? "").trim();
  if (cta) {
    const url = /^https:\/\//.test(s.welcome_cta?.url ?? "") ? s.welcome_cta?.url : void 0;
    const btn = paint(url ? { text: cta.slice(0, 60), url } : { text: cta.slice(0, 60), callback_data: "plans" }, colorOf(flow, "cta"));
    const r = await tg(token2, "sendMessage", { chat_id: chatId, text: intro, parse_mode: "HTML", reply_markup: { inline_keyboard: [[btn], ...extra] } });
    keep(r.message_id);
    return intro;
  }
  if (s.welcome_split) {
    const r = await tg(token2, "sendMessage", { chat_id: chatId, text: intro, parse_mode: "HTML" });
    keep(r.message_id);
    const second = fill(s.welcome_split_text || "\u{1F447} Escolha seu plano:", {});
    return `${intro}

${await sendPlans(bot, flow, token2, chatId, second, { extra, sent: keep })}`;
  }
  if (menuItems(flow).length) {
    const r = await tg(token2, "sendMessage", { chat_id: chatId, text: intro, parse_mode: "HTML", reply_markup: { inline_keyboard: [...menuRows(flow), ...extra] } });
    keep(r.message_id);
    return intro;
  }
  return await sendPlans(bot, flow, token2, chatId, intro, { extra, sent: keep });
}
async function onStart(bot, token2, msg) {
  const t0 = Date.now();
  const param = String(msg.text ?? "").split(/\s+/)[1]?.slice(0, 64) ?? null;
  const [lead, flow] = await Promise.all([upsertLead(bot, msg.from, msg.chat.id, param), loadFlow(bot)]);
  if (await cxStart(bot, token2, msg.chat.id, param)) {
    later(logMessage(bot.workspace_id, lead.id, "in", msg.text ?? "/start", "text", void 0, new Date(t0)));
    return;
  }
  const board = boardOf(flow);
  ensureCommands(bot, token2, flow);
  const promo = await promoStart(bot, token2, msg.chat.id, param, msg.from?.first_name ?? "");
  let sent = "";
  const ids = [];
  if (promo !== null) sent = promo;
  else if (board && flow) {
    await startBoard({ bot, flow, board, token: token2, chatId: msg.chat.id, leadId: lead.id, from: msg.from ?? {} });
  } else {
    const raw = flow?.settings.welcome_text || bot.welcome_text || DEFAULT_WELCOME;
    const intro = fill(raw, { nome: esc(msg.from.first_name ?? ""), "bot.nome": esc(bot.name), "bot.username": bot.username ?? "" });
    if (flow?.settings.welcome_media?.length) {
      ids.push(...await sendMedia(token2, msg.chat.id, flow.settings.welcome_media).catch((e) => {
        console.error("m\xEDdia", e.message);
        return [];
      }));
    }
    sent = await sendWelcome(bot, flow, token2, msg.chat.id, intro, (id) => ids.push(id));
  }
  const ms = Date.now() - t0;
  later((async () => {
    await logMessage(bot.workspace_id, lead.id, "in", msg.text ?? "/start", "text", void 0, new Date(t0));
    await attachOrigin(bot.workspace_id, lead.id, param).catch((e) => console.error("origem", e.message));
    if (lead.isNew) await track("start", { bot, leadId: lead.id });
    await db.from("bot_events").insert({ workspace_id: bot.workspace_id, bot_id: bot.id, lead_id: lead.id, type: "start", meta: { ...param ? { start: param } : {}, ms } });
    if (board && promo === null) return;
    await logMessage(bot.workspace_id, lead.id, "out", sent);
    if (promo !== null) return;
    const hours = Math.min(47.9, Math.max(0, Number(flow?.settings.welcome_delete_hours ?? 0)));
    if (hours > 0 && ids.length) {
      await db.from("tg_scheduled_deletes").insert({ bot_id: bot.id, chat_id: msg.chat.id, message_ids: ids, due_at: new Date(Date.now() + hours * 36e5).toISOString() });
    }
    const lang = String(msg.from?.language_code ?? "");
    if (flow?.settings.intl?.auto && lang && !lang.startsWith("pt")) await sendIntl(bot, flow, token2, msg.chat.id, lead.id).catch((e) => console.error("intl", e.message));
    await scheduleDownsells(bot, lead.id);
  })());
}
async function click(c, offerId, etapa) {
  later((async () => {
    await db.from("bot_events").insert({ workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, type: "clique", offer_id: offerId, meta: { etapa } });
  })());
}
async function askConfirm(c, offer) {
  const text = `Voc\xEA escolheu <b>${esc(offer.name)}</b> por ${brl(offer.price)}. Posso gerar o PIX?`;
  await tg(c.token, "sendMessage", { chat_id: c.chatId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: [
    [paint({ text: "\u2705 Sim, gerar o PIX", callback_data: `buy:${offer.id}:ok` }, colorOf(c.flow, "confirm"))],
    [{ text: "\u21A9\uFE0F Ver outros planos", callback_data: "plans" }]
  ] } });
  return "";
}
async function askBump(c, bump, yes, no) {
  if (bump.step.media?.length) await sendMedia(c.token, c.chatId, bump.step.media).catch(() => {
  });
  const text = fill(bump.step.message || "Antes de pagar: quer levar tamb\xE9m <b>{produto}</b> por mais {valor}?", { nome: esc(c.cq.from.first_name ?? ""), produto: esc(bump.offer.name), valor: brl(bump.offer.price) });
  await tg(c.token, "sendMessage", { chat_id: c.chatId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: [
    [paint({ text: bump.step.options.accept_text || `\u2705 Sim, quero adicionar (+${brl(bump.offer.price)})`, callback_data: yes }, colorOf(c.flow, "accept"))],
    [paint({ text: bump.step.options.decline_text || "N\xE3o, obrigado", callback_data: no }, colorOf(c.flow, "decline"))]
  ] } });
  await logMessage(c.bot.workspace_id, c.leadId, "out", text, "bump");
  return "";
}
async function onBuy(c, offerId, confirmed) {
  const offer = (await offersOf(c.bot, ["plano", "pack"])).find((o) => o.id === offerId);
  if (!offer) return "Esse plano n\xE3o est\xE1 mais dispon\xEDvel.";
  const stage = offer.role === "pack" ? "pack" : "inicial";
  if (!confirmed) await click(c, offer.id, stage);
  if (!confirmed && c.flow?.settings.pix_confirm) return await askConfirm(c, offer);
  const bump = await bumpOf(c.flow?.id, stage);
  if (bump) return await askBump(c, bump, `bmp:${offer.id}:y`, `bmp:${offer.id}:n`);
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: Number(offer.price), kind: stage });
}
async function onBump(c, offerId, yes) {
  const offer = (await offersOf(c.bot, ["plano", "pack"])).find((o) => o.id === offerId);
  if (!offer) return "Esse plano n\xE3o est\xE1 mais dispon\xEDvel.";
  const stage = offer.role === "pack" ? "pack" : "inicial";
  const bump = yes ? await bumpOf(c.flow?.id, stage) : null;
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: Number(offer.price), kind: stage, extras: bump ? [bump.offer] : [] });
}
async function onRenew(c, offerId) {
  const offer = (await offersOf(c.bot)).find((o) => o.id === offerId);
  if (!offer) return "Esse plano n\xE3o est\xE1 mais dispon\xEDvel.";
  await click(c, offer.id, "renovacao");
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: discounted(offer.price, clampPct(c.flow?.settings.renew_discount)), kind: "renovacao" });
}
async function onFormCombo(c, action, offerId) {
  const cfg = c.flow?.settings.combo;
  if (!c.flow || !cfg?.enabled) return "Essa op\xE7\xE3o n\xE3o est\xE1 mais dispon\xEDvel.";
  const offers = comboOffers(cfg, await offersOf(c.bot, ["plano", "pack"]));
  const key2 = { lead_id: c.leadId, flow_id: c.flow.id };
  const { data } = await db.from("tg_board_state").select("ctx").match(key2).maybeSingle();
  const picked = action === "open" ? [] : data?.ctx?.combo ?? [];
  const kb = (p) => comboKeyboard(cfg, offers, p, (id) => `cmb:t:${id}`, "cmb:ok", paint);
  const save = (p) => db.from("tg_board_state").upsert({ ...key2, ctx: { ...data?.ctx ?? {}, combo: p }, updated_at: (/* @__PURE__ */ new Date()).toISOString() });
  if (action === "open") {
    await save([]);
    const rules = comboRules(cfg, void 0, offers);
    const text = `${fill(cfg.text || "Monte seu combo \u{1F447}", { nome: esc(c.cq.from.first_name ?? "") })}${rules ? `

${rules}` : ""}`;
    await tg(c.token, "sendMessage", { chat_id: c.chatId, text, parse_mode: "HTML", reply_markup: { inline_keyboard: kb([]) } });
    await logMessage(c.bot.workspace_id, c.leadId, "out", text, "combo");
    return "";
  }
  if (action === "t" && offerId) {
    const next = toggle(cfg, picked, offerId);
    await save(next);
    const mid = c.cq.message?.message_id;
    if (mid) await tg(c.token, "editMessageReplyMarkup", { chat_id: c.chatId, message_id: mid, reply_markup: { inline_keyboard: kb(next) } }).catch(() => {
    });
    return "";
  }
  const sel = offers.filter((o) => picked.includes(o.id));
  if (!sel.length) return "Marque pelo menos um item.";
  await save([]);
  await click(c, sel[0].id, "combo");
  const { total } = comboPrice(cfg, sel);
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer: sel[0], amount: Number(sel[0].price), kind: "inicial", extras: sel.slice(1), total });
}
async function onDownsell(c, stepId, idx, answer = "") {
  const s = await stepById(stepId);
  const offer = (await offersOf(c.bot))[idx];
  if (!s || !offer) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  if (!answer) {
    await markAnswer(stepId, c.leadId, "aceito");
    await click(c, offer.id, "downsell");
    const bump2 = await bumpOf(c.flow?.id, "downsell");
    if (bump2) return await askBump(c, bump2, `bd:${stepId}:${idx}:y`, `bd:${stepId}:${idx}:n`);
  }
  const bump = answer === "y" ? await bumpOf(c.flow?.id, "downsell") : null;
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: discounted(offer.price, clampPct(s.discount)), kind: "downsell", stepId, extras: bump ? [bump.offer] : [] });
}
async function onUpsell(c, stepId, yes) {
  const s = await stepById(stepId);
  if (!s) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  const prev = await markAnswer(stepId, c.leadId, yes ? "aceito" : "recusado");
  if (!yes) {
    await scheduleUpsell({ id: prev?.payment_id ?? "", workspace_id: c.bot.workspace_id, bot_id: c.bot.id, lead_id: c.leadId, kind: "upsell", step_id: stepId });
    return "Tudo bem!";
  }
  const offer = await offerById(s.offer_id);
  if (!offer) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  await click(c, offer.id, "upsell");
  const bump = await bumpOf(c.flow?.id, "upsell");
  if (bump) return await askBump(c, bump, `bu:${stepId}:y`, `bu:${stepId}:n`);
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: discounted(offer.price, clampPct(s.discount)), kind: "upsell", stepId });
}
async function onUpsellBump(c, stepId, yes) {
  const s = await stepById(stepId);
  const offer = s ? await offerById(s.offer_id) : null;
  if (!s || !offer) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  const bump = yes ? await bumpOf(c.flow?.id, "upsell") : null;
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: discounted(offer.price, clampPct(s.discount)), kind: "upsell", stepId, extras: bump ? [bump.offer] : [] });
}
async function onRemarketing(c, campaignId, idx) {
  const { data: camp } = await db.from("remarketing_campaigns").select("id,message,bot_id").eq("id", campaignId).maybeSingle();
  const offer = (await offersOf(c.bot))[idx];
  if (!camp || camp.bot_id !== c.bot.id || !offer) return "Essa oferta n\xE3o est\xE1 mais dispon\xEDvel.";
  await click(c, offer.id, "remarketing");
  return await createPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from, { offer, amount: discounted(offer.price, clampPct(camp.message?.discount)), kind: "remarketing", campaignId });
}
async function onPacks(c) {
  const packs = await offersOf(c.bot, ["pack"]);
  if (!packs.length) return "Nenhum pack dispon\xEDvel agora.";
  await sendPlans(c.bot, c.flow, c.token, c.chatId, "\u{1F4E6} <b>Packs avulsos</b> \u2014 escolha o que quer levar:", { offers: packs });
  return "";
}
async function onCheck(c, paymentId) {
  const { data: p } = await db.from("payments").select("*, bot_leads!inner(telegram_user_id)").eq("id", paymentId).eq("bot_id", c.bot.id).maybeSingle();
  if (!p || Number(p.bot_leads.telegram_user_id) !== Number(c.cq.from.id)) return "Pedido n\xE3o encontrado.";
  if (!p.pix_code && p.status === "gerado") {
    const gw = await loadGateway(p.gateway_id);
    const code = gw ? (await check2(gw, p.external_id)).code : null;
    if (code) {
      await db.from("payments").update({ pix_code: code, qr_sent: true }).eq("id", p.id);
      await sendPix(c.bot, c.flow, c.token, c.chatId, { ...p, pix_code: code }, "Seu pedido", c.cq.from.first_name ?? "");
      return "C\xF3digo do PIX enviado.";
    }
  }
  const r = await confirmAndDeliver(p, { resend: true });
  if (r === "aguardando") return "Ainda n\xE3o recebemos a confirma\xE7\xE3o do banco. Aguarde alguns segundos e tente de novo.";
  return r === "liberado" ? "Pagamento confirmado!" : "Seu acesso j\xE1 est\xE1 liberado \u2014 reenviei os convites.";
}
async function onChatMember(bot, u) {
  const chat = u.chat;
  const st = u.new_chat_member ?? {};
  if (chat?.type === "private") {
    const blocked = st.status === "kicked";
    const { data: lead } = await db.from("bot_leads").update({ is_blocked: blocked }).eq("bot_id", bot.id).eq("telegram_user_id", chat.id).select("id").maybeSingle();
    if (lead && blocked) await db.from("bot_events").insert({ workspace_id: bot.workspace_id, bot_id: bot.id, lead_id: lead.id, type: "bloqueou" });
    return;
  }
  if (!chat || !["group", "supergroup", "channel"].includes(chat.type)) return;
  const admin = st.status === "administrator";
  const row = {
    workspace_id: bot.workspace_id,
    bot_id: bot.id,
    chat_id: chat.id,
    title: chat.title ?? String(chat.id),
    kind: chat.type === "channel" ? "canal" : "grupo",
    bot_is_admin: admin,
    can_invite: admin && !!st.can_invite_users,
    can_ban: admin && !!st.can_restrict_members,
    updated_at: (/* @__PURE__ */ new Date()).toISOString(),
    // Pode postar: em grupo, todo admin posta; em canal, precisa da permissão "publicar mensagens".
    can_post: admin && (chat.type !== "channel" || !!st.can_post_messages)
  };
  if (admin) await db.from("vip_groups").upsert(row, { onConflict: "bot_id,chat_id" });
  else await db.from("vip_groups").update({ bot_is_admin: false, can_invite: false, can_ban: false, can_post: false, updated_at: row.updated_at }).eq("bot_id", bot.id).eq("chat_id", chat.id);
}
async function route(c, kind2, a, b, d = "") {
  if (kind2 === "g" && a) {
    const board = boardOf(c.flow);
    const handle = d ? `${b}:${d}` : b ?? "";
    return board && c.flow ? await onBoardClick({ bot: c.bot, flow: c.flow, board, token: c.token, chatId: c.chatId, leadId: c.leadId, from: c.cq.from ?? {}, messageId: c.cq.message?.message_id }, a, handle) : "Essa op\xE7\xE3o n\xE3o est\xE1 mais dispon\xEDvel.";
  }
  if (kind2 === "cmb") return await onFormCombo(c, a, b);
  if (kind2 === "bd" && a) return await onDownsell(c, a, Number(b), d || "n");
  if (kind2 === "bu" && a) return await onUpsellBump(c, a, b === "y");
  if (kind2 === "intl") return await sendIntl(c.bot, c.flow, c.token, c.chatId, c.leadId);
  if (kind2 === "buy" && a) return await onBuy(c, a, b === "ok");
  if (kind2 === "bmp" && a) return await onBump(c, a, b === "y");
  if (kind2 === "renew" && a) return await onRenew(c, a);
  if (kind2 === "dwn" && a) return await onDownsell(c, a, Number(b));
  if (kind2 === "up" && a) return await onUpsell(c, a, b === "y");
  if (kind2 === "packs") return await onPacks(c);
  if (kind2 === "mn" && a) return await sendMenuItem(c.bot, c.flow, c.token, c.chatId, a, c.cq.from?.first_name ?? "").then((t) => {
    if (t) void logMessage(c.bot.workspace_id, c.leadId, "out", t, "menu");
    return t;
  }) == null ? "Essa op\xE7\xE3o n\xE3o est\xE1 mais dispon\xEDvel." : "";
  if (kind2 === "plans" && menuItems(c.flow).length) {
    const intro = fill(c.flow?.settings.welcome_split_text || "\u{1F447} Escolha uma op\xE7\xE3o:", { nome: esc(c.cq.from?.first_name ?? "") });
    await tg(c.token, "sendMessage", { chat_id: c.chatId, text: intro, parse_mode: "HTML", reply_markup: { inline_keyboard: [...menuRows(c.flow), ...await welcomeExtras(c.bot, c.flow)] } });
    return "";
  }
  if (kind2 === "plans") {
    await sendPlans(c.bot, c.flow, c.token, c.chatId, fill(c.flow?.settings.welcome_split_text || "\u{1F447} Escolha seu plano:", {}), { extra: await welcomeExtras(c.bot, c.flow) });
    return "";
  }
  if (kind2 === "rmk" && a && b === "c") return await buyPromo(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from ?? {}, a);
  if (kind2 === "rmk" && a && b === "p") return await redoPix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from ?? {}, a);
  if (kind2 === "rmk" && a) return await onRemarketing(c, a, Number(b));
  if (kind2 === "gwr" && a) return await rescuePix(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from ?? {}, a);
  if (kind2 === "check" && a) return await onCheck(c, a);
  if (kind2 === "cx" && a && b) return await cxPay(c, a, b);
  if (kind2 === "prev" && a) {
    const s = await stepById(a);
    return s ? await runPreview(c.bot, c.flow, c.token, c.chatId, c.leadId, c.cq.from.first_name ?? "", s) : "Pr\xE9via indispon\xEDvel.";
  }
  return "";
}
async function onCallback(bot, token2, cq) {
  const [kind2, a, b, d] = String(cq.data ?? "").split(":");
  const tapAt = /* @__PURE__ */ new Date();
  let answer = "";
  try {
    const chatId = cq.message?.chat?.id ?? cq.from.id;
    const lead = await upsertLead(bot, cq.from, chatId, null);
    await logMessage(bot.workspace_id, lead.id, "in", tappedLabel(cq) ?? `[${kind2}]`, "clique", { data: String(cq.data ?? "").slice(0, 64) }, tapAt);
    answer = await route({ bot, token: token2, cq, chatId, leadId: lead.id, flow: await loadFlow(bot) }, kind2, a, b, d);
  } catch (e) {
    console.error("callback", e.message);
    await alert(bot, kind2 === "check" ? "Falha ao conferir um pagamento" : 'Falha ao atender um clique (o lead viu "N\xE3o consegui concluir")', e.message);
    if (!isNetwork(e.message)) await db.from("bots").update({ last_error: e.message.slice(0, 300) }).eq("id", bot.id);
    answer = "N\xE3o consegui concluir agora. Tente de novo em instantes.";
  }
  await tg(token2, "answerCallbackQuery", { callback_query_id: cq.id, text: answer.slice(0, 190), show_alert: kind2 === "check" }).catch(() => {
  });
}
async function onOtherMessage(bot, msg) {
  const { data: lead } = await db.from("bot_leads").update({ last_seen_at: (/* @__PURE__ */ new Date()).toISOString(), is_blocked: false }).eq("bot_id", bot.id).eq("telegram_user_id", msg.from?.id).select("id").maybeSingle();
  const kind2 = msg.photo ? "photo" : msg.video ? "video" : msg.voice ? "voice" : msg.document ? "document" : "text";
  await logMessage(bot.workspace_id, lead?.id, "in", msg.text ?? msg.caption ?? null, kind2);
}
async function onMemberJoined(bot, token2, u) {
  const was = u.old_chat_member?.status, now = u.new_chat_member?.status;
  if (!["member", "restricted"].includes(now) || ["member", "administrator", "creator", "restricted"].includes(was)) return;
  const { data: g } = await db.from("vip_groups").select("welcome_text").eq("bot_id", bot.id).eq("chat_id", u.chat?.id).maybeSingle();
  if (!g?.welcome_text) return;
  const user = u.new_chat_member?.user ?? {};
  await tg(token2, "sendMessage", { chat_id: u.chat.id, text: fill(g.welcome_text, { nome: esc(user.first_name ?? "") }), parse_mode: "HTML" });
}
function privateUserOf(u) {
  if (u.message?.chat?.type === "private") return u.message.from?.id ?? null;
  if (u.callback_query) return u.callback_query.from?.id ?? null;
  if (u.my_chat_member?.chat?.type === "private") return u.my_chat_member.chat.id ?? null;
  return null;
}
async function isBanned(botId, userId) {
  if (!userId) return false;
  const ids = await cached(`ban:${botId}`, 15e3, async () => {
    const { data } = await db.from("bot_leads").select("telegram_user_id").eq("bot_id", botId).eq("banned", true).limit(5e3);
    return new Set((data ?? []).map((r) => Number(r.telegram_user_id)));
  });
  return ids.has(Number(userId));
}
async function handleTelegram(req, botId) {
  const bot = await cached(`bot:${botId}`, 1e4, () => loadBot(botId));
  if (!bot) return new Response("bot desconhecido", { status: 404 });
  if (bot.mode !== "ativo") return new Response("ok");
  const [secret, u, token2] = await Promise.all([
    cached(`hook:${bot.id}`, 3e5, () => webhookSecret(bot.id)),
    req.json().catch(() => ({})),
    botToken(bot)
  ]);
  if (!sameText(req.headers.get("x-telegram-bot-api-secret-token") ?? "", secret)) return new Response("n\xE3o autorizado", { status: 401 });
  if (await isBanned(bot.id, privateUserOf(u))) return new Response("ok");
  try {
    const m = u.message;
    if (m?.chat?.type === "private" && m.text?.startsWith("/start")) await onStart(bot, token2, m);
    else if (m?.chat?.type === "private" && m.text?.startsWith("/")) {
      const r = await onTestCommand(bot, token2, m) || await onCommand(bot, token2, m, await loadFlow(bot));
      if (r === "start") await onStart(bot, token2, m);
      await onOtherMessage(bot, m);
    } else if (m?.chat?.type === "private") await onOtherMessage(bot, m);
    else if (u.callback_query) await onCallback(bot, token2, u.callback_query);
    else if (u.my_chat_member) await onChatMember(bot, u.my_chat_member);
    else if (u.chat_member) await Promise.all([onMemberJoined(bot, token2, u.chat_member), onMemberChange(bot, u.chat_member)]);
  } catch (e) {
    console.error("telegram", e.message);
    await alert(bot, "Erro ao responder no rob\xF4", e.message);
    if (!isNetwork(e.message)) await db.from("bots").update({ last_error: e.message.slice(0, 300) }).eq("id", bot.id);
  }
  return new Response("ok");
}

// supabase/functions/telegram/pay.ts
var ok = (msg = "ok") => new Response(msg, { status: 200 });
async function handlePay(req, gatewayId) {
  const raw = await req.text();
  const gw = await loadGateway(gatewayId);
  if (!gw) return new Response("gateway desconhecido", { status: 404 });
  const hmac = await readSecret(gw.webhook_secret_id);
  const signed = await verifySignature(gw.provider, hmac, req, raw);
  if (signed === false) return new Response("assinatura inv\xE1lida", { status: 401 });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("json inv\xE1lido", { status: 400 });
  }
  const w = readWebhook3(gw.provider, body);
  const delivery = `${w.externalId ?? "?"}:${w.event}`;
  let { data: ev, error } = await db.from("payment_events").insert({
    workspace_id: gw.workspace_id,
    gateway_id: gw.id,
    delivery_id: delivery,
    external_id: w.externalId,
    event: w.event,
    signature_ok: signed,
    payload: body
  }).select("id").maybeSingle();
  if (error) {
    const { data: prev } = await db.from("payment_events").select("id,status").eq("gateway_id", gw.id).eq("delivery_id", delivery).maybeSingle();
    if (!prev || !["nao_confirmado", "recebido"].includes(String(prev.status)) && !String(prev.status).startsWith("erro")) return ok("repetido");
    ev = { id: prev.id };
    error = null;
  }
  if (!w.shouldCheck) {
    await db.from("payment_events").update({ status: "ignorado" }).eq("id", ev?.id);
    return ok();
  }
  let q = db.from("payments").select("*").eq("gateway_id", gw.id);
  q = w.externalId ? q.eq("external_id", w.externalId) : q.eq("id", w.magicId);
  const { data: p } = await q.maybeSingle();
  if (!p) {
    await db.from("payment_events").update({ status: "sem_pedido" }).eq("id", ev?.id);
    return ok();
  }
  const work = (async () => {
    try {
      let r = await confirmAndDeliver(p, { resend: false, raw: body });
      for (let i = 0; r === "aguardando" && i < 2; i++) {
        await new Promise((res) => setTimeout(res, 3e3));
        r = await confirmAndDeliver(p, { resend: false, raw: body });
      }
      await db.from("payment_events").update({ status: r === "aguardando" ? "nao_confirmado" : r, payment_id: p.id }).eq("id", ev?.id);
    } catch (e) {
      await db.from("payment_events").update({ status: `erro: ${e.message}`.slice(0, 300), payment_id: p.id }).eq("id", ev?.id);
    }
  })();
  const rt = globalThis.EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(work);
  else await work;
  return ok();
}

// supabase/functions/telegram/daily.ts
function yesterdaySP(now = /* @__PURE__ */ new Date()) {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const end = /* @__PURE__ */ new Date(`${today}T00:00:00-03:00`);
  const start = new Date(end.getTime() - 864e5);
  const label = start.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return { label, day: start.toISOString().slice(0, 10), start: start.toISOString(), end: end.toISOString() };
}
function summarize(sales, names) {
  const per = /* @__PURE__ */ new Map();
  const add = (k) => per.set(k, (per.get(k) ?? 0) + 1);
  for (const s of sales) {
    if (s.kind === "cobranca_teste") {
      add("\u{1F9EA} Cobran\xE7a de teste");
      continue;
    }
    for (const id of [s.offer_id, ...s.extra_offer_ids ?? []]) if (id) add(names.get(id) ?? "Plano apagado");
  }
  const total = Math.round(sales.reduce((t, s) => t + Number(s.amount), 0) * 100) / 100;
  return { rows: [...per.entries()].sort((a, b) => b[1] - a[1]), total, n: sales.length };
}
function summaryText(bot, label, r) {
  const lines = r.rows.map(([name, n]) => `${esc(name)}: <b>${n}</b> ${n === 1 ? "pessoa" : "pessoas"}`);
  return [
    `\u{1F4CA} <b>RESUMO DO DIA ${label}</b>`,
    `\u{1F916} @${esc(bot.username ?? bot.name)}`,
    "",
    ...lines.length ? lines : ["Nenhuma venda nesse dia."],
    "",
    `\u{1F9FE} <b>Vendas:</b> ${r.n}`,
    `\u{1F4B0} <b>Faturamento:</b> ${brl(r.total)}`
  ].join("\n");
}
async function dailySummary(now = /* @__PURE__ */ new Date()) {
  const hour = Number(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false })) % 24;
  if (hour >= 6) return 0;
  const y = yesterdaySP(now);
  const { data: bots } = await db.from("bots").select("*").eq("mode", "ativo").not("default_flow_id", "is", null);
  let sent = 0;
  for (const bot of bots ?? []) {
    try {
      const chat = await notifyChat(bot);
      if (!chat) continue;
      const { data: first2 } = await db.rpc("rate_ok", { _key: `resumo:${bot.id}:${y.day}`, _max: 1, _secs: 3 * 86400 });
      if (first2 === false) continue;
      const { data } = await db.from("payments").select("amount,kind,offer_id,extra_offer_ids").eq("bot_id", bot.id).eq("status", "pago").eq("is_test", false).gte("paid_at", y.start).lt("paid_at", y.end).limit(5e3);
      const sales = data ?? [];
      const ids = [...new Set(sales.flatMap((s) => [s.offer_id, ...s.extra_offer_ids ?? []]).filter(Boolean))];
      const { data: offs } = ids.length ? await db.from("offers").select("id,name").in("id", ids) : { data: [] };
      const names = new Map((offs ?? []).map((o) => [o.id, o.name]));
      await tg(await botToken(bot), "sendMessage", { chat_id: chat, parse_mode: "HTML", text: summaryText(bot, y.label, summarize(sales, names)) });
      sent++;
    } catch (e) {
      console.error("resumo do dia", bot.id, e.message);
    }
  }
  return sent;
}

// supabase/functions/telegram/reply.ts
var wait2 = (ms) => new Promise((r) => setTimeout(r, ms));
async function sendReply(token2, lead, replies) {
  const r = replies[lead.id], msgs = (r?.msgs ?? []).filter((t) => t?.trim());
  if (!msgs.length) throw new Error("sem resposta escrita para esta pessoa");
  for (const [i, text] of msgs.entries()) {
    const last = i === msgs.length - 1;
    const kb = last && r.button ? { reply_markup: { inline_keyboard: [[{ text: r.button.text.slice(0, 64), callback_data: r.button.data }]] } } : {};
    await tg(token2, "sendMessage", { chat_id: lead.chat_id, text, parse_mode: "HTML", ...kb });
    if (last) break;
    await logMessage(lead.workspace_id, lead.id, "out", text, "painel", void 0, /* @__PURE__ */ new Date()).catch(() => void 0);
    await tg(token2, "sendChatAction", { chat_id: lead.chat_id, action: "typing" }).catch(() => {
    });
    await wait2(2500);
  }
  return msgs[msgs.length - 1];
}

// supabase/functions/telegram/remarketing.ts
var BATCH = 150;
var pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function startDue() {
  const { error } = await db.rpc("tg_campaign_repeat_run");
  if (error) console.error("repeti\xE7\xE3o", error.message);
  const { data } = await db.from("remarketing_campaigns").select("id").eq("status", "agendado").or(`scheduled_at.is.null,scheduled_at.lte.${(/* @__PURE__ */ new Date()).toISOString()}`).limit(20);
  for (const c of data ?? []) await db.rpc("tg_campaign_fill", { _campaign: c.id });
}
async function sendOne(c, ctx, lead) {
  const m = c.message ?? {};
  if (m.replies) return await sendReply(ctx.token, lead, m.replies);
  const combo = comboOf(c);
  if (combo) return await sendPromo(ctx.token, lead.chat_id, c, combo, lead.first_name ?? "");
  if (m.access) return await sendAccess(ctx.token, lead, c);
  if (m.last_pix) return await sendLastPix(ctx.bot, ctx.token, lead, c);
  if (m.media?.length) await sendMedia(ctx.token, lead.chat_id, m.media);
  const text = fill(m.text || "Oi {nome}! Tenho uma condi\xE7\xE3o especial para voc\xEA:", { nome: esc(lead.first_name ?? "") });
  if (m.show_plans !== false) {
    return await sendPlans(ctx.bot, ctx.flow, ctx.token, lead.chat_id, text, { pct: clampPct(m.discount), cb: (i) => `rmk:${c.id}:${i}` });
  }
  await tg(ctx.token, "sendMessage", { chat_id: lead.chat_id, text, parse_mode: "HTML" });
  return text;
}
var CLAIM = 10;
var SLOW = /too many requests|retry after/i;
async function deliverOne(c, ctx, leadId) {
  let status2 = "falhou";
  try {
    const { data: lead } = await db.from("bot_leads").select("id,workspace_id,first_name,chat_id,is_blocked").eq("id", leadId).maybeSingle();
    if (!lead || lead.is_blocked) status2 = lead ? "bloqueado" : "falhou";
    else {
      const text = await sendOne(c, ctx, lead);
      status2 = "enviado";
      await logMessage(lead.workspace_id, lead.id, "out", text, c.message?.replies ? "painel" : "remarketing").catch(() => void 0);
    }
  } catch (e) {
    if (SLOW.test(e.message)) return null;
    console.error("remarketing envio", e.message);
    if (/blocked|deactivated|chat not found/i.test(e.message)) {
      status2 = "bloqueado";
      await db.from("bot_leads").update({ is_blocked: true }).eq("id", leadId);
    }
  }
  await db.from("remarketing_sends").update({ status: status2, sent_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("campaign_id", c.id).eq("lead_id", leadId).eq("status", "enviando");
  return status2 === "enviado" ? 1 : 0;
}
async function deliverMany(c, ctx, ids, sent) {
  for (let i = 0; i < ids.length; i++) {
    const n = await deliverOne(c, ctx, ids[i]);
    if (n === null) {
      await db.from("remarketing_sends").update({ status: "pendente" }).eq("campaign_id", c.id).in("lead_id", ids.slice(i)).eq("status", "enviando");
      return false;
    }
    if (n) sent();
    await pause(40);
  }
  return true;
}
async function closeOrCount(id) {
  const count = async (st) => (await db.from("remarketing_sends").select("lead_id", { count: "exact", head: true }).eq("campaign_id", id).in("status", st)).count;
  const left = await count(["pendente", "enviando"]);
  await db.from("remarketing_campaigns").update({ sent_count: await count(["enviado", "convertido"]) ?? 0 }).eq("id", id);
  if (left === 0) await db.from("remarketing_campaigns").update({ status: "concluido", finished_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", id).eq("status", "enviando");
}
async function runCampaigns() {
  await startDue();
  const { data: camps } = await db.from("remarketing_campaigns").select("*").eq("status", "enviando").order("started_at").limit(10);
  const over = (c) => {
    const k = comboOf(c);
    return !!k && promoOver(k);
  };
  const until = Date.now() + 45e3;
  let budget = BATCH, sent = 0;
  for (const c of (camps ?? []).map(withVariant)) {
    if (budget <= 0 || Date.now() > until) break;
    const bot = await loadBot(c.bot_id);
    const token2 = bot ? await botToken(bot).catch(() => "") : "";
    if (!bot || !token2) {
      await db.from("remarketing_campaigns").update({ status: "pausado" }).eq("id", c.id);
      continue;
    }
    const ctx = { bot, token: token2, flow: await loadFlow(bot) };
    while (budget > 0 && Date.now() < until && !over(c)) {
      const { data: ids, error } = await db.rpc("tg_campaign_claim", { _campaign: c.id, _n: Math.min(CLAIM, budget) });
      if (error) {
        console.error("remarketing", error.message);
        break;
      }
      if (!ids?.length) break;
      budget -= ids.length;
      if (!await deliverMany(c, ctx, ids, () => {
        sent++;
      })) break;
    }
    await closeOrCount(c.id);
    if (over(c)) await db.from("remarketing_campaigns").update({ status: "concluido", finished_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", c.id).eq("status", "enviando");
  }
  return sent;
}
async function runGroupPosts() {
  const { data: due } = await db.from("group_posts").select("id").eq("status", "agendado").lte("scheduled_at", (/* @__PURE__ */ new Date()).toISOString()).limit(30);
  if (!due?.length) return 0;
  const { data: posts } = await db.from("group_posts").update({ status: "enviando" }).in("id", due.map((d) => d.id)).eq("status", "agendado").select("*, vip_groups!inner(chat_id,bot_id)");
  let sent = 0;
  for (const p of posts ?? []) {
    try {
      const bot = await loadBot(p.vip_groups.bot_id);
      if (!bot) throw new Error("Rob\xF4 n\xE3o encontrado.");
      const token2 = await botToken(bot);
      const chat = p.vip_groups.chat_id;
      if (p.media?.length) await sendMedia(token2, chat, p.media);
      const buttons = (p.buttons ?? []).filter((b) => b?.text && /^https?:\/\//.test(b.url)).map((b) => [{ text: b.text, url: b.url }]);
      let msgId = null;
      if (p.text) {
        const r = await tg(token2, "sendMessage", { chat_id: chat, text: p.text, parse_mode: "HTML", ...buttons.length ? { reply_markup: { inline_keyboard: buttons } } : {} });
        msgId = r.message_id;
      }
      if (p.pin && msgId) await tg(token2, "pinChatMessage", { chat_id: chat, message_id: msgId, disable_notification: true }).catch(() => {
      });
      await db.from("group_posts").update({ status: "enviado", sent_at: (/* @__PURE__ */ new Date()).toISOString(), error: null }).eq("id", p.id);
      sent++;
    } catch (e) {
      await db.from("group_posts").update({ status: "erro", error: e.message.slice(0, 300) }).eq("id", p.id);
    }
  }
  return sent;
}

// supabase/functions/telegram/reconcile.ts
var MIN2 = 6e4;
var AGES = /* @__PURE__ */ new Set([5, 15, 30, 60, 180, 720, 1380]);
async function reconcilePix() {
  const now = Date.now(), end = now + 2e4;
  const out2 = { conferidos: 0, recuperados: 0, falhas: 0 };
  const { data, error } = await db.from("payments").select("*").eq("status", "gerado").not("external_id", "is", null).not("is_test", "is", true).gte("created_at", new Date(now - 24 * 60 * MIN2).toISOString()).lte("created_at", new Date(now - 4 * MIN2).toISOString()).order("created_at", { ascending: false }).limit(500);
  if (error) {
    console.error("confer\xEAncia de pix", error.message);
    return out2;
  }
  const list = (data ?? []).filter((p) => AGES.has(Math.floor((now - Date.parse(p.created_at)) / MIN2)));
  for (let i = 0; i < list.length && Date.now() < end; i += 5) {
    await Promise.all(list.slice(i, i + 5).map(async (p) => {
      try {
        out2.conferidos++;
        if (await confirmAndDeliver(p, { resend: false }) !== "liberado") return;
        out2.recuperados++;
        console.warn("pix recuperado sem aviso do gateway", p.id);
      } catch (e) {
        out2.falhas++;
        console.error("confer\xEAncia de pix", p.id, e.message);
      }
    }));
  }
  return out2;
}

// supabase/functions/telegram/gwauto.ts
var H = 36e5;
var iso = (ms) => new Date(ms).toISOString();
async function change(bot, values, to, note) {
  let q = db.from("bots").update({ ...values, gw_since: iso(Date.now()) }).eq("id", bot.id).eq("gw_mode", bot.gw_mode ?? "auto");
  q = bot.gw_until ? q.eq("gw_until", bot.gw_until) : q.is("gw_until", null);
  const { data } = await q.select("id");
  if (!data?.length) return false;
  await db.from("gateway_switches").insert({ workspace_id: bot.workspace_id, bot_id: bot.id, to_gateway_id: to, note });
  await alert(bot, "Gateway trocada", note);
  return true;
}
async function whyBad(bot, g) {
  const now = Date.now();
  if ((g.fail_count ?? 0) >= 3 && g.last_error_at && now - Date.parse(g.last_error_at) < 10 * 6e4) return `${g.fail_count} erros seguidos ao gerar o PIX`;
  const since2 = bot.gw_since ? Date.parse(bot.gw_since) : 0;
  if (now - since2 < HOLD_H * H) return null;
  const { data, error } = await db.from("payments").select("lead_id,status,bot_leads!inner(is_test)").eq("bot_id", bot.id).eq("gateway_id", g.id).not("is_test", "is", true).neq("kind", "cobranca_teste").not("bot_leads.is_test", "is", true).gte("created_at", iso(Math.max(since2, now - 24 * H))).lte("created_at", iso(now - MIN_AGE_MIN * 6e4)).order("created_at", { ascending: false }).limit(60);
  if (error) {
    console.error("aprova\xE7\xE3o", error.message);
    return null;
  }
  return badApproval(byPerson((data ?? []).map((p) => ({ lead_id: p.lead_id, paid: p.status === "pago" }))));
}
async function step(bot) {
  const now = Date.now(), flow = await loadFlow(bot);
  const list = await selectedForBot(bot, flow);
  if (bot.gw_until && Date.parse(bot.gw_until) <= now) {
    const back = list.find((g) => g.id === principalOf(bot, flow));
    return await change(bot, { gw_mode: "auto", gw_until: null }, back?.id ?? null, `Voltou para a ${back?.name ?? "principal"}, como combinado.`);
  }
  if ((bot.gw_mode ?? "auto") !== "auto" || list.length < 2) return false;
  const [cur, other] = list;
  const why = await whyBad(bot, cur);
  if (!why || (other.fail_count ?? 0) >= 3 && Date.now() - Date.parse(other.last_error_at ?? "0") < 10 * 6e4) return false;
  const until = onBackup(bot) ? null : iso(now + BACK_H * H);
  return await change(bot, { gw_until: until }, other.id, `Saiu da ${cur.name} e foi para a ${other.name}: ${why}.`);
}
async function runGatewayAuto() {
  const { data } = await db.from("bots").select("*").eq("mode", "ativo").not("backup_gateway_id", "is", null);
  let n = 0;
  for (const bot of data ?? []) {
    try {
      if (await step(bot)) n++;
    } catch (e) {
      console.error("troca de gateway", e.message);
    }
  }
  return n;
}

// supabase/functions/telegram/cron.ts
async function runDeletes() {
  const { data } = await db.from("tg_scheduled_deletes").select("id,bot_id,chat_id,message_ids").eq("done", false).lte("due_at", (/* @__PURE__ */ new Date()).toISOString()).limit(100);
  let n = 0;
  for (const r of data ?? []) {
    const bot = await loadBot(r.bot_id);
    const token2 = bot ? await botToken(bot).catch(() => "") : "";
    if (token2) await tg(token2, "deleteMessages", { chat_id: r.chat_id, message_ids: r.message_ids }).then(() => n++, (e) => console.error("apagar", e.message));
    await db.from("tg_scheduled_deletes").update({ done: true }).eq("id", r.id);
  }
  return n;
}
var DAY = 864e5;
var DEFAULT_RENEW = "\u23F0 {nome}, seu acesso ao <b>{plano}</b> vence em {dias} dia(s) ({data_expiracao}). Renove agora para n\xE3o perder:";
var DEFAULT_TODAY = "\u23F0 {nome}, seu acesso ao <b>{plano}</b> vence hoje. Renove agora para n\xE3o perder:";
var DEFAULT_EXPIRED = "Seu acesso ao <b>{plano}</b> venceu. Quando quiser voltar, \xE9 s\xF3 escolher um plano:";
var ctxCache = /* @__PURE__ */ new Map();
async function ctxOf(botId) {
  if (!botId) return null;
  if (ctxCache.has(botId)) return ctxCache.get(botId) ?? null;
  const bot = await loadBot(botId);
  const ctx = bot ? { bot, token: await botToken(bot).catch(() => ""), flow: await loadFlow(bot) } : null;
  ctxCache.set(botId, ctx && ctx.token ? ctx : null);
  return ctxCache.get(botId) ?? null;
}
var dmy = (iso2) => new Date(iso2).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
var daysLeft = (iso2) => Math.max(0, Math.ceil((new Date(iso2).getTime() - Date.now()) / DAY));
async function leadOf2(id) {
  const { data } = await db.from("bot_leads").select("id,workspace_id,first_name,chat_id,telegram_user_id,is_blocked").eq("id", id).maybeSingle();
  return data;
}
async function botOfPayment(paymentId) {
  if (!paymentId) return null;
  const { data } = await db.from("payments").select("bot_id").eq("id", paymentId).maybeSingle();
  return data?.bot_id ?? null;
}
async function offerName(id) {
  if (!id) return "seu plano";
  const { data } = await db.from("offers").select("name").eq("id", id).maybeSingle();
  return data?.name ?? "seu plano";
}
async function notices() {
  const horizon = new Date(Date.now() + 15 * DAY).toISOString();
  const { data } = await db.from("subscriptions").select("id,lead_id,payment_id,offer_id,vip_group_id,ends_at,notices").eq("status", "ativa").not("ends_at", "is", null).lte("ends_at", horizon).gt("ends_at", (/* @__PURE__ */ new Date()).toISOString()).limit(300);
  const done = /* @__PURE__ */ new Set();
  let sent = 0;
  for (const s of data ?? []) {
    const key2 = `${s.lead_id}:${s.payment_id}`;
    if (done.has(key2)) continue;
    const ctx = await ctxOf(await botOfPayment(s.payment_id));
    if (!ctx) continue;
    const days = (ctx.flow?.settings.renew_days ?? [3, 1, 0]).map(Number);
    const left = daysLeft(s.ends_at);
    if (!days.includes(left) || (s.notices ?? []).includes(left)) continue;
    done.add(key2);
    const lead = await leadOf2(s.lead_id);
    if (!lead || lead.is_blocked) continue;
    const vars2 = { nome: esc(lead.first_name ?? ""), plano: esc(await offerName(s.offer_id)), dias: String(left), data_expiracao: dmy(s.ends_at) };
    const tpl = left === 0 ? DEFAULT_TODAY : ctx.flow?.settings.renew_text || DEFAULT_RENEW;
    try {
      if (ctx.flow?.settings.renew_media?.length) await sendMedia(ctx.token, lead.chat_id, ctx.flow.settings.renew_media).catch(() => {
      });
      const text = await sendPlans(ctx.bot, ctx.flow, ctx.token, lead.chat_id, fill(tpl, vars2), { pct: clampPct(ctx.flow?.settings.renew_discount), cb: (_i, o) => `renew:${o.id}` });
      await logMessage(lead.workspace_id, lead.id, "out", text, "renovacao");
      sent++;
    } catch (e) {
      console.error("aviso", e.message);
    }
    const { data: same2 } = await db.from("subscriptions").select("id,notices").eq("lead_id", s.lead_id).eq("payment_id", s.payment_id);
    for (const x of same2 ?? []) await db.from("subscriptions").update({ notices: [...x.notices ?? [], left], warned_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", x.id);
  }
  return sent;
}
async function expire() {
  const { data } = await db.from("subscriptions").select("id,lead_id,payment_id,offer_id,vip_group_id,ends_at,notices").eq("status", "ativa").not("ends_at", "is", null).lte("ends_at", (/* @__PURE__ */ new Date()).toISOString()).limit(200);
  const told = /* @__PURE__ */ new Set();
  let removed = 0;
  for (const s of data ?? []) {
    const ctx = await ctxOf(await botOfPayment(s.payment_id));
    const lead = await leadOf2(s.lead_id);
    const kick = ctx?.flow?.settings.kick_on_expire !== false && ctx?.flow?.settings.expire_action !== "manter";
    let status2 = "expirada";
    if (ctx && lead && kick) {
      const { data: g } = await db.from("vip_groups").select("chat_id").eq("id", s.vip_group_id).maybeSingle();
      try {
        await tg(ctx.token, "banChatMember", { chat_id: g?.chat_id, user_id: lead.telegram_user_id });
        await tg(ctx.token, "unbanChatMember", { chat_id: g?.chat_id, user_id: lead.telegram_user_id, only_if_banned: true });
        status2 = "removido";
        removed++;
      } catch (e) {
        console.error("remover", e.message);
      }
    }
    await db.from("subscriptions").update({ status: status2, removed_at: status2 === "removido" ? (/* @__PURE__ */ new Date()).toISOString() : null }).eq("id", s.id);
    if (ctx && lead) {
      await db.from("bot_events").insert({ workspace_id: lead.workspace_id, bot_id: ctx.bot.id, lead_id: lead.id, type: "vip_removido", offer_id: s.offer_id });
      const key2 = `${s.lead_id}:${s.payment_id}`;
      if (!told.has(key2) && !lead.is_blocked) {
        told.add(key2);
        const vars2 = { nome: esc(lead.first_name ?? ""), plano: esc(await offerName(s.offer_id)) };
        try {
          const text = await sendPlans(ctx.bot, ctx.flow, ctx.token, lead.chat_id, fill(ctx.flow?.settings.expire_text || DEFAULT_EXPIRED, vars2), { pct: clampPct(ctx.flow?.settings.renew_discount), cb: (_i, o) => `renew:${o.id}` });
          await logMessage(lead.workspace_id, lead.id, "out", text, "expirou");
        } catch (e) {
          console.error("expirou", e.message);
        }
      }
    }
  }
  return removed;
}
async function stalePix() {
  const { data } = await db.from("payments").update({ status: "expirado", updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("status", "gerado").lt("created_at", new Date(Date.now() - DAY).toISOString()).select("id");
  return data?.length ?? 0;
}
async function handleCron(req) {
  const { data: secret } = await db.rpc("tg_cron_secret");
  if (!secret || !sameText(req.headers.get("x-cron-secret") ?? "", String(secret))) return new Response("n\xE3o autorizado", { status: 401 });
  ctxCache.clear();
  const tenth = (/* @__PURE__ */ new Date()).getUTCMinutes() % 10 === 0 || req.headers.get("x-cron-all") === "1";
  const out2 = { pix_conferidos: await reconcilePix(), gateways_trocadas: await runGatewayAuto(), segundo_codigo: await runRescue(), etapas: await runQueue(), posts: await runGroupPosts(), webhooks: await runWebhooks(), apagadas: await runDeletes(), quadro: await runBoardQueue(), cache: await runMediaCache(), remarketing: await runCampaigns(), membros: await runMembers(), ...tenth ? { avisos: await notices(), removidos: await expire(), pix_expirados: await stalePix(), resumo_dia: await dailySummary() } : {} };
  return new Response(JSON.stringify(out2), { headers: { "Content-Type": "application/json" } });
}

// supabase/functions/telegram/cxpix.ts
var QRCode2 = QRCode;
var PLANS = ["1m", "3m", "6m"];
var json = (b, status2 = 200) => new Response(JSON.stringify(b), { status: status2, headers: { "Content-Type": "application/json" } });
function same(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
async function workspaceOf(req) {
  const got = req.headers.get("x-bot-secret") ?? "";
  if (got.length < 32) return null;
  const { data } = await db.rpc("conexoes_secrets");
  let ws = null;
  for (const r of data ?? []) if (same(got, r.secret)) ws = r.workspace_id;
  return ws;
}
async function qr(code) {
  if (!code) return null;
  const png = await QRCode2.toBuffer(code, { type: "png", width: 480, margin: 2 });
  let s = "";
  for (const b of png) s += String.fromCharCode(b);
  return btoa(s);
}
var out = async (p, days, plan, reused) => ({
  payment_id: p.id,
  pix_code: p.pix_code,
  qr_png_base64: await qr(p.pix_code),
  amount_cents: Math.round(Number(p.amount) * 100),
  plan,
  days,
  expires_at: p.expires_at ?? new Date(new Date(p.created_at).getTime() + 30 * 6e4).toISOString(),
  reused
});
async function create(ws, b) {
  const plan = String(b.plan ?? ""), tid = Number(b.telegram_id);
  if (!PLANS.includes(plan) || !Number.isInteger(tid) || tid <= 0) return json({ error: "plano ou telegram_id inv\xE1lido" }, 400);
  const { data: cfg } = await db.from("conexoes_config").select("plans,gateway_ids").eq("workspace_id", ws).maybeSingle();
  const offerId = cfg?.plans?.[plan];
  const { data: offer } = offerId ? await db.from("offers").select("id,name,price,access_days,active").eq("id", offerId).maybeSingle() : { data: null };
  if (!offer?.active) return json({ error: "plano_indisponivel", message: "Este plano n\xE3o est\xE1 dispon\xEDvel no momento." }, 404);
  const days = Number(offer.access_days ?? 30);
  const since2 = new Date(Date.now() - 20 * 6e4).toISOString();
  const { data: recent } = await db.from("payments").select("*").eq("workspace_id", ws).eq("kind", CX_KIND).eq("offer_id", offer.id).eq("cx_target", tid).eq("status", "gerado").is("bot_id", null).gte("created_at", since2).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (recent?.pix_code) return json(await out(recent, days, plan, true));
  const list = await candidatesOnly(ws, cfg?.gateway_ids ?? []);
  if (!list.length) return json({ error: "indisponivel", message: "Pagamento indispon\xEDvel no momento, tente mais tarde." }, 503);
  const id = crypto.randomUUID();
  const { gateway, charge, tried } = await chargeWithFallback(list, {
    amount: Number(offer.price),
    description: String(offer.name).slice(0, 255),
    magicId: id,
    webhookFor: (g) => `${SUPABASE_URL}/functions/v1/telegram/pay/${g.id}`,
    payerName: typeof b.payer_name === "string" ? b.payer_name.slice(0, 60) : void 0
  });
  const { data: p, error } = await db.from("payments").insert({
    id,
    workspace_id: ws,
    bot_id: null,
    lead_id: null,
    offer_id: offer.id,
    gateway_id: gateway.id,
    kind: CX_KIND,
    cx_target: tid,
    external_id: charge.externalId,
    amount: Number(offer.price),
    pix_code: charge.code,
    qr_sent: !!charge.code,
    raw: { gateway: charge.raw, ...tried.length ? { fallback_de: tried } : {}, payer_id: Number(b.payer_id) || null }
  }).select("*").single();
  if (error) return json({ error: error.message }, 500);
  return json(await out(p, days, plan, false));
}
async function status(ws, b) {
  const { data: p } = await db.from("payments").select("*").eq("workspace_id", ws).eq("kind", CX_KIND).eq("id", String(b.payment_id ?? "")).maybeSingle();
  if (!p) return json({ error: "pagamento n\xE3o encontrado" }, 404);
  if (p.status === "gerado") {
    const r = await confirmAndDeliver(p, { resend: false }).catch(() => "aguardando");
    return json({ status: r === "aguardando" ? "gerado" : "pago", paid: r !== "aguardando" });
  }
  return json({ status: p.status, paid: p.status === "pago" });
}
async function handleCx(req) {
  const ws = await workspaceOf(req);
  if (!ws) return json({ error: "n\xE3o autorizado" }, 401);
  const { data: ok2 } = await db.rpc("rate_ok", { _key: `cx:${ws}`, _max: 120, _secs: 60 });
  if (ok2 === false) return json({ error: "muitos pedidos" }, 429);
  const b = await req.json().catch(() => ({}));
  if (b.action === "create") return await create(ws, b);
  if (b.action === "status") return await status(ws, b);
  return json({ error: "a\xE7\xE3o desconhecida" }, 400);
}

// supabase/functions/telegram/index.ts
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(req) });
  if (req.method !== "POST") return new Response("ok");
  const parts = new URL(req.url).pathname.split("/").filter(Boolean);
  const i = parts.indexOf("telegram");
  const [route2, id] = parts.slice(i + 1);
  const uuid = /^[0-9a-f-]{36}$/i.test(id ?? "");
  if (route2 === "pay") {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sem-ip";
    const { data: ok2 } = await db.rpc("rate_ok", { _key: `pay:${ip}`, _max: 120, _secs: 60 });
    if (ok2 === false) return new Response("muitos pedidos", { status: 429 });
  }
  try {
    if (route2 === "tg" && uuid) return await handleTelegram(req, id);
    if (route2 === "pay" && uuid) return await handlePay(req, id);
    if (route2 === "admin") return await handleAdmin(req);
    if (route2 === "cron") return await handleCron(req);
    if (route2 === "cx") return await handleCx(req);
  } catch (e) {
    console.error(route2, e.message);
    return new Response("erro", { status: 500 });
  }
  return new Response("rota desconhecida", { status: 404 });
});
