// Screens whole markets and writes insights.json for Osinkokoneet and Rocket Radar.
//
// 1. Yahoo's screener lists every share of the markets below, 250 per request.
// 2. Illiquid shares and second listings of the same company are dropped.
// 3. A rough score from the list data picks the candidates whose five-year history is fetched.
// 4. The final score comes from the same functions the Worker uses for a single listing.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chartInstrumentData } from "../worker/instrument-data.mjs";

export const METHOD_VERSION = "3.0";
const PREVIOUS = "https://naatti21.github.io/osakevahti/insights.json";
const REFRESH_HOURS = 4;
const LIST_SIZE = 15;
const MORE_SIZE = 60; // further companies, for the market filter in the app
const HOME_MARKET = "Suomi";
const CANDIDATES = { dividends: 90, rockets: 120 };
const HOME_CANDIDATES = 25; // the home market is always represented, also in a weak year
const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36";

// Order matters: when one company is listed in several markets, the first market wins.
// London is left out because its prices are in pence, which the scoring refuses.
export const MARKETS = [
  { name: "Suomi", exchanges: ["HEL"], dividends: true },
  { name: "Ruotsi", exchanges: ["STO"], dividends: true },
  { name: "Tanska", exchanges: ["CPH"], dividends: true },
  { name: "Norja", exchanges: ["OSL"], dividends: true },
  { name: "USA", exchanges: ["NMS", "NGM", "NCM", "NYQ", "ASE"], minMarketCap: 2e9 },
  { name: "Alankomaat", exchanges: ["AMS"] },
  { name: "Ranska", exchanges: ["PAR"] },
  { name: "Saksa", exchanges: ["GER"] },
];
// Rounded rates, used only for the turnover limits below, never for money shown to a user.
const EUR = { EUR: 1, USD: 0.9, SEK: 0.09, NOK: 0.085, DKK: 0.134 };
const MIN_TURNOVER = { dividends: 100_000, rockets: 5_000_000 }; // EUR per day

const clamp = (x) => Math.max(0, Math.min(1, x));
const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const round = (x, digits = 2) => (num(x) === null ? null : Number(x.toFixed(digits)));

