// Pure functions: one Yahoo daily chart (5 y, dividends) -> quote, risk levels and
// the same dividend / radar scores used by scripts/build-insights.mjs for
// the published lists. No storage, no network, no company list.
export const INSTRUMENT_DATA_VERSION = 1;
const DAY = 86400000;
const QUOTE_MAX_AGE = 96 * 3600000;
const SUPPORTED_TYPES = ["EQUITY", "ETF"];

export function listingSymbol(value) {
  const symbol = String(value ?? "").trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol) ? symbol : "";
}

const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const positive = (x) => isNumber(x) && x > 0;
const validTime = (ms, now) => isNumber(ms) && ms > 0 && ms <= now + 300000;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const unavailable = (reason) => ({ status: "unavailable", reason });

function deviation(xs) {
  if (xs.length < 3) return 0;
  const avg = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - avg) ** 2)));
}

function change(closes, n) {
  return (closes.at(-1) / closes.at(-n - 1) - 1) * 100;
}

function dailyChanges(closes, count) {
  const out = [];
  for (let i = Math.max(1, closes.length - count); i < closes.length; i++)
    out.push((closes[i] / closes[i - 1] - 1) * 100);
  return out;
}

function maxDrawdown(closes) {
  let peak = closes[0], worst = 0;
  for (const x of closes) {
    peak = Math.max(peak, x);
    worst = Math.min(worst, (x / peak - 1) * 100);
  }
  return worst;
}

// Yahoo returns null bars for some closed days. They carry no trade, so they are
// left out; a series with many holes or a broken time order is refused instead.
function dailyBars(result, now) {
  const times = result?.timestamp, quote = result?.indicators?.quote?.[0];
  if (!Array.isArray(times) || !Array.isArray(quote?.close) || times.length !== quote.close.length) return null;
  const bars = [];
  for (let i = 0; i < times.length; i++) {
    const time = times[i] * 1000;
    if (!validTime(time, now) || (i && times[i] <= times[i - 1])) return null;
    if (quote.close[i] == null) continue;
    if (!positive(quote.close[i])) return null;
    bars.push({
      time, close: quote.close[i],
      high: positive(quote.high?.[i]) ? quote.high[i] : null,
      low: positive(quote.low?.[i]) ? quote.low[i] : null,
      volume: isNumber(quote.volume?.[i]) ? quote.volume[i] : 0,
    });
  }
  return bars.length && bars.length >= times.length * 0.95 ? bars : null;
}

// The chart's own "previous close" is the close before the requested 5 y range,
// so the previous trading day must be read from the bars.
function previousClose(bars, observedAt, gmtoffset) {
  const day = (ms) => Math.floor((ms + (isNumber(gmtoffset) ? gmtoffset * 1000 : 0)) / DAY);
  const earlier = bars.filter((b) => day(b.time) < day(observedAt));
  const last = earlier.at(-1);
  return last && observedAt - last.time < 12 * DAY ? last.close : null;
}

function riskLevels(bars) {
  const rows = bars.filter((b) => b.high && b.low);
  if (rows.length < 60) return unavailable("too-little-history");
  const ranges = [];
  for (let i = rows.length - 14; i < rows.length; i++) {
    const { high, low } = rows[i], prev = rows[i - 1].close;
    ranges.push(Math.max(high - low, Math.abs(high - prev), Math.abs(low - prev)));
  }
  const closes = rows.map((b) => b.close), close = closes.at(-1);
  const sma20 = mean(closes.slice(-20)), sma50 = mean(closes.slice(-50));
  return {
    status: "ok", observedAt: rows.at(-1).time, atr14: mean(ranges),
    high20: Math.max(...rows.slice(-20).map((b) => b.high)),
    low20: Math.min(...rows.slice(-20).map((b) => b.low)),
    trend: close > sma20 && sma20 > sma50 ? "nousu" : close < sma20 && sma20 < sma50 ? "lasku" : "sivuttainen",
  };
}

function radarScore(bars) {
  const rows = bars.slice(-504); // two years, as in the scheduled radar
  const closes = rows.map((b) => b.close), volumes = rows.map((b) => b.volume);
  if (closes.length < 140) return unavailable("too-little-history");
  const m1 = change(closes, 21), m3 = change(closes, 63), m6 = change(closes, 126);
  const distance = (closes.at(-1) / Math.max(...closes.slice(-252)) - 1) * 100;
  const base = mean(volumes.slice(-25, -5));
  const volumeRatio = base > 0 ? mean(volumes.slice(-5)) / base : 1;
  const volatility = deviation(dailyChanges(closes, 21));
  let score = clamp((m1 + 10) / 40) * 25 + clamp((m3 + 15) / 75) * 25 + clamp((m6 + 20) / 120) * 20 +
    clamp((volumeRatio - 0.8) / 1.7) * 12 + clamp((distance + 25) / 25) * 13;
  if (mean(closes.slice(-20)) > mean(closes.slice(-60))) score += 5;
  score = clamp(score - clamp((volatility - 3) / 5) * 10, 0, 100);
  return {
    status: "ok", observedAt: rows.at(-1).time, score,
    label: score >= 80 ? "RAKETTI" : score >= 68 ? "KUUMA" : "SEURAA",
    m1, m3, m6, volume_ratio: volumeRatio, distance_high: distance, volatility,
    risk: volatility >= 5 ? "erittäin korkea" : volatility >= 3 ? "korkea" : "kohtalainen",
  };
}

