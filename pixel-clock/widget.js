// Pixel clock: the date in pixels and the live time over a lake whose colors follow the hour.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const box = (x, y, w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", offset: { x, y } }, kids);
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
};
const rowsOf = s => s.split("|");
// The date as ONE Dots. Each pixel is 2 x 2 cells, so that the shadow is half a pixel.
const digits = (x, y, cell, text, color, shadow, fromRight) => {
  const lines = Array.from({ length: 10 }, (_, r) => text.split("").map(c => rowsOf(GLYPHS[c])[r]).join("."));
  const n = lines[0].length * 2 + 1, on = (r, c) => r >= 0 && c >= 0 && lines[r >> 1]?.[c >> 1] === "#", data = [];
  for (let r = 0; r < 21; r++) for (let c = 0; c < n; c++) data.push(on(r, c) ? 1 : on(r - 1, c - 1) ? shadow : 0);
  const w = n * cell / 2, h = 21 * cell / 2;
  return box(fromRight ? x - w + cell / 2 : x, y, w, h, Dots({ data, columns: n, gap: 0, shape: "square", color, empty: "clear", width: w, height: h, label: "Day of the month", accentable: true }));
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

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order

// Without a place the sky keeps usual hours: sunrise about 6:30, sunset about 18:00.
const skyOf = h => { const day = h >= 6.5 && h < 18, night = h < 5.5 || h >= 19; return { mode: night ? "night" : h < 7.5 || h >= 17 ? "dusk" : "day", code: 1, night: !day, k: day ? (h - 6.5) / 11.5 : ((h + 24 - 18) % 24) / 12.5 }; };

widget = {
  layout: 2,
  initialState: {},
  refreshMinutes: 60,
  timeline(ctx) { const d = new Date(ctx.now); return Array.from({ length: 4 }, (_, i) => ({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + i + 1).getTime() + 1000, state: {} })); },
  render(ctx) {
    const f = ctx.family, wide = f === "extraWide", small = f === "small", medium = f === "medium", xl = f === "extraLarge", H = ctx.height, W = wide ? Math.round(ctx.width / 2) : ctx.width;
    const p = Object.fromEntries(formatOf("en-US", { timeZone: ctx.timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(ctx.now)).map(o => [o.type, +o.value])), hour = p.hour, today = dayOf(ctx.now, ctx.timeZone), date = partsOf(today);
    const look = skyOf(hour + p.minute / 60), T = TONES[look.mode], ink = T[3], soft = { color: ink, opacity: 0.8 };
    const cols = Math.round(W / 3), cell = W / cols, rows = Math.round((small ? 111 : medium ? 102 : xl ? 264 : 240) / 3), calm = small || medium ? 21 : 33;
    const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), say = o => sayDay(today, ctx.locale, o);
    const clock = (font, width, frameAlign = "leading") => Text(formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(ctx.now)), { liveClock: ctx.timeZone, font, weight: "bold", color: ink, lineLimit: 1, minScale: 0.6, width, frameAlign });
    const root = kids => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading", fullBleed: true, padding: 0, color: ink, tint: T[2], containerBackground: { linear: [T[0], T[0]] } }, scene(cols, rows, cell, calm, small ? cols : Math.round(((medium ? 160 : W - 190) + 26) / cell), medium, look), kids);
    const left = { frameAlign: "leading" }, n = String(date.n);
    if (small) return root([box(20, 20, 122, 36, clock(28, 122)), digits(20, H - 20 - 38, 3.6, n, ink, "#00000059"), box(84, H - 58, 62, 38, VStack({ align: "leading", spacing: 4 }, t(say({ weekday: "short" }), 13, "semibold", { width: 58, ...left }), t(say({ month: "short" }), 13, "regular", { width: 58, ...left })))]);
    const wordsW = medium ? 160 : W - 190, words = { width: wordsW, ...left };
    const head = box(20, 20, wordsW, medium ? 42 : 74, VStack({ align: "leading", spacing: 6 }, t(say({ weekday: "long" }), medium ? 15 : 20, "semibold", { ...words, minScale: 0.7 }), t(say({ month: "long", year: "numeric" }), medium ? 13 : 15, "regular", { ...words, minScale: 0.8 }), medium ? null : t("Day " + (today - dayAt(date.year, 1, 1) + 1) + " of " + (dayAt(date.year + 1, 1, 1) - dayAt(date.year, 1, 1)), 15, "regular", { ...words, color: soft })));
    // The day as 24 pixels: the hours that are over are bright, this hour has the ink.
    const strip = (x, y, w, per) => { const h = w / per * 24 / per; return box(x, y, w, h, Dots({ data: Array.from({ length: 24 }, (_, i) => (i < hour ? 0.5 : i === hour ? 1 : 0)), columns: per, gap: 0.3, shape: "square", color: ink, empty: { color: ink, opacity: 0.18 }, width: w, height: h, label: "Hours of the day" })); };
    const day = digits(W - 20, 20, medium ? 3.6 : 6, n, ink, "#00000073", true);
    if (medium) return root([head, day, box(20, H - 56, 170, 40, clock(28, 170)), strip(W - 20 - 120, H - 20 - 20, 120, 12)]);
    const top = rows * 3 + 8, parts = [head, day, box(20, top, W - 40, 60, clock(48, W - 40)), strip(20, top + 72, W - 40, 24)];
    if (!xl && !wide) return root(parts);
    // The month, with today on a pixel tile.
    const y = xl ? top + 104 : 20, room = H - 20 - y, x = xl ? 20 : W + 16, w = xl ? W - 40 : ctx.width - W - 36, first = 1, weeks = monthGrid(date.year, date.month, first), cw = w / 7, ch = Math.floor(room / (weeks.length + 1));
    const slot = (s, weight, color, on) => ZStack({ width: cw, height: ch }, on ? Rectangle({ fill: T[2], width: 28, height: 20 }) : null, t(s, 13, weight, { color }));
    return root([parts, box(x, y, w, room, VStack({ spacing: 0 }, HStack({ spacing: 0 }, weekdayLabels(ctx.locale, first).map(s => slot(s, "regular", soft))), weeks.map(week => HStack({ spacing: 0 }, week.map(c => (c.inMonth ? slot(c.n, c.day === today ? "bold" : "regular", c.day === today ? T[0] : ink, c.day === today) : slot(" ", "regular", ink)))))))]);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = dayOf(ctx.now, ctx.timeZone); return VStack({ spacing: 0 }, Text(sayDay(d, ctx.locale, { weekday: "short" }), { font: 13, weight: "semibold", lineLimit: 1 }), Text(String(partsOf(d).n), { font: 20, weight: "bold" })); },
    rectangular: ctx => { const d = dayOf(ctx.now, ctx.timeZone); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(sayDay(d, ctx.locale, { weekday: "long" }), { font: 15, weight: "semibold", lineLimit: 1 }), Text(sayDay(d, ctx.locale, { month: "long", day: "numeric" }), { font: 15, lineLimit: 1 }), Text(sayDay(d, ctx.locale, { year: "numeric" }), { font: 15, color: "secondary" })); },
    inline: ctx => Text(sayDay(dayOf(ctx.now, ctx.timeZone), ctx.locale)),
  },
};
