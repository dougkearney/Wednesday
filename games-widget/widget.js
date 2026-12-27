// The next Warriors, 49ers and Valkyries games, soonest first, each with its TV channel.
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
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const WHITE = "#FFFFFF", HOUR = 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const { ground, well, accent, t, second, round, root } = system({
  ground: { light: "#0B4A5E", dark: "#072F3D" }, well: { light: "#176B82", dark: "#0F4A5C" }, ink: WHITE,
  gray: "#FFFFFFCC", accent: { light: "#C2208F", dark: "#B01C82" }, muted: "#FFFFFFB3",
});

// local: the 2026-27 home channel of the Warriors, which ESPN's feed leaves out. It is added when no national channel is listed, or only NBA TV.
const TEAMS = [
  { key: "warriors", name: "Warriors", path: "basketball/nba", id: "gs", ball: "basketball", lasts: 3, local: "NBCS Bay Area" },
  { key: "niners", name: "49ers", path: "football/nfl", id: "sf", ball: "football", lasts: 4 },
  { key: "valkyries", name: "Valkyries", path: "basketball/wnba", id: "gs", ball: "basketball", lasts: 3 },
];
const SHORT = { "Trail Blazers": "Blazers", Timberwolves: "Wolves", Buccaneers: "Bucs" };
// Out-of-market packages are no channel, and the other team's local channel does not show here.
const PACKAGE = /league pass|sunday ticket/i;

const slim = (reply, local) => {
  const team = reply?.team;
  if (!team) throw new Error("No team in the reply");
  const games = (team.nextEvent ?? []).map(event => {
    const c = event.competitions?.[0] ?? {}, sides = c.competitors ?? [];
    const us = sides.find(s => String(s.team?.id ?? s.id) === String(team.id)), them = sides.find(s => s !== us);
    const other = us?.homeAway === "home" ? "Away" : "Home";
    const tv = (c.broadcasts ?? []).filter(b => !/radio/i.test(b.type?.shortName ?? "") && b.market?.type !== other)
      .map(b => b.media?.shortName).filter(n => n && !PACKAGE.test(n));
    if (local && !tv.includes(local) && tv.every(n => n === "NBA TV")) tv.unshift(local);
    const rival = them?.team?.shortDisplayName ?? them?.team?.displayName ?? "TBD";
    return { id: String(event.id), at: Date.parse(event.date), timed: (event.timeValid ?? c.timeValid) !== false, done: c.status?.type?.state === "post",
      home: us?.homeAway === "home", rival: SHORT[rival] ?? rival, venue: c.venue?.fullName ?? "", tv: [...new Set(tv)].slice(0, 3) };
  }).filter(g => g.at && !g.done);
  return { game: games[0] ?? null, record: team.record?.items?.[0]?.summary ?? "", standing: ["home", "road"].map(type => [type, team.record?.items?.find(i => i.type === type)?.summary]).filter(p => p[1]).map(([type, sum]) => (type === "home" ? "Home " : "Away ") + sum).join(" · ") };
};

// Soonest first. A team with no game to come stands last.
const board = ctx => TEAMS.map(team => {
  const d = ctx.state.teams?.[team.key] ?? {}, g = d.game && d.game.at + team.lasts * HOUR > ctx.now ? d.game : null;
  return { ...team, ...d, game: g, live: !!g && g.timed && g.at <= ctx.now };
}).sort((a, b) => (a.game?.at ?? Infinity) - (b.game?.at ?? Infinity));

const dayText = (ctx, g) => { const n = dayOf(g.at, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : sayDay(dayOf(g.at, ctx.timeZone), ctx.locale); };
const timeText = (ctx, g) => (g.timed ? formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: ctx.timeZone }).format(g.at) : "Time TBD");
const when = (ctx, x) => (x.live ? "Live now" : dayText(ctx, x.game) + " · " + timeText(ctx, x.game));
// Small has one short line: the weekday within a week, else the date.
const brief = (ctx, g) => { const day = dayOf(g.at, ctx.timeZone), n = day - dayOf(ctx.now, ctx.timeZone); return (n === 0 ? "Today" : sayDay(day, ctx.locale, n < 7 ? { weekday: "short" } : { month: "short", day: "numeric" })) + " " + (g.timed ? timeText(ctx, g) : "TBD"); };
const versus = g => (g.home ? "vs " : "at ") + g.rival;
const channels = (g, glue, most = 3) => (g.tv?.length ? g.tv.slice(0, most).join(glue) : "TV TBA");
const open = (x, props, ...kids) => Link("https://www.espn.com/" + x.path.split("/")[1] + "/game/_/gameId/" + x.game.id, props, ...kids);

// The motif: a flat TV screen that holds the channel.
const sign = (text, font, first, o) => t(text, font, "bold", { color: WHITE, background: first ? accent : well, cornerRadius: 10, padding: { horizontal: 6 }, minScale: 0.7, ...o });
const ball = (x, font) => Icon(x.ball, { font, style: "duotone", color: WHITE, fill: x.ball === "football" ? "#A65428" : "#E06C1F" });

const row = (ctx, height, first) => (x, i) => {
  const line = HStack({ spacing: 10, height, ...LEFT }, ball(x, 17),
    VStack({ align: "leading", spacing: 4, ...LEFT },
      t(x.game ? x.name + " " + versus(x.game) : x.name, 13, "semibold"),
      second(x.game ? when(ctx, x) : "No game scheduled", 13)),
    x.game ? sign(channels(x.game, "\n", 2), 13, first && i === 0, { width: 108, height: 32, lineLimit: 2, lineGap: 0, textAlign: "center" }) : null);
  return x.game ? open(x, { height, maxWidth: "infinity" }, line) : line;
};

