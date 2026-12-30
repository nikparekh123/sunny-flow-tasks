// How a letter looks: the email's HTML, copied from the design's own emails (tables, inline styles, 600 wide), and the
// same words as plain text. Mail programs have no style sheets to rely on, so every piece carries its own styles.
export interface Num { v: string; label: string; tone?: 'up' | 'down' }
export interface Row { name: string; text: string; v: string; tone?: 'up' | 'down' }
export interface Item { t: string; b: string }
/** One letter's words. Anything left out simply does not appear. */
export interface Letter {
  title: string; date: string; preview: string; opening: string; watch: Item[];
  parts: { title: string; p: string[]; nums: Num[]; means?: string; rowsTitle?: string; rows?: Row[]; groupsTitle?: string; groups?: { name: string; v: string; tone?: 'up' | 'down' }[]; didTitle?: string; did?: string }[];
  one: { v: string; text: string } | null; weekTitle: string; week: [string, string][];
}
/** Sunny's own address, and the logo on it (the only picture in a letter): the sun, because a picture in an email cannot change at night. */
export const SITE = 'https://sunnyfi.co', SUN = `${SITE}/email/sun.png`;

const HELV = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;", GEO = "font-family:Georgia,'Times New Roman',serif;";
const INK = '#1B1C1F', GREY = '#6F7076', LINE = '#E1DBCE', TONE = { up: '#1B7A54', down: '#B23F48' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
// a short last word never stands alone on a line
const tidy = (s: string) => s.replace(/ (\S{1,6})$/, '\u00a0$1');
const txt = (top: number, font: string, size: number, line: number, weight: string, gap: string, color: string, s: string) =>
  `<div style="margin:0;padding-top:${top}px;${font}font-size:${size}px;line-height:${line}px;font-weight:${weight};letter-spacing:${gap};color:${color}">${s}</div>`;
const say = (top: number, size: number, line: number, color: string, s: string, bold = false) => txt(top, HELV, size, line, bold ? 'bold' : '400', '0', color, s);
const FULL = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"', NO = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const gap = (h: number) => `<div style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</div>`;
const tr = (top: number, bottom: number, s: string, attr = '') => `<tr><td class="px"${attr} style="padding:${top}px 40px ${bottom}px">${s}</td></tr>`;
const RULE = tr(32, 32, `<table ${FULL}><tr><td style="height:1px;line-height:1px;font-size:1px;background-color:${LINE}">&nbsp;</td></tr></table>`);
const head = (s: string) => txt(0, GEO, 30, 37, '400', '-0.4px', INK, esc(s));
const para = (s: string) => say(12, 16, 26, '#3A3B40', esc(tidy(s)));
const box = (title: string, s: string, top: number) => `${gap(top)}<table ${FULL} style=""><tr><td style="padding:18px 20px 20px;background-color:#F2EDE2;border-radius:14px">${say(0, 13, 18, GREY, esc(title), true)}${say(5, 16, 25, INK, esc(tidy(s)))}</td></tr></table>`;
// four numbers side by side; on a narrow phone they are a little smaller, so "+0.46%" still fits
const nums = (a: Num[]) => (a.length ? `${gap(20)}<table ${FULL} style=""><tr>${a.map((n) => `<td width="25%" valign="top" style="padding-right:8px">${say(0, 20, 26, n.tone ? TONE[n.tone] : INK, esc(n.v), true).replace('<div', '<div class="nm"')}${say(2, 13, 18, GREY, esc(n.label))}</td>`).join('')}${a.length < 4 ? `<td width="${(4 - a.length) * 25}%">&nbsp;</td>` : ''}</tr></table>` : '');
const edge = (i: number) => (i ? `;border-top:1px solid ${LINE}` : ';');
const rows = (a: Row[]) => `<table ${FULL} style="">${a.map((r, i) => `<tr><td valign="top" style="padding:16px 0${edge(i)}">${say(0, 17, 24, INK, esc(r.name), true)}${say(2, 15, 23, '#5B5D63', esc(tidy(r.text)))}</td><td align="right" valign="top" width="124" style="padding:16px 0${edge(i)}">${say(0, 20, 24, r.tone ? TONE[r.tone] : INK, esc(r.v), true)}</td></tr>`).join('')}</table>`;
const list = (a: { l: string; r: string; color: string; bold?: boolean }[]) => `<table ${FULL} style="">${a.map((x, i) => `<tr><td style="padding:10px 0${edge(i)}">${say(0, 16, 22, INK, esc(x.l))}</td><td align="right" style="padding:10px 0${edge(i)}">${say(0, 16, 22, x.color, esc(x.r), x.bold)}</td></tr>`).join('')}</table>`;
/** The page every email stands on. */
const page = (title: string, preview: string, card: string, foot: string) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title><style>@media only screen and (max-width:620px){.px{padding-left:24px!important;padding-right:24px!important}.st{display:block!important;width:auto!important}.gap{display:block!important;height:12px!important}}@media only screen and (max-width:400px){.nm{font-size:17px!important}}</style></head>
<body style="margin:0;padding:0;background-color:#EFEBE2"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFEBE2" style="background-color:#EFEBE2"><tr><td align="center" style="padding:28px 12px 32px"><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" class="w" bgcolor="#FBF9F4" style="width:100%;max-width:600px;margin:0 auto;background-color:#FBF9F4;border-radius:20px;overflow:hidden">${card}</table><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" class="w" style="width:100%;max-width:600px;margin:0 auto">${tr(24, 8, say(0, 12, 19, GREY, foot))}</table></td></tr></table>
</body></html>`;

/** The letter as an email. */
export function html(l: Letter, sun = SUN, app = SITE, settings = SITE) {
  const out = [`<tr><td class="px" align="center" style="padding:36px 40px 0"><img src="${sun}" width="36" height="36" alt="Sunny" style="display:block;margin:0 auto;border:0">${txt(14, GEO, 46, 52, '400', '-1px', INK, esc(l.title))}${say(6, 14, 20, GREY, esc(l.date))}</td></tr>`,
    `<tr><td class="px" style="padding:26px 40px 0"><table ${FULL}><tr><td style="height:3px;line-height:3px;font-size:1px;border-top:1px solid ${INK};border-bottom:1px solid ${INK}">&nbsp;</td></tr></table></td></tr>`,
    tr(30, 0, txt(0, GEO, 22, 34, '400', '-0.1px', INK, esc(tidy(l.opening))))];
  if (l.watch.length) out.push(RULE, tr(0, 0, `${head('What to watch')}<table ${FULL} style="">${l.watch.map((w, i) => `<tr><td valign="top" width="34" style="padding-top:20px">${say(0, 16, 24, TONE.up, String(i + 1), true)}</td><td style="padding-top:20px">${say(0, 17, 24, INK, esc(w.t), true)}${say(3, 16, 25, '#3A3B40', esc(tidy(w.b)))}</td></tr>`).join('')}</table>`));
  for (const s of l.parts) {
    let b = `${head(s.title)}${s.p.map(para).join('')}${nums(s.nums)}${s.means ? box('What it means for you', s.means, 22) : ''}`;
    if (s.rows?.length) b += `${gap(26)}${say(0, 19, 26, INK, esc(s.rowsTitle!), true)}${gap(2)}${rows(s.rows)}`;
    const did = s.did ? box(s.didTitle!, s.did, 20) : '';
    if (s.groups?.length) { out.push(RULE, tr(0, 0, b)); b = `${say(0, 19, 26, INK, esc(s.groupsTitle!), true)}${gap(4)}${list(s.groups.map((g) => ({ l: g.name, r: g.v, color: g.tone ? TONE[g.tone] : INK, bold: true })))}`; }
    out.push(RULE, tr(0, 0, b + did));
  }
  out.push('<tr><td style="height:36px;line-height:36px;font-size:1px">&nbsp;</td></tr>');
  if (l.one) out.push(`<tr><td class="px" align="center" style="padding:36px 40px;background-color:${INK}">${say(0, 13, 18, '#A9ABB1', 'One number to remember', true)}${txt(10, HELV, 60, 68, 'bold', '-2px', '#FBF9F4', esc(l.one.v))}${say(6, 16, 25, '#D6D7DA', esc(tidy(l.one.text)))}</td></tr>`);
  if (l.week.length) out.push(tr(l.one ? 36 : 0, 0, `${head(l.weekTitle)}${gap(8)}${list(l.week.map(([d, t]) => ({ l: d, r: t, color: '#5B5D63' })))}`));
  out.push(tr(36, 44, `<table ${NO}><tr><td bgcolor="${INK}" style="background-color:${INK};border-radius:12px"><a href="${app}" style="display:inline-block;padding:15px 28px;${HELV}font-size:16px;line-height:20px;font-weight:bold;color:#FBF9F4;text-decoration:none">Open Sunny</a></td></tr></table>`));
  return page(l.title, l.preview, out.join(''), `You get this because you are a Sunny client. <a href="${settings}" style="color:${GREY};text-decoration:underline">Change what you get</a><br>Percentages only, on purpose: email is less private than the app. This is a summary, not advice.`);
}
/** The same letter as plain text, for readers without HTML. */
export function plain(l: Letter) {
  const o: string[] = [l.title, l.date, '', l.opening];
  const h = (t: string) => o.push('', t.toUpperCase(), '');
  if (l.watch.length) { h('What to watch'); l.watch.forEach((w, i) => o.push(`${i + 1}. ${w.t} ${w.b}`)); }
  for (const s of l.parts) {
    h(s.title); o.push(...s.p);
    if (s.nums.length) o.push('', s.nums.map((n) => `${n.label}: ${n.v}`).join('  |  '));
    if (s.means) o.push('', `What it means for you: ${s.means}`);
    if (s.rows?.length) { o.push('', `${s.rowsTitle}:`); for (const r of s.rows) o.push(`- ${r.name}, ${r.v}. ${r.text}`); }
    if (s.groups?.length) { o.push('', `${s.groupsTitle}:`); for (const g of s.groups) o.push(`- ${g.name}: ${g.v}`); }
    if (s.did) o.push('', `${s.didTitle}: ${s.did}`);
  }
  if (l.one) { h('One number to remember'); o.push(l.one.v, l.one.text); }
  if (l.week.length) { h(l.weekTitle); for (const [d, t] of l.week) o.push(`${d}: ${t}`); }
  o.push('', `Open Sunny: ${SITE}`, '', 'You get this because you are a Sunny client. Percentages only, on purpose: email is less private than the app. This is a summary, not advice.');
  return o.join('\n').replace(/\u00a0/g, ' ');
}
/** The login code email, as a pattern: dots where the code goes, and no "asked for" line, because nobody asked. */
export function codeMail(code: string, asked = '', sun = SUN) {
  const p = (top: number, size: number, line: number, color: string, s: string, bottom = 0) => tr(top, bottom, say(0, size, line, color, s));
  return page('Sunny', 'It works for 10 minutes.', [
    tr(28, 24, `<table ${FULL} style=""><tr><td valign="middle"><table ${NO}><tr><td valign="middle" style="padding-right:12px"><img src="${sun}" width="28" height="28" alt="" style="display:block;border:0"></td><td valign="middle">${txt(0, GEO, 20, 26, '400', '0', INK, 'Sunny')}</td></tr></table></td><td align="right" valign="middle">${say(0, 14, 20, GREY, 'Login')}</td></tr></table>`),
    tr(12, 0, txt(0, GEO, 34, 41, '400', '-0.5px', INK, 'Your login code')),
    tr(24, 0, `<table ${FULL}><tr><td align="center" bgcolor="#F2EDE2" style="padding:30px 10px;background-color:#F2EDE2;border-radius:16px;${HELV}font-size:44px;line-height:50px;font-weight:bold;letter-spacing:10px;color:${INK}">${esc(code)}</td></tr></table>`),
    p(24, 16, 25, INK, 'Type it into Sunny. It works for 10 minutes, and only once.'), asked ? p(10, 14, 21, '#5B5D63', esc(asked)) : '', RULE,
    p(0, 14, 21, '#5B5D63', `<b style="color:${INK}">Not you?</b> Don’t share the code with anyone, and tell Sunny. Nobody from Sunny will ever ask you for it. This email has no links on purpose.`, 40)].join(''), 'Sent because someone asked to log in with this email.');
}
