// Date and time: a tear-off calendar page beside a large live clock.
// FULL, system and the date functions come from the widget guide's tested parts.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const P = (light, dark) => ({ light, dark });
// Colors from the wallpaper: deep teal, its magenta for the band and today, its gold for the year.
const WHITE = "#FFFFFF", GOLD = "#FFC24B";
const { ground, well, ink, accent, t, second, root } = system({
  ground: P("#0B4A5E", "#072F3D"), well: P("#176B82", "#0F4a5c"), ink: WHITE,
  gray: "#FFFFFFCC", accent: P("#C2208F", "#B01C82"), muted: "#FFFFFFB3",
});

// iOS keeps this text running by itself, in the iPhone's own 12 or 24 hours.
const clock = (ctx, font, o) => Text(formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: ctx.timeZone }).format(ctx.now),
  { liveClock: ctx.timeZone, font, weight: "bold", color: ink, lineLimit: 1, minScale: 0.7, accentable: true, maxWidth: "infinity", frameAlign: "leading", ...o });

// The motif: a calendar page, a solid band over a plain sheet.
const page = (head, body, font, bandHeight, o) => VStack({ spacing: 0, background: well, cornerRadius: "concentric", ...o },
  t(head, 15, "semibold", { color: WHITE, background: accent, height: bandHeight, maxWidth: "infinity", minScale: 0.8 }),
  t(body, font, "bold", { ...FULL, minScale: 0.8 }));

const today = (ctx, day, height) => HStack({ spacing: 16, height, maxWidth: "infinity" },
  page(sayDay(day, ctx.locale, { month: "long" }), partsOf(day).n, 48, 30, { width: 100, height }),
  VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" },
    t(sayDay(day, ctx.locale, { weekday: "long" }), 20, "semibold", { minScale: 0.8 }),
    clock(ctx, 48)));

const month = (ctx, day, height) => {
  const first = settingsOf(ctx).weekStartsOn === "Monday" ? 1 : 0, { year, month: m } = partsOf(day);
  const weeks = monthGrid(year, m, first), rowHeight = (height - 20) / weeks.length, disc = Math.min(rowHeight, 30);
  const cell = { maxWidth: "infinity" };
  return VStack({ spacing: 0, height, maxWidth: "infinity" },
    HStack({ spacing: 0, height: 20 }, weekdayLabels(ctx.locale, first).map(s => second(s, 13, cell))),
    weeks.map(week => HStack({ spacing: 0, height: rowHeight }, week.map(c => HStack(cell,
      c.day === day ? t(c.n, 15, "bold", { color: WHITE, background: accent, width: disc, height: disc, clip: "circle" })
        : t(c.inMonth ? c.n : " ", 15, "regular"))))));
};

const yearDots = (ctx, day, height, columns) => {
  const { year } = partsOf(day), n = dayOfYear(day), total = dayOfYear(dayAt(year, 12, 31));
  return VStack({ align: "leading", spacing: 8, height, maxWidth: "infinity" },
    HStack({ height: 20, maxWidth: "infinity" }, t(year, 15, "semibold", { maxWidth: "infinity", frameAlign: "leading" }), second("Day " + n + " of " + total)),
    Dots({ data: Array.from({ length: total }, (_, i) => (i < n ? 1 : 0)), columns, gap: 0.35, color: GOLD, today: n - 1, label: "Days of the year so far", maxWidth: "infinity", height: height - 28 }));
};

widget = {
  layout: 2,
  settings: { weekStartsOn: { title: "Week starts on", type: "list", choices: ["Sunday", "Monday"], default: "Sunday" } },
  initialState: {},
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); }, // the date turns at midnight, with no code that runs then
  render(ctx) {
    const day = dayOf(ctx.now, ctx.timeZone), H = ctx.height - 40;
    if (ctx.family === "small") return VStack({ ...root, spacing: 8 },
      clock(ctx, 28, { height: 36 }),
      page(sayDay(day, ctx.locale, { weekday: "long" }), sayDay(day, ctx.locale, { month: "short", day: "numeric" }), 28, 28, { ...FULL, margin: { horizontal: -4, bottom: -4 } }));
    if (ctx.family === "medium") return HStack(root, today(ctx, day, 116));
    if (ctx.family === "extraWide") return HStack({ ...root, spacing: 32 },
      VStack({ spacing: 20, maxWidth: "infinity" }, today(ctx, day, 100), yearDots(ctx, day, H - 120, 27)),
      month(ctx, day, H));
    const top = 100, gap = 16, large = 318;
    return VStack({ ...root, spacing: gap }, today(ctx, day, top),
      month(ctx, day, (ctx.family === "large" ? H : large) - top - gap),
      ctx.family === "extraLarge" ? yearDots(ctx, day, H - large - gap, 27) : null);
  },
  extraWide: ctx => widget.render(ctx),
};
