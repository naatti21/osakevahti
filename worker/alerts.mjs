// Price alerts: checks followed listings on a timer and sends a push message when
// a level is reached. It never trades, and holdings or amounts are never sent here.
import { chartInstrumentData, listingSymbol } from "./instrument-data.mjs";
import { createVapidKeys, fromBase64Url, sendPush } from "./webpush.mjs";

const MINUTE = 60000, DAY = 86400000;
const CHECK_EVERY = 5 * MINUTE;
const FRESH = 45 * MINUTE;          // an older price is yesterday's news, not an alert
const MAX_DEVICES = 5;
const MAX_SYMBOLS = 30;             // all devices together: one check may make 50 requests
const MAX_MESSAGES = 3;             // per device and check; more companies become one summary
const FAILED_CHECKS = 9;            // about 45 minutes without a single price
const LOG_LENGTH = 20;
const VAPID_SUBJECT = "https://naatti21.github.io/osakevahti/";
const ORIGINS = ["https://osakevahti-alpha-naatti21.pages.dev", "https://naatti21.github.io"];
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

const positive = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;
const decimals = (x, digits) => x.toLocaleString("fi-FI", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const money = (x, currency) => `${decimals(x, x < 1 ? 4 : 2)} ${currency}`;
const clock = (ms) => new Date(ms).toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Helsinki" });

// Weekdays 07:00-21:20 UTC covers Helsinki and New York in summer and winter time.
export function nextCheck(now) {
  let at = (Math.floor(now / CHECK_EVERY) + 1) * CHECK_EVERY;
  for (;;) {
    const midnight = Math.floor(at / DAY) * DAY, weekday = new Date(at).getUTCDay();
    const open = midnight + 7 * 60 * MINUTE, close = midnight + (21 * 60 + 20) * MINUTE;
    if (weekday !== 0 && weekday !== 6) {
      if (at < open) return open;
      if (at <= close) return at;
    }
    at = midnight + DAY;
  }
}

// `state` holds what has already been told. Each reason carries the change that marks
// it as told, so a message that could not be delivered is tried again.
export function evaluate(item, data, state = {}, now = Date.now()) {
  const next = { ...state }, reasons = [];
  const quote = data?.quote?.status === "ok" ? data.quote.value : null;
  if (!quote || now - quote.observedAt > FRESH) return { state: next, reasons };
  const { price, currency, changePct, observedAt } = quote;

  const limit = (key, reached, rearmed, text) => {
    if (!positive(item[key])) return void delete next[key];
    if (next[key] === item[key] && rearmed(item[key])) delete next[key];
    if (reached(item[key]) && next[key] !== item[key])
      reasons.push({ text: `${text} ${money(item[key], currency)}.`, mark: { [key]: item[key] } });
  };
  limit("above", (x) => price >= x, (x) => price < x * 0.99, "Nousi ylärajaasi");
  limit("below", (x) => price <= x, (x) => price > x * 1.01, "Laski alarajaasi");

  const risk = item.auto && data.risk?.status === "ok" ? data.risk : null;
  if (risk && positive(risk.atr14)) {
    const usual = (risk.atr14 / price) * 100;
    if (typeof changePct === "number") {
      const step = Math.max(3, usual * 1.5), size = Math.floor(Math.abs(changePct) / step);
      const move = { day: new Date(observedAt).toISOString().slice(0, 10), up: changePct > 0, size };
      const told = state.move?.day === move.day && state.move.up === move.up ? state.move.size : 0;
      if (size > told) reasons.push({
        text: `${move.up ? "Noussut" : "Laskenut"} tänään ${decimals(Math.abs(changePct), 1)} %. Tavallinen päivävaihtelu on ${decimals(usual, 1)} %.`,
        mark: { move },
      });
    }
    const level = Math.max(risk.high20, price) - 2.5 * risk.atr14;
    if (level > 0) {
      // A level that was already broken when the watch began is not news.
      if (state.broken === undefined) next.broken = price < level;
      else if (state.broken && price > level * 1.01) next.broken = false;
      else if (!state.broken && price < level) reasons.push({ text: `Alitti suojatason ${money(level, currency)}.`, mark: { broken: true } });
    }
  }
  return { state: next, reasons };
}

export function composeMessages(found) {
  if (found.length > MAX_MESSAGES) return [{
    title: `${found.length} osaketta ylitti rajan`,
    body: found.map((x) => `${x.name}${typeof x.changePct === "number" ? ` ${x.changePct > 0 ? "+" : "−"}${decimals(Math.abs(x.changePct), 1)} %` : ""}`).join(", "),
    tag: "osakevahti-summary", covers: found,
  }];
  return found.map((x) => ({
    title: x.name,
    body: [...x.reasons.map((r) => r.text), `Kurssi ${money(x.price, x.currency)} klo ${clock(x.observedAt)}.`].join(" "),
    tag: "osakevahti-" + x.symbol, covers: [x],
  }));
}

export function readRegistration(body) {
  if (!/^[a-f0-9]{64}$/.test(body?.id || "")) return null;
  let endpoint, keys;
  try {
    endpoint = new URL(body.subscription.endpoint);
    keys = { p256dh: String(body.subscription.keys.p256dh), auth: String(body.subscription.keys.auth) };
    if (fromBase64Url(keys.p256dh).length !== 65 || fromBase64Url(keys.auth).length !== 16) return null;
  } catch { return null; }
  // Only the browsers' own push services, so this cannot be used to call other sites.
  if (endpoint.protocol !== "https:" || endpoint.port || !PUSH_HOSTS.test(endpoint.hostname)) return null;
  if (!Array.isArray(body.items) || body.items.length > MAX_SYMBOLS) return null;
  const items = new Map();
  for (const x of body.items) {
    const symbol = listingSymbol(x?.symbol);
    if (!symbol) return null;
    for (const key of ["above", "below"]) if (x[key] != null && !positive(x[key])) return null;
    items.set(symbol, {
      symbol, name: String(x.name || symbol).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 80) || symbol,
      above: x.above ?? null, below: x.below ?? null, auto: x.auto !== false,
    });
  }
  return { id: body.id, subscription: { endpoint: endpoint.href, keys }, items: [...items.values()] };
}

