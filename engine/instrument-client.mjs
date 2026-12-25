// Reads one listing at a time from the market Worker. Only the ticker is sent.
// Nothing here writes to the portfolio or to localStorage.
const TTL = 300000;
const failed = (symbol, reason) => {
  const part = { status: "error", reason };
  return { symbol, name: "", quote: part, risk: part, radar: part, dividends: part, news: { ...part, items: [] } };
};

export function createInstrumentClient({ origin, fetchImpl = (...a) => fetch(...a), now = Date.now, timeoutMs = 12000 }) {
  const cache = new Map(), inflight = new Map(), waiting = [];
  let active = 0;

  function next() {
    while (active < 3 && waiting.length) {
      active++;
      waiting.shift()().finally(() => { active--; next(); });
    }
  }
  const limited = (task) => new Promise((resolve) => {
    waiting.push(() => task().then(resolve));
    next();
  });

  async function request(symbol) {
    try {
      const url = new URL("/instrument", origin);
      url.searchParams.set("symbol", symbol);
      const response = await fetchImpl(url.href, { signal: AbortSignal.timeout(timeoutMs), credentials: "omit", cache: "no-store" });
      if (!response.ok) throw new Error("Kurssipalvelu HTTP " + response.status);
      const data = await response.json();
      // An older Worker answers every path with its fixed list and HTTP 200.
      if (data?.version !== 1 || data.symbol !== symbol) return failed(symbol, "Kurssipalvelu ei vielä tue tätä hakua");
      const value = data.quote?.value;
      if (["ok", "stale"].includes(data.quote?.status) &&
          !(value?.symbol === symbol && /^[A-Z]{3}$/.test(value.currency || "") && Number.isFinite(value.price) && value.price > 0 &&
            Number.isFinite(value.observedAt) && value.observedAt > 0 && value.observedAt <= now() + 300000))
        return failed(symbol, "Kurssipalvelun vastaus on virheellinen");
      return { ...failed(symbol, "Tieto puuttuu"), ...data };
    } catch (err) {
      return failed(symbol, String(err?.message || err));
    }
  }

  return {
    peek: (symbol) => cache.get(symbol)?.data || null,
    async lookup(symbol, { force = false } = {}) {
      const hit = cache.get(symbol);
      // A failure is retried on the next refresh; a good answer is kept five minutes.
      if (!force && hit && hit.data.quote.status !== "error" && now() - hit.at < TTL) return hit.data;
      if (!inflight.has(symbol)) {
        inflight.set(symbol, limited(() => request(symbol)).then((data) => {
          inflight.delete(symbol);
          // Keep the last good analysis on screen when a later request fails.
          if (data.quote.status !== "error" || !hit || hit.data.quote.status === "error") cache.set(symbol, { at: now(), data });
          return data;
        }));
      }
      return inflight.get(symbol);
    },
  };
}
