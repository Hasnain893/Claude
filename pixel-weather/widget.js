// Pixel weather: a lake scene in 4 dithered tones that follows the hour and the weather.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const box = (x, y, w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", offset: { x, y } }, kids);
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));

// 4 tones, dark to light. The darkest is the ground, the second the upper sky, the last the ink.
const TONES = {
  day: ["#12263A", "#2B678F", "#7DBDD6", "#FBF1D3"],
  dusk: ["#2A1A20", "#983A2B", "#E8963F", "#FBE7A8"],
  night: ["#0E1230", "#2A2F66", "#5F66A8", "#F3EBCB"],
  cloudy: ["#1C2833", "#48626F", "#9DB3B6", "#F6EFDC"],
  rain: ["#14212A", "#33505C", "#8CA8A2", "#F2ECD8"],
  snow: ["#1F2C44", "#4A6384", "#B4C7DA", "#FFFFFF"],
};
// A tone as a see-through color that gives the same color on the ground: a tinted Home Screen keeps the steps by opacity.
const thin = (tone, ground, least) => { const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), c = rgb(tone), g = rgb(ground), a = Math.min(1, Math.max(least, ...c.map((v, i) => (v > g[i] ? (v - g[i]) / (255 - g[i]) : (g[i] - v) / Math.max(1, g[i]))))), hex = v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"); return "#" + c.map((v, i) => hex((v - g[i] * (1 - a)) / a)).join("") + hex(a * 255); };
const isSnow = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
const isWet = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
const word = c => (c === 0 ? "Clear" : c === 1 ? "Mostly clear" : c === 2 ? "Partly cloudy" : c === 3 ? "Overcast" : c <= 48 ? "Fog" : c <= 57 ? "Drizzle" : c === 65 || c === 82 ? "Heavy rain" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm");
const deg = v => Math.round(v) + "°";

// Pixel digits, 6 x 10, and small marks. Each row is a text, "#" is lit.
const GLYPHS = {
  0: ".####.|######|##..##|##..##|##..##|##..##|##..##|##..##|######|.####.",
  1: "..##..|.###..|####..|..##..|..##..|..##..|..##..|..##..|######|######",
  2: ".####.|######|##..##|....##|...###|..###.|.###..|###...|######|######",
  3: ".####.|######|##..##|....##|..###.|..###.|....##|##..##|######|.####.",
  4: "...##.|..###.|..###.|.####.|.#.##.|##.##.|######|######|...##.|...##.",
  5: "######|######|##....|#####.|######|....##|....##|##..##|######|.####.",
  6: "..###.|.####.|##....|##....|#####.|######|##..##|##..##|######|.####.",
  7: "######|######|....##|....##|...##.|...##.|..##..|..##..|.##...|.##...",
  8: ".####.|######|##..##|##..##|.####.|######|##..##|##..##|######|.####.",
  9: ".####.|######|##..##|##..##|######|.#####|....##|....##|.####.|.###..",
  "-": "....|....|....|....|####|####|....|....|....|....",
  C: ".##.|#..#|#..#|.##.|....|.###|#...|#...|#...|.###",
  F: ".##.|#..#|#..#|.##.|....|####|#...|###.|#...|#...",
};
const MARKS = {
  sun: "...###...|.#######.|.#######.|#########|#########|#########|.#######.|.#######.|...###...",
  moon: "...###...|..###....|.###.....|.###.....|.###.....|.####...#|..#######|...#####.|....###..",
  rain: "....#....|....#....|...###...|..#####..|.#######.|.#######.|.#######.|..#####..|...###...",
  cloud: ".........|....###..|...#####.|.#######.|#########|#########|.#######.|.........|.........",
  snow: "....#....|.#..#..#.|..#.#.#..|...###...|#########|...###...|..#.#.#..|.#..#..#.|....#....",
};
const rowsOf = s => s.split("|");
const mark = (x, y, size, kind, color) => box(x, y, size, size, Dots({ data: rowsOf(MARKS[kind]).join("").split("").map(c => (c === "#" ? 1 : 0)), columns: 9, gap: 0, shape: "square", color, empty: "clear", width: size, height: size, label: "Now", accentable: true }));
// The temperature as ONE Dots. Each pixel is 2 x 2 cells, so that the shadow is half a pixel.
const digits = (x, y, cell, text, color, shadow, fromRight) => {
  const lines = Array.from({ length: 10 }, (_, r) => text.split("").map(c => rowsOf(GLYPHS[c])[r]).join("."));
  const n = lines[0].length * 2 + 1, on = (r, c) => r >= 0 && c >= 0 && lines[r >> 1]?.[c >> 1] === "#", data = [];
  for (let r = 0; r < 21; r++) for (let c = 0; c < n; c++) data.push(on(r, c) ? 1 : on(r - 1, c - 1) ? shadow : 0);
  const w = n * cell / 2, h = 21 * cell / 2;
  return box(fromRight ? x - w + cell / 2 : x, y, w, h, Dots({ data, columns: n, gap: 0, shape: "square", color, empty: "clear", width: w, height: h, label: "Temperature now", accentable: true }));
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = (p, q, k) => p + (q - p) * k; return m(m(hash(i, j), hash(i + 1, j), a), m(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The scene: cols x rows pixels of `cell` points. calm: rows at the top with no texture, for the words.
// k: the way of the sun or moon over the sky, 0 to 1. mode: a key of TONES. code: the weather.
const scene = (cols, rows, cell, calm, wordsTo, strip, { mode, code, k, night }) => {
  const T = TONES[mode], mid = thin(T[2], T[0], 0.7), deep = thin(T[1], T[0], 0.4), hz = Math.round(rows * (strip ? 0.74 : rows < 50 ? 0.79 : 0.68)), g = new Float32Array(cols * rows), wet = isWet(code), snow = isSnow(code), hid = wet || snow || code >= 3;
  const free = (x, y) => y > calm || x > wordsTo;
  const put = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (free(x, y) && x >= 0 && x < cols && y >= 0 && y < rows) g[y * cols + x] = v; };
  const u = Math.max(0.55, Math.min(1.2, rows / 80)), R = Math.round(8 * u), sx = Math.round(cols * (strip ? 0.6 + 0.08 * k : 0.4 + 0.13 * k)), sy = Math.round(hz - 5 * u - Math.sin(Math.PI * k) * Math.max(0, hz - (strip ? 3 : calm) - R - 5 * u)), glow = hid ? 0 : night ? 0.5 : 1.1;
  const cover = hid ? 0.42 : code === 2 ? 0.56 : code === 1 ? 0.64 : 0.7, cabin = Math.round(cols * 0.6);
  const peak = x => { const a = strip ? 0.8 - Math.abs(x / cols - 0.68) / 0.16 : 1 - Math.abs(x / cols - 0.23) / 0.24, b = 0.62 * (1 - Math.abs(x / cols - 0.86) / 0.27), c = 0.4 * (1 - Math.abs(x / cols - 0.04) / 0.2); return Math.max(a, b * (strip ? 0.8 : 1), c, 0.1) * (hz - (strip ? 6 : calm) + 1) * 0.92 + (smooth(x / 3, 7) - 0.5) * 5 * u; };
  const shore = x => 2 + smooth(x / 4, 3) * 5 * u;
  const bank = x => rows - 3 - Math.pow(Math.abs(x / cols - 0.62) * 1.5, 1.6) * rows * 0.2 - hash(x, 5) * 3;
  for (let x = 0; x < cols; x++) {
    const quiet = x <= wordsTo ? calm : 0, p = Math.min(peak(x), hz - quiet - 1), s = shore(x), b = bank(x);
    for (let y = 0; y < rows; y++) {
      const d = Math.hypot(x - sx, (y - sy) * 1.05), up = hz - y;
      let v;
      if (y < hz) {
        const low = clamp((y - (strip ? 6 : calm)) / Math.max(1, hz - calm), 0, 1);
        v = 1 + low * (night ? 0.55 : 0.95) + glow * Math.exp(-d / (11 * u)) ;
        const c = smooth(x / (15 * u), y / (5 * u) + 3) * 0.7 + smooth(x / (6 * u), y / (2.6 * u)) * 0.3;
        if (c > cover) v += (hid && !snow ? -0.75 : 0.85) * Math.min(1, (c - cover) * 6);
        if (y <= calm) v = 1 + (v - 1) * clamp((x - wordsTo) / 18, 0, 1);
        if (y > quiet && !hid && night && hash(x, y) > 0.988) v = 3;
        if (!hid && d <= R) v = night && Math.hypot(x - sx - R * 0.55, y - sy + R * 0.3) < R * 0.85 ? v : 3;
        if (up <= p) { const side = smooth(x / 5 + up / 4, up / 5); v = (x / cols < 0.23 || x / cols > 0.86 ? 0.95 : 0.55) + side * 0.4 - 0.15; if (snow && up > p * 0.55 + side * 6) v = 2.7; }
        if (up <= s) v = 0;
      } else {
        const far = (y - hz) / (rows - hz), ripple = smooth(x / (9 * u), y * 0.9);
        v = 0.75 + ripple * 1.15 - far * 0.25;
        if (y - hz < s * 0.7) v = Math.min(v, 0.5);
        const spread = R * (0.55 + far * 0.7);
        if (!hid && Math.abs(x - sx) < spread * (0.55 + hash(y, 2) * 0.7) && (y + (x >> 2)) % 3 !== 0) v = night ? 2.5 : 3;
        if (y >= b) v = 0;
      }
      g[y * cols + x] = v;
    }
  }
  // Pines: a trunk with boughs that widen downwards.
  const pine = (cx, h) => { for (let i = 0; i < h; i++) { const w = i < 2 ? 0 : (i % 3) * 0.6 + i * 0.24; for (let q = -Math.round(w); q <= Math.round(w); q++) put(cx + q, hz - h + i, 0); } };
  for (let i = 0; i < 9; i++) pine(cols * (0.77 + i * 0.029), Math.round((11 + hash(i, 9) * 11) * u));
  for (let i = 0; i < 4; i++) pine(cols * (0.02 + i * 0.035), Math.round((6 + hash(i, 4) * 6) * u));
  // The cabin, its lit windows and their light on the water.
  const cw = Math.round(15 * u), ch = Math.round(5 * u), rh = Math.max(3, Math.round(5 * u));
  for (let i = 0; i < rh; i++) for (let q = -1; q <= cw; q++) if (q >= rh - i - 2 && q <= cw - (rh - i - 2)) put(cabin + q, hz - ch - rh + i, 0);
  if (snow) for (let q = rh - 2; q <= cw - rh + 2; q++) put(cabin + q, hz - ch - rh, 3);
  for (let y = 0; y < ch; y++) for (let q = 0; q < cw; q++) put(cabin + q, hz - ch + y, 1);
  for (let q = 2; q < cw - 2; q += 4) for (let a = 0; a < 2; a++) { for (let y = 1; y < Math.max(2, ch - 2); y++) put(cabin + q + a, hz - ch + y, 3); put(cabin + q + a, hz + 2, 2); put(cabin + q + a, hz + 4, 2); }
  for (let q = -3; q < cw + 3; q++) put(cabin + q, hz, 0);
  // Reeds at the near bank.
  for (let i = 0; i < cols / 9; i++) { const x = Math.round((i < cols / 14 ? 0.02 + hash(i, 1) * 0.24 : 0.84 + hash(i, 1) * 0.15) * cols), h = Math.round((7 + hash(i, 2) * 8) * u), y = bank(x); for (let q = 0; q < h; q++) put(x, y - q, 0); if (h > 5) for (let q = 1; q < 4; q++) put(x + 1, y - h + q, 0); }
  if (wet) {
    for (let i = 0; i < cols * rows / 95; i++) { const x = hash(i, 11) * cols, y = hash(i, 12) * rows * 0.92, n = 3 + Math.floor(hash(i, 13) * 3); if (free(x - 3, y)) for (let q = 0; q < n; q++) put(x - q * 0.5, y + q, i % 3 ? 2 : 3); }
    for (let i = 0; i < cols / 7; i++) { const x = hash(i, 21) * cols, y = hz + 4 + hash(i, 22) * (rows - hz) * 0.5, a = 2 + hash(i, 23) * 3; for (let t = 0; t < 14; t++) put(x + Math.cos(t * 0.45) * a, y + Math.sin(t * 0.45) * 1.2, 2.2); }
  }
  if (code >= 95) { let x = cols * (strip ? 0.64 : 0.42); for (let y = strip ? 2 : calm + 1; y < hz - 5; y++) { put(x, y, 3); put(x + 1, y, 3); x += hash(y, 31) > 0.45 ? -1 : 1; } }
  if (snow) for (let i = 0; i < cols * rows / 60; i++) { const x = hash(i, 41) * cols, y = hash(i, 42) * rows; if (free(x - 1, y)) put(x, y, 3); }
  if (code === 45 || code === 48) for (let y = calm + 2; y < rows * 0.8; y++) for (let x = 0; x < cols; x++) if (smooth(x / 22, y / 2.5) > 0.5) g[y * cols + x] = Math.max(1.6, g[y * cols + x]);
  // Dither to 4 tones. 0 is the ground, 1 the color of the Dots: both are short, so the picture stays light.
  const data = new Array(cols * rows);
  for (let i = 0; i < data.length; i++) { const x = i % cols, y = (i - x) / cols, t = clamp(Math.floor(g[i] + (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16), 0, 3); data[i] = t === 0 || !free(x, y) ? 0 : t === 1 ? 1 : t === 2 ? mid : T[3]; }
  const edge = Math.min(cols, wordsTo + 1), out = [box(0, 0, edge * cell, (calm + 1) * cell, Rectangle({ fill: deep, width: edge * cell, height: (calm + 1) * cell }))];   // the calm sky behind the words is 1 plain shape, and no Dots lies under it
  // A Dots holds 100 columns and 2,000 marks at most, so a wide part is laid as even tiles.
  const tiles = (from, to, top, end) => {
    const n = to - from;
    if (n < 1) return;
    if (n > 100) { const half = from + Math.ceil(n / 2); tiles(from, half, top, end); tiles(half, to, top, end); return; }
    const most = Math.ceil((end - top) / Math.ceil((end - top) * n / 1950));
    for (let r = top; r < end; r += most) { const h = Math.min(most, end - r), part = []; for (let y = r; y < r + h; y++) for (let x = from; x < to; x++) part.push(data[y * cols + x]); out.push(box(from * cell, r * cell, n * cell, h * cell, Dots({ data: part, columns: n, gap: 0, shape: "square", color: deep, empty: "clear", width: n * cell, height: h * cell, label: "Lake view" }))); }
  };
  tiles(edge, cols, 0, calm + 1); tiles(0, cols, calm + 1, rows);
  return out;
};

// What holds at ctx.now: the hour, its weather, the sun.
const nowOf = ctx => {
  const w = ctx.state.w;
  if (!w) return null;
  const at = clamp(Math.floor((ctx.now - w.from) / 3600000), 0, w.temps.length - 1), today = clamp(Math.floor((ctx.now - w.from) / 86400000), 0, w.days.length - 1), d = w.days[today], tomorrow = w.days[today + 1];
  const fresh = ctx.now - w.at < 3600000, code = fresh ? w.code : w.codes[at] ?? w.code, temp = fresh ? w.temp : w.temps[at] ?? w.temp, day = ctx.now >= d.rise && ctx.now < d.set;
  const near = Math.min(Math.abs(ctx.now - d.rise), Math.abs(ctx.now - d.set)) < 4500000, D = 86400000;
  const k = day ? (ctx.now - d.rise) / (d.set - d.rise) : (((ctx.now - d.set) % D + D) % D) / (D - d.set + d.rise);
  const mode = isSnow(code) ? "snow" : isWet(code) ? "rain" : near ? "dusk" : !day ? "night" : code >= 3 ? "cloudy" : "day";
  const time = ms => new Intl.DateTimeFormat(ctx.units.hours === 12 ? "en-US" : "en-GB", { hour: "numeric", minute: "2-digit", hourCycle: ctx.units.hours === 12 ? "h12" : "h23", timeZone: w.zone }).format(new Date(ms)).replace(/\s/g, " ").toLowerCase();
  const sun = ctx.now < d.rise ? "Sunrise " + time(d.rise) : ctx.now < d.set || !tomorrow ? "Sunset " + time(d.set) : "Sunrise " + time(tomorrow.rise);
  const start = Math.min(today * 24, Math.max(0, w.temps.length - 24));
  return { w, d, today, code, temp, day, k: clamp(k, 0, 1), mode, sun, hour: clamp(at - start, 0, 23), temps: w.temps.slice(start, start + 24), night: !day, icon: isSnow(code) ? "snow" : isWet(code) ? "rain" : code >= 3 ? "cloud" : day ? "sun" : "moon" };
};
const hourName = (ctx, h) => (ctx.units.hours === 24 ? String(h).padStart(2, "0") + ":00" : h === 12 ? "Noon" : (h % 12 || 12) + (h < 12 ? " am" : " pm"));
const unitOf = ctx => (ctx.units.temperature === "fahrenheit" ? "F" : "C");

widget = {
  layout: 2,
  settings: { location: { title: "Location", type: "text", default: "", reload: true } },
  perSettings: ["w", "place", "err"],
  initialState: { w: null, place: "", err: "" },
  refreshMinutes: 30,
  async load(ctx) {
    const typed = String(settingsOf(ctx).location ?? "").trim();
    let lat, lon, name;
    if (typed) {
      const parts = typed.split(/\s+/), tries = [typed];
      if (!typed.includes(",")) for (const n of [1, 2]) if (parts.length > n) tries.push(parts.slice(0, -n).join(" ") + ", " + parts.slice(-n).join(" "));
      const found = await Promise.all(tries.map(async q => { const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=" + encodeURIComponent(q)); if (!r.ok) throw new Error("HTTP " + r.status + " for the city"); return (await r.json()).results?.[0]; }));
      const hit = found.find(Boolean);
      if (!hit) { ctx.state.w = null; ctx.state.place = ""; ctx.state.err = "city"; return; }
      lat = hit.latitude; lon = hit.longitude;
      name = hit.name + ", " + (["US", "CA", "AU"].includes(hit.country_code) && hit.admin1 ? hit.admin1 : hit.country ?? "");
    } else {
      let here;
      try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; ctx.state.w = null; ctx.state.place = ""; ctx.state.err = "location"; return; }
      lat = here.latitude; lon = here.longitude; name = here.place?.city ?? here.place?.name ?? "Here";
    }
    const r = await fetch("https://api.open-meteo.com/v1/forecast?temperature_unit=" + ctx.units.temperature + "&latitude=" + lat.toFixed(2) + "&longitude=" + lon.toFixed(2)
      + "&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset&forecast_days=7&timezone=auto&timeformat=unixtime");
    if (!r.ok) throw new Error("HTTP " + r.status + " for the forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    ctx.state.w = { zone: d.timezone, at: ctx.now, from: d.hourly.time[0] * 1000, temp: d.current.temperature_2m, code: d.current.weather_code ?? 0,
      temps: d.hourly.temperature_2m.slice(0, 48), codes: d.hourly.weather_code.slice(0, 48),
      days: d.daily.time.map((t, i) => ({ at: t * 1000, hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i], code: d.daily.weather_code[i] ?? 0, rise: d.daily.sunrise[i] * 1000, set: d.daily.sunset[i] * 1000 })) };
    ctx.state.place = name.replace(/, $/, ""); ctx.state.err = "";
  },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 4 }, (_, i) => ({ at: next + i * 3600000, state: {} })); },
  render(ctx) {
    const f = ctx.family, wide = f === "extraWide", small = f === "small", medium = f === "medium", xl = f === "extraLarge", H = ctx.height, W = wide ? Math.round(ctx.width / 2) : ctx.width;
    const n = nowOf(ctx), look = n ?? { mode: "day", code: 1, k: 0.35, night: false }, T = TONES[look.mode], ink = T[3], soft = { color: ink, opacity: 0.8 };
    const cols = Math.round(W / 3), cell = W / cols, rows = Math.round((small ? 111 : medium ? 102 : xl ? 264 : 240) / 3), calm = small ? 21 : medium ? 21 : 33;
    const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
    const root = kids => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading", fullBleed: true, padding: 0, color: ink, tint: T[2], containerBackground: { linear: [T[0], T[0]] } }, scene(cols, rows, cell, calm, small ? cols : Math.round(((medium ? 160 : W - 190) + 26) / cell), medium, look), kids);
    if (!n) return root([box(20, 20, W - 40, 24, t(ctx.state.err === "city" ? "City not found" : ctx.loadError || ctx.state.err ? "No weather yet" : "Finding you", 15, "semibold"))]);
    const text = String(Math.round(n.temp)) + unitOf(ctx), dry = !isWet(n.code) && !isSnow(n.code) && n.code < 45;
    const titleW = small ? 122 : medium ? 160 : W - 40 - 150, left = { width: titleW, frameAlign: "leading" };
    const head = box(20, 20, titleW, small || medium ? 42 : 74, VStack({ align: "leading", spacing: small ? 4 : 6 }, t(ctx.state.place, small || medium ? 15 : 20, "semibold", { ...left, minScale: 0.7 }), small || medium ? t(dry ? n.sun : word(n.code), 13, "regular", left) : [t(word(n.code), 15, "regular", left), t(n.sun, 15, "regular", left)]));
    if (small) return root([head, digits(20, H - 20 - 38, 3.6, text, ink, "#00000059")]);
    // 24 bars from midnight to midnight, on 1 base line. The hour that runs is the mark of the weather.
    const x0 = 20, bw = (W - 40) / 24, base = medium ? H - 38 : rows * 3 + 78, tall = medium ? 26 : 52, lo = Math.min(...n.temps), hi = Math.max(...n.temps), size = medium ? 18 : 27, cx = clamp(x0 + bw * (n.hour + 0.5), x0 + size / 2, W - 20 - size / 2);
    const bars = box(x0, base - tall, W - 40, tall, HStack({ align: "bottom", spacing: 0, height: tall, label: "Temperature by hour" }, n.temps.map((v, i) => { const h = Math.round(6 + (tall - 6) * (v - lo) / Math.max(4, hi - lo)); return ZStack({ align: "bottom", width: bw, height: tall, frameAlign: "bottom" }, Rectangle({ width: bw - 4.5, height: h, fill: i < n.hour ? T[2] : { color: T[2], opacity: 0.45 }, hidden: Math.abs(x0 + bw * (i + 0.5) - cx) < size / 2 + 3 })); })));
    const axis = box(x0, base + 4, W - 40, 16, HStack({ spacing: 0 }, [0, 6, 12, 18].map(h => t(hourName(ctx, h), 13, "regular", { color: soft, width: bw * 6, frameAlign: "leading" }))));
    const now = mark(cx - size / 2, base - size - (medium ? 0 : 6), size, n.icon, ink), nowX = clamp(cx - 30, 20, W - 80);
    const nowName = medium ? null : box(nowX, base - size - 26, 60, 18, t(hourName(ctx, n.hour), 13, "semibold", { width: 60, frameAlign: cx - 30 < 20 ? "leading" : cx + 30 > W - 20 ? "trailing" : "center" }));
    const parts = [head, digits(W - 20, 20, medium ? 3.6 : 6, text, ink, "#00000073", true), bars, now, nowName, axis];
    if (!xl && !wide) return root(parts);
    // The next days, as rows.
    const top = xl ? base + 36 : 20, room = H - 20 - top, count = xl ? 4 : 6, pitch = Math.floor(room / count), x = xl ? 20 : W + 16, w = xl ? W - 40 : ctx.width - W - 36;
    const list = n.w.days.slice(n.today + 1, n.today + 1 + count);
    return root([parts, box(x, top, w, room, List({ id: "days", spacing: 0 }, list.map(d => HStack({ spacing: 8, height: pitch, maxWidth: "infinity" },
      t(new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: n.w.zone }).format(new Date(d.at + 43200000)), 15, "semibold", { width: 44, frameAlign: "leading" }),
      t(word(d.code), 15, "regular", { color: soft, maxWidth: "infinity", frameAlign: "leading" }),
      t(deg(d.lo), 15, "regular", { color: soft, monospacedDigit: true, width: 40, frameAlign: "trailing" }), t(deg(d.hi), 15, "semibold", { monospacedDigit: true, width: 40, frameAlign: "trailing" })))))]);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = nowOf(ctx); return VStack({ spacing: 0 }, Icon(n ? { sun: "sun", moon: "moon", rain: "drop", cloud: "cloud", snow: "snowflake" }[n.icon] : "cloud", { font: 17, style: "fill", label: "Weather" }), Text(n ? deg(n.temp) + unitOf(ctx) : "–", { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const n = nowOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(n ? ctx.state.place : "Weather", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text(n ? deg(n.temp) + unitOf(ctx) + " " + word(n.code) : "No weather yet", { font: 15, lineLimit: 1, minScale: 0.8 }), n ? Text(n.sun, { font: 15, color: "secondary", lineLimit: 1 }) : null); },
    inline: ctx => { const n = nowOf(ctx); return Text(n ? deg(n.temp) + unitOf(ctx) + " " + word(n.code) : "No weather yet"); },
  },
};