export function companyKey(quote) {
  return String(quote.longName || quote.shortName || quote.symbol).toLowerCase()
    .replace(/\((publ|the)\)|\b(oyj|abp|plc|ab|asa|a\/s|ag|se|sa|nv|n\.v\.|inc|corp|corporation|co|ltd|limited|class [a-z])\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const turnover = (q) => (num(q.regularMarketPrice) ?? 0) * (num(q.averageDailyVolume3Month) ?? 0) * (EUR[q.currency] ?? 0);

// The most liquid share class of each company, at the first market that lists it.
export function uniqueCompanies(quotes, minimumTurnover) {
  const best = new Map();
  for (const q of quotes) {
    if (q.quoteType !== "EQUITY" || turnover(q) < minimumTurnover) continue;
    const key = companyKey(q), old = best.get(key);
    if (!old || (old.marketName === q.marketName && turnover(q) > turnover(old))) best.set(key, q);
  }
  return [...best.values()];
}

// Assumes five dividend years, so a share is never dropped for history not yet fetched.
export function roughDividendScore(q) {
  const yieldPct = (num(q.trailingAnnualDividendYield) ?? 0) * 100;
  if (yieldPct <= 0) return 0;
  const change = num(q.fiftyTwoWeekChangePercent) ?? 0, fromHigh = (num(q.fiftyTwoWeekHighChangePercent) ?? 0) * 100;
  return clamp(yieldPct / 7) * 35 - (yieldPct > 10 ? 10 : 0) + 30 + clamp((change + 25) / 55) * 20 + clamp((fromHigh + 45) / 45) * 15;
}
export function roughRadarScore(q) {
  const above50 = num(q.fiftyDayAverageChangePercent), above200 = num(q.twoHundredDayAverageChangePercent);
  const fromHigh = num(q.fiftyTwoWeekHighChangePercent);
  if (above50 === null || above200 === null || fromHigh === null) return 0;
  return clamp((above50 + 0.07) / 0.35) * 40 + clamp((above200 + 0.1) / 0.6) * 35 + clamp((fromHigh + 0.25) / 0.25) * 25;
}
export function candidates(quotes, kind) {
  const rough = kind === "dividends" ? roughDividendScore : roughRadarScore;
  const sorted = quotes.map((q) => [rough(q), q]).filter(([score]) => score > 0)
    .sort((a, b) => b[0] - a[0]).map(([, q]) => q);
  const home = sorted.filter((q) => q.marketName === HOME_MARKET).slice(0, HOME_CANDIDATES);
  return [...new Set([...sorted.slice(0, CANDIDATES[kind]), ...home])];
}

export function dividendRow(q, data) {
  const d = data.dividends;
  if (d.status !== "ok") return null;
  const sign = d.return_12m >= 0 ? "+" : "";
  return {
    ticker: q.symbol, name: data.name, market: q.marketName, score: round(d.score, 1), label: d.label,
    yield_pct: round(d.yield_pct), extra_yield_pct: round(d.extra_yield_pct), dividend_years: d.dividend_years,
    return_12m: round(d.return_12m), max_drawdown: round(d.max_drawdown),
    reason: `TTM-osinko ${d.yield_pct.toFixed(1)} %, osinkoa ${d.dividend_years}/5 viime vuodesta, 12 kk ${sign}${d.return_12m.toFixed(1)} %.`,
  };
}
export function rocketRow(q, data) {
  const r = data.radar;
  if (r.status !== "ok") return null;
  return {
    ticker: q.symbol, name: data.name, market: q.marketName, score: round(r.score, 1), label: r.label,
    m1: round(r.m1), m3: round(r.m3), m6: round(r.m6), volume_ratio: round(r.volume_ratio),
    distance_high: round(r.distance_high), volatility: round(r.volatility), risk: r.risk,
    reason: `52v huippuun ${r.distance_high.toFixed(1)} %, 20 pv volatiliteetti ${r.volatility.toFixed(1)} %, volyymi ${r.volume_ratio.toFixed(1)}×.`,
  };
}

// listed_since is unknown (null) for everything on the first list made with this method.
export function rank(rows, previousRows, now) {
  const before = new Map((previousRows || []).map((x) => [x.ticker, x.listed_since ?? null]));
  const since = (ticker) => (!previousRows ? null : before.has(ticker) ? before.get(ticker) : now.toISOString());
  return rows.filter(Boolean).sort((a, b) => b.score - a.score)
    .filter((x, i) => i < LIST_SIZE + MORE_SIZE || x.market === HOME_MARKET)
    .map((x) => ({ ...x, listed_since: since(x.ticker) }));
}

export function yahooClient(fetchImpl = fetch) {
  let cookie = "", crumb = "";
  const request = async (url, options = {}) => {
    for (let attempt = 0; ; attempt++) {
      const response = await fetchImpl(url, {
        ...options, signal: AbortSignal.timeout(20_000),
        headers: { "User-Agent": USER_AGENT, ...(cookie ? { Cookie: cookie } : {}), ...options.headers },
      });
      if (response.ok || attempt === 2 || ![429, 500, 502, 503].includes(response.status)) return response;
      await new Promise((done) => setTimeout(done, 1500 * (attempt + 1)));
    }
  };
  return {
    // The screener needs a session cookie and a matching token.
    async open() {
      const first = await request("https://fc.yahoo.com");
      cookie = first.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      const response = await request("https://query1.finance.yahoo.com/v1/test/getcrumb");
      crumb = (await response.text()).trim();
      if (!response.ok || !crumb || crumb.length > 40) throw new Error("Yahoo crumb HTTP " + response.status);
    },
    async list(market) {
      const operands = [{ operator: "or", operands: market.exchanges.map((x) => ({ operator: "eq", operands: ["exchange", x] })) }];
      if (market.minMarketCap) operands.push({ operator: "gt", operands: ["intradaymarketcap", market.minMarketCap] });
      const url = "https://query1.finance.yahoo.com/v1/finance/screener?" +
        new URLSearchParams({ crumb, lang: "en-US", region: "US", formatted: "false" });
      const quotes = [];
      for (let offset = 0, total = 1; offset < total && offset < 5000; offset += 250) {
        const response = await request(url, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            size: 250, offset, sortField: "intradaymarketcap", sortType: "DESC", quoteType: "EQUITY",
            query: { operator: "and", operands },
          }),
        });
        if (!response.ok) throw new Error(`Yahoo screener ${market.name} HTTP ${response.status}`);
        const result = (await response.json()).finance?.result?.[0];
        if (!result?.quotes?.length) break;
        total = result.total;
        quotes.push(...result.quotes.map((q) => ({ ...q, marketName: market.name })));
      }
      return quotes;
    },
    async listing(symbol) {
      const response = await request(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
        "?range=5y&interval=1d&events=div&includePrePost=false");
      if (!response.ok) throw new Error("HTTP " + response.status);
      return chartInstrumentData(symbol, await response.json());
    },
  };
}