async function readListing(symbol) {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=6mo&interval=1d&includePrePost=false`,
      { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 Osakevahti/1.0", Accept: "application/json" } });
    if (!response.ok) { await response.body?.cancel(); return null; }
    return chartInstrumentData(symbol, await response.json());
  } catch { return null; }
}

// One Durable Object for this personal app. "d:" keys are written only by requests and
// "s:" keys only by checks, so a save during a check cannot be overwritten.
export class AlertBox {
  constructor(ctx) {
    this.ctx = ctx;
    this.storage = ctx.storage;
    ctx.blockConcurrencyWhile(async () => {
      this.vapid = await this.storage.get("vapid");
      if (!this.vapid) {
        this.vapid = await createVapidKeys();
        await this.storage.put("vapid", this.vapid);
      }
    });
  }

  async devices() {
    return [...(await this.storage.list({ prefix: "d:" })).values()];
  }

  async drop(id) {
    await this.storage.delete(["d:" + id, "s:" + id]);
    if (!(await this.devices()).length) await this.storage.deleteAlarm();
  }

  async status(id) {
    const device = await this.storage.get("d:" + id);
    if (!device) return { version: 1, registered: false };
    const seen = (await this.storage.get("s:" + id)) || {};
    return {
      version: 1, registered: true, items: device.items, last: seen.last || {}, log: seen.log || [],
      checkedAt: seen.checkedAt || null, failedChecks: seen.failedChecks || 0, nextCheckAt: await this.storage.getAlarm(),
    };
  }

  async fetch(request) {
    const action = new URL(request.url).pathname.split("/")[2];
    if (action === "key") return Response.json({ version: 1, publicKey: this.vapid.publicKey });
    const body = await request.json();

    if (action === "save") {
      const device = readRegistration(body);
      if (!device) return Response.json({ error: "invalid-registration" }, { status: 400 });
      const others = (await this.devices()).filter((x) => x.id !== device.id);
      // The same browser with a new id replaces its old entry.
      const replaced = others.filter((x) => x.subscription.endpoint === device.subscription.endpoint);
      const kept = others.filter((x) => !replaced.includes(x));
      if (kept.length >= MAX_DEVICES) return Response.json({ error: "too-many-devices" }, { status: 409 });
      if (new Set([...kept, device].flatMap((x) => x.items.map((i) => i.symbol))).size > MAX_SYMBOLS)
        return Response.json({ error: "too-many-symbols" }, { status: 409 });
      for (const x of replaced) await this.storage.delete(["d:" + x.id, "s:" + x.id]);
      const before = await this.storage.get("d:" + device.id);
      await this.storage.put("d:" + device.id, device);
      if (JSON.stringify(before?.items) !== JSON.stringify(device.items)) await this.storage.setAlarm(Date.now() + 1000);
      else if (!(await this.storage.getAlarm())) await this.storage.setAlarm(nextCheck(Date.now()));
      return Response.json(await this.status(device.id));
    }

    const id = /^[a-f0-9]{64}$/.test(body?.id || "") ? body.id : "";
    if (action === "status") return Response.json(await this.status(id));
    if (action === "remove") {
      if (id) await this.drop(id);
      return Response.json({ version: 1, registered: false });
    }
    if (action === "test") {
      const device = await this.storage.get("d:" + id);
      if (!device) return Response.json({ error: "not-registered" }, { status: 404 });
      const result = await sendPush(device.subscription, {
        title: "Osakevahti", body: "Hälytykset toimivat tällä laitteella.", tag: "osakevahti-test",
      }, this.vapid, VAPID_SUBJECT);
      if (result === "gone") await this.drop(id);
      return Response.json({ version: 1, result });
    }
    return Response.json({ error: "not-found" }, { status: 404 });
  }

  async alarm() {
    // Booked first: an error below must not end the checks.
    await this.storage.setAlarm(nextCheck(Date.now()));
    const devices = await this.devices();
    if (!devices.length) return void await this.storage.deleteAlarm();
    const symbols = [...new Set(devices.flatMap((x) => x.items.map((i) => i.symbol)))];
    const listings = new Map();
    for (let i = 0; i < symbols.length; i += 5)
      await Promise.all(symbols.slice(i, i + 5).map(async (s) => listings.set(s, await readListing(s))));
    for (const device of devices) await this.checkDevice(device, listings);
  }

  async checkDevice(device, listings) {
    const now = Date.now(), seen = (await this.storage.get("s:" + device.id)) || {};
    const told = {}, last = {}, found = [], log = seen.log || [];
    let priced = 0, gone = false;
    for (const item of device.items) {
      const data = listings.get(item.symbol), quote = data?.quote?.value;
      if (quote) priced++;
      last[item.symbol] = quote ? { price: quote.price, currency: quote.currency, changePct: quote.changePct, observedAt: quote.observedAt }
        : { ...seen.last?.[item.symbol], problem: data?.quote?.reason || "no-answer" };
      const { state, reasons } = evaluate(item, data, seen.told?.[item.symbol], now);
      told[item.symbol] = state;
      if (reasons.length) found.push({ ...item, ...quote, name: item.name, reasons });
    }
    let failedChecks = device.items.length && !priced ? (seen.failedChecks || 0) + 1 : 0;
    const messages = composeMessages(found);
    if (failedChecks === FAILED_CHECKS) messages.push({
      title: "Osakevahti ei saa kursseja", body: "Hälytykset eivät toimi juuri nyt. Seuraa kursseja itse, kunnes yhteys palaa.", tag: "osakevahti-health", covers: [],
    });
    for (const { covers, ...message } of messages) {
      const result = gone ? "gone" : await sendPush(device.subscription, message, this.vapid, VAPID_SUBJECT, now);
      if (result === "gone") gone = true;
      if (result !== "sent") {
        if (message.tag === "osakevahti-health") failedChecks--;
        continue;
      }
      for (const x of covers) for (const r of x.reasons) Object.assign(told[x.symbol], r.mark);
      log.unshift({ at: now, title: message.title, body: message.body });
    }
    // The browser may have been removed or renewed its subscription during the check.
    const current = await this.storage.get("d:" + device.id);
    if (!current) return;
    if (gone && current.subscription.endpoint === device.subscription.endpoint) return void await this.drop(device.id);
    await this.storage.put("s:" + device.id, { told, last, log: log.slice(0, LOG_LENGTH), checkedAt: now, failedChecks });
  }
}

export async function alertsResponse(request, env, url) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store", Vary: "Origin",
  };
  const reply = (body, status) => Response.json(body, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (!ORIGINS.includes(origin) && url.pathname !== "/alerts/key") return reply({ error: "origin-not-allowed" }, 403);
  const reading = url.pathname === "/alerts/key";
  if (request.method !== (reading ? "GET" : "POST")) return reply({ error: "Method not allowed" }, 405);
  let body;
  if (!reading) {
    body = await request.text();
    if (body.length > 20000) return reply({ error: "too-large" }, 413);
    try { JSON.parse(body); } catch { return reply({ error: "invalid-json" }, 400); }
  }
  const box = env.ALERTS.get(env.ALERTS.idFromName("alerts"));
  const answer = await box.fetch("https://alerts" + url.pathname, reading ? {} : { method: "POST", body });
  return reply(await answer.json(), answer.status);
}