const inWindow = (list, from, to) => list.filter((e) => e.date * 1000 > from && e.date * 1000 <= to);
const total = (list) => list.reduce((sum, e) => sum + e.amount, 0);

// One year of dividends, without counting the same season or two financial years at once.
// - A payment made a few days earlier than last year leaves both in 365 days: the older one is dropped.
// - When a company that has kept the same number of payments for two years adds one on top of
//   undiminished regular payments, the addition is the first part of the next year's dividend or
//   an extra dividend. It is reported apart and counts once it has been repeated.
export function yearOfDividends(list, now) {
  const sorted = [...list].sort((a, b) => a.date - b.date);
  let recent = inWindow(sorted, now - 365 * DAY, now);
  const newest = recent.at(-1), at = (e) => e.date * 1000;
  // The newest payment repeats the oldest one of the window only when no other payment is closer to
  // its date a year ago, and the season is known from an earlier year or the two are all there is.
  const nearYearBefore = (e) => sorted.filter((old) => old !== e)
    .map((old) => ({ old, days: Math.abs(at(e) - at(old) - 365 * DAY) / DAY }))
    .filter((x) => x.days <= 45).sort((a, b) => a.days - b.days)[0]?.old;
  const oldest = recent[0];
  const repeated = recent.length > 1 && nearYearBefore(newest) === oldest &&
    (nearYearBefore(oldest) || (recent.length === 2 && at(newest) - at(oldest) >= 345 * DAY));
  // Over 20 days early and clearly smaller than that season in both earlier years is an extra payment
  // before the regular one, which stays until it is paid again or leaves the 365 days. A smaller
  // payment on about the usual day is a cut.
  if (repeated && at(newest) - at(oldest) < 345 * DAY && newest.amount < Math.min(oldest.amount, nearYearBefore(oldest)?.amount ?? Infinity) * 0.9) {
    const rest = yearOfDividends(sorted.slice(0, sorted.lastIndexOf(newest)), now);
    return { amount: rest.amount, extra: rest.extra + newest.amount };
  }
  if (repeated) recent = recent.slice(1);
  const all = { amount: total(recent), extra: 0 };
  if (recent.length < 2) return all;
  const start = repeated ? Math.max(at(newest) - 345 * DAY, at(oldest)) : Math.min(at(newest) - 345 * DAY, at(oldest) - 1000);
  const before = inWindow(sorted, start - 365 * DAY, start), earlier = inWindow(sorted, start - 730 * DAY, start - 365 * DAY);
  if (!before.length || before.length !== earlier.length || recent.length <= before.length) return all;
  // An extra payment may fall near the regular one, on either side of it, so an old payment is
  // matched with the closest amount of its season; the date only decides between equal amounts.
  const pairs = [];
  for (const old of before) for (const e of recent) {
    const days = Math.abs(e.date - old.date - 365 * DAY / 1000) * 1000 / DAY;
    if (days <= 45) pairs.push({ old, e, gap: Math.abs(Math.log(e.amount / old.amount)), days });
  }
  pairs.sort((a, b) => a.gap - b.gap || a.days - b.days);
  const matched = new Map();
  for (const { old, e } of pairs)
    if (!matched.has(old) && ![...matched.values()].includes(e)) matched.set(old, e);
  const regular = [...matched.values()];
  // Every old payment must have come again, each undiminished: otherwise the yearly sum was split.
  if (regular.length < before.length || [...matched].some(([old, e]) => e.amount < old.amount * 0.9)) return all;
  return { amount: total(regular), extra: total(recent) - total(regular) };
}

function dividendScore(bars, events, currency, now) {
  const closes = bars.map((b) => b.close);
  if (closes.length < 200) return unavailable("too-little-history");
  const list = events && typeof events === "object" ? Object.values(events) : [];
  // No events may mean "no dividend" or "not reported": never score it as zero.
  if (!list.length) return unavailable("no-dividend-events");
  if (!list.every((e) => positive(e?.amount) && validTime(e.date * 1000, now) && (!e.currency || e.currency === currency)))
    return { status: "error", reason: "invalid-dividend-event" };
  const { amount, extra } = yearOfDividends(list, now);
  const yieldPct = (amount / closes.at(-1)) * 100;
  // Five calendar years. The current one counts only after its first dividend: otherwise every
  // company would lose a year on 1 January and get it back when it pays.
  const paid = new Set(list.map((e) => new Date(e.date * 1000).getUTCFullYear()));
  const thisYear = new Date(now).getUTCFullYear(), last = paid.has(thisYear) ? thisYear : thisYear - 1;
  const years = [...paid].filter((y) => y >= last - 4 && y <= last).length;
  const return12m = change(closes, closes.length > 253 ? 252 : Math.min(200, closes.length - 1));
  const drawdown = maxDrawdown(closes.slice(-252));
  let yieldScore = clamp(yieldPct / 7) * 35;
  if (yieldPct > 10) yieldScore = Math.max(0, yieldScore - 10);
  const score = clamp(yieldScore + (years / 5) * 30 + clamp((return12m + 25) / 55) * 20 + clamp((drawdown + 45) / 45) * 15, 0, 100);
  return {
    status: "ok", observedAt: bars.at(-1).time, score,
    label: score >= 75 ? "VAHVA SEURANTA" : score >= 60 ? "SEURAA" : "NEUTRAALI",
    amount, currency, yield_pct: yieldPct, extra_yield_pct: (extra / closes.at(-1)) * 100, dividend_years: years, return_12m: return12m, max_drawdown: drawdown,
  };
}