const refresh = () => round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "topTrailing" });
const hero = (ctx, x, height, wide) => VStack({ align: "leading", spacing: 6, height, ...LEFT },
  HStack({ spacing: 8, height: 34, maxWidth: "infinity" }, ball(x, 28), t(x.name, 20, "semibold", LEFT), wide ? null : refresh()),
  open(x, { maxWidth: "infinity" }, VStack({ align: "leading", spacing: 6, ...LEFT },
    t(versus(x.game), 34, "bold", { minScale: 0.7, accentable: true, ...LEFT }),
    t(when(ctx, x), 20, "semibold"),
    second(x.game.venue || " ", 15))),
  Spacer({ minLength: 0 }),
  sign(channels(x.game, " · "), 20, true, { height: 44, maxWidth: "infinity", cornerRadius: wide ? "concentric" : 16 }));

const season = (list, height, wide) => VStack({ align: "leading", spacing: 8, height, maxWidth: "infinity" },
  HStack({ height: wide ? 32 : 20, maxWidth: "infinity" }, t("Season records", 15, "semibold", LEFT), wide ? refresh() : null),
  list.map(x => HStack({ spacing: 10, height: (height - (wide ? 56 : 44)) / 3, maxWidth: "infinity" },
    t(x.name, 15, "regular", { width: 80, frameAlign: "leading" }), second(x.standing || (x.record ? " " : "Not started"), 13, { minScale: 0.8, ...LEFT }), t(x.record || "–", 15, "semibold", { monospacedDigit: true }))));

const calm = (ctx, words) => VStack({ ...root, spacing: 8 }, Icon("basketball", { font: 40, style: "duotone", color: WHITE, fill: "#E06C1F" }), t(words, 15, "semibold"));

widget = {
  layout: 2,
  initialState: { teams: null },
  refreshMinutes: 60,
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  async load(ctx) {
    const got = await Promise.allSettled(TEAMS.map(async team => {
      const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/" + team.path + "/teams/" + team.id);
      if (!r.ok) throw new Error("HTTP " + r.status + " for " + team.key + ": " + (await r.text()).slice(0, 200));
      return slim(await r.json(), team.local);
    }));
    if (got.every(g => g.status === "rejected")) throw got[0].reason;
    const teams = { ...ctx.state.teams };   // a team whose request failed keeps its last game
    got.forEach((g, i) => { if (g.status === "fulfilled") teams[TEAMS[i].key] = g.value; });
    ctx.state.teams = teams;
  },
  timeline(ctx) {
    const turns = board(ctx).filter(x => x.game).flatMap(x => [x.game.at - HOUR, x.game.at + 1000, x.game.at + x.lasts * HOUR + 1000]);
    return [...midnights(ctx.now), ...turns.filter(at => at > ctx.now && at < ctx.now + 3 * DAY).map(at => ({ at, state: {} }))].sort((a, b) => a.at - b.at);
  },
  relevantNow(ctx) { const x = board(ctx)[0]; return !!x.game && x.game.at - HOUR <= ctx.now; },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  render(ctx) {
    if (!ctx.state.teams) return calm(ctx, "Next games");
    const list = board(ctx), x = list[0], f = ctx.family, H = ctx.height - 40;
    if (f === "medium") return VStack({ ...root, spacing: 0 }, List({ id: "games", spacing: 8 }, list.map(row(ctx, (H - 17) / 3, true))));
    if (!x.game) return calm(ctx, "No games scheduled");
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 2 },
      HStack({ spacing: 6, height: 20 }, ball(x, 17), t(x.name, 15, "semibold")),
      open(x, { height: 32, maxWidth: "infinity" }, t(versus(x.game), 20, "bold", { minScale: 0.7, accentable: true, height: 32, ...LEFT })),
      second(x.live ? "Live now" : brief(ctx, x.game), 15, { minScale: 0.85 }),
      Spacer({ minLength: 0 }),
      sign(channels(x.game, "\n", 2), 13, true, { height: 40, maxWidth: "infinity", lineLimit: 2, lineGap: 0, textAlign: "center" }));
    const rest = List({ id: "games", spacing: 0 }, list.slice(1).map(row(ctx, 52, false)));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, hero(ctx, x, H, true), VStack({ spacing: 16, ...FULL }, season(list, H - 120, true), VStack({ height: 104 }, rest)));
    if (f === "large") return VStack({ ...root, spacing: 14 }, hero(ctx, x, 200), rest);
    return VStack({ ...root, spacing: 16 }, hero(ctx, x, 208), VStack({ height: 104, maxWidth: "infinity" }, rest), season(list, H - 344));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const x = board(ctx)[0]; return VStack({ spacing: 0 }, Icon(x.ball, { font: 20, style: "fill", label: x.name }), Text(x.live ? "Live" : x.game ? sayDay(dayOf(x.game.at, ctx.timeZone), ctx.locale, { weekday: "short" }) : "–", { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const x = board(ctx)[0]; return x.game ? VStack({ align: "leading", spacing: 0, ...LEFT },
      Text(x.name + " " + versus(x.game), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text(when(ctx, x), { font: 15, lineLimit: 1, minScale: 0.6 }), Text(channels(x.game, " · "), { font: 15, lineLimit: 1, minScale: 0.6 })) : Text("No games scheduled", { font: 15, lineLimit: 1, minScale: 0.6 }); },
    inline: ctx => { const x = board(ctx)[0]; return Text(!x.game ? "No games scheduled" : x.name + " " + (x.live ? "live now" : sayDay(dayOf(x.game.at, ctx.timeZone), ctx.locale, { weekday: "short" }) + " " + (x.game.timed ? timeText(ctx, x.game) : "")), { lineLimit: 1 }); },
  },
};