async function mapLimited(items, limit, task) {
  const results = [], queue = items.entries();
  await Promise.all(Array.from({ length: limit }, async () => {
    for (const [i, item] of queue) results[i] = await task(item);
  }));
  return results;
}

export async function buildInsights({ yahoo, previous = null, now = new Date(), log = console.log }) {
  await yahoo.open();
  const quotes = [];
  for (const market of MARKETS) {
    const found = await yahoo.list(market);
    log(`${market.name}: ${found.length}`);
    if (!found.length) throw new Error("Empty list for " + market.name);
    quotes.push(...found);
  }
  const dividendMarkets = MARKETS.filter((m) => m.dividends).map((m) => m.name);
  const universe = {
    dividends: uniqueCompanies(quotes.filter((q) => dividendMarkets.includes(q.marketName)), MIN_TURNOVER.dividends),
    rockets: uniqueCompanies(quotes, MIN_TURNOVER.rockets),
  };
  const errors = { dividends: {}, rockets: {} }, lists = {}, analysed = {};
  const comparable = previous?.method_version === METHOD_VERSION ? previous : null;
  for (const [kind, row] of [["dividends", dividendRow], ["rockets", rocketRow]]) {
    const picked = candidates(universe[kind], kind);
    const rows = await mapLimited(picked, 5, async (q) => {
      try { return row(q, await yahoo.listing(q.symbol)); }
      catch (error) { errors[kind][q.symbol] = String(error?.message || error); return null; }
    });
    analysed[kind] = rows.filter(Boolean).length;
    if (analysed[kind] < picked.length / 2) throw new Error(`Only ${analysed[kind]}/${picked.length} ${kind} could be scored`);
    const all = rank(rows, comparable && [...comparable[kind], ...comparable[kind + "_more"]], now);
    lists[kind] = all.slice(0, LIST_SIZE);
    lists[kind + "_more"] = all.slice(LIST_SIZE);
  }
  return {
    generated_at: now.toISOString(), method_version: METHOD_VERSION, ...lists,
    dividend_universe_count: universe.dividends.length, rocket_universe_count: universe.rockets.length,
    dividend_analysed_count: analysed.dividends, rocket_analysed_count: analysed.rockets,
    dividend_markets: dividendMarkets, rocket_markets: MARKETS.map((m) => m.name), errors,
  };
}

async function main() {
  const flags = process.argv.slice(2), output = flags.find((x) => !x.startsWith("--")) || "insights.json";
  let previous = null;
  try {
    const response = await fetch(`${PREVIOUS}?t=${Date.now()}`, { signal: AbortSignal.timeout(20_000) });
    if (response.ok) previous = await response.json();
  } catch (error) { console.log("Previous insights unavailable:", String(error)); }
  const age = Date.now() - Date.parse(previous?.generated_at);
  let data;
  if (previous?.method_version === METHOD_VERSION && age < REFRESH_HOURS * 3600_000 && !flags.includes("--force")) {
    data = previous;
    console.log("Reused fresh insights.json");
  } else {
    try { data = await buildInsights({ yahoo: yahooClient(), previous }); }
    catch (error) {
      if (flags.includes("--strict") || !previous) throw error;
      // Other feeds are published in the same run, so the old list is kept with its own date.
      console.log("::warning::Market scan failed, keeping the previous list: " + String(error?.message || error));
      data = previous;
    }
  }
  await writeFile(output, JSON.stringify(data, null, 2));
  const saved = JSON.parse(await readFile(output, "utf8"));
  console.log(`${saved.method_version}: ${saved.dividends.length} + ${saved.rockets.length} companies, ${saved.generated_at}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