// London quotes in pence ("GBp"), dividends included. The app, its currency rates and the
// user's own purchase price are in pounds, so the whole chart is converted once, here.
function inPounds(result) {
  if (result?.meta?.currency !== "GBp") return result;
  const pounds = (x) => (isNumber(x) ? x / 100 : x), list = (xs) => (Array.isArray(xs) ? xs.map(pounds) : xs);
  const quote = result.indicators?.quote?.[0], dividends = result.events?.dividends;
  return {
    ...result,
    meta: { ...result.meta, currency: "GBP", regularMarketPrice: pounds(result.meta.regularMarketPrice) },
    indicators: { ...result.indicators, quote: [quote && { ...quote, close: list(quote.close), high: list(quote.high), low: list(quote.low) }] },
    events: dividends && typeof dividends === "object" ? { ...result.events, dividends: Object.fromEntries(Object.entries(dividends)
      .map(([key, e]) => [key, !e?.currency || e.currency === "GBp" ? { ...e, amount: pounds(e?.amount), currency: "GBP" } : e])) } : result.events,
  };
}

export function chartInstrumentData(symbol, payload, now = Date.now()) {
  const result = inPounds(payload?.chart?.result?.[0]), meta = result?.meta;
  const empty = (quote) => ({
    version: INSTRUMENT_DATA_VERSION, symbol, checkedAt: now, quote,
    risk: unavailable("quote-missing"), radar: unavailable("quote-missing"), dividends: unavailable("quote-missing"),
  });
  if (!meta) return empty(unavailable("quote-missing"));
  if (meta.symbol !== symbol) return empty({ status: "error", reason: "symbol-mismatch" });
  if (!SUPPORTED_TYPES.includes(meta.instrumentType)) return empty(unavailable("unsupported-instrument-type"));
  const observedAt = isNumber(meta.regularMarketTime) ? meta.regularMarketTime * 1000 : null;
  // Other fractional units (such as "ZAc") are refused: reading them as whole units would be 100x wrong.
  if (!/^[A-Z]{3}$/.test(meta.currency || "")) return empty({ status: "error", reason: "unsupported-currency" });
  if (!positive(meta.regularMarketPrice) || !validTime(observedAt, now)) return empty({ status: "error", reason: "invalid-price-or-date" });
  const bars = dailyBars(result, now);
  const previous = bars && previousClose(bars, observedAt, meta.gmtoffset);
  const output = {
    ...empty({
      status: now - observedAt > QUOTE_MAX_AGE ? "stale" : "ok",
      value: {
        symbol, currency: meta.currency, price: meta.regularMarketPrice, observedAt,
        changePct: previous ? (meta.regularMarketPrice / previous - 1) * 100 : null,
        source: "Yahoo Finance", exchange: String(meta.fullExchangeName || meta.exchangeName || ""),
      },
    }),
    name: String(meta.longName || meta.shortName || symbol).slice(0, 120),
    currency: meta.currency, instrumentType: meta.instrumentType,
  };
  if (!bars) return { ...output, risk: unavailable("history-missing"), radar: unavailable("history-missing"), dividends: unavailable("history-missing") };
  return { ...output, risk: riskLevels(bars), radar: radarScore(bars), dividends: dividendScore(bars, result.events?.dividends, meta.currency, now) };
}

// Only stories that the provider itself links to this exact listing.
export function instrumentNews(symbol, payload, now = Date.now()) {
  if (!Array.isArray(payload?.news)) return { ...unavailable("news-missing"), items: [] };
  const seen = new Set(), items = [];
  for (const x of payload.news) {
    if (!Array.isArray(x?.relatedTickers) || !x.relatedTickers.includes(symbol)) continue;
    if (typeof x.title !== "string" || !x.title.trim() || !validTime(x.providerPublishTime * 1000, now)) continue;
    let link;
    try { link = new URL(x.link); } catch { continue; }
    if (link.protocol !== "https:" || seen.has(link.href)) continue;
    seen.add(link.href);
    items.push({
      symbol, headline: x.title.trim().slice(0, 300), source: String(x.publisher || "Yahoo Finance").slice(0, 80),
      url: link.href, datetime: x.providerPublishTime,
      // A story tagged with many companies is rarely about this one.
      focus: x.relatedTickers.length <= 3,
    });
  }
  items.sort((a, b) => b.datetime - a.datetime);
  return { status: "ok", items: items.slice(0, 8) };
}
