'use strict';
// Picture cards: the photo large in the background (city, cover, profile picture) with calm white text on top.
const M = require('./media'), C = require('../config');
const { sharp, svg, esc } = M;
const RED = '#ff5a4d', YELLOW = '#ffc93c', BLUE = '#5aa9ff', GREEN = '#3ecf8e', DARK = '#0b0d10';
const FONT = 'Segoe UI, Noto Sans, Arial', nf = n => (Number(n) >= 1e15 ? '∞' : Number(n).toLocaleString('en-US'));

// ── Font: rough widths of Segoe UI Bold (in 1/100 of the font size, slightly too large on purpose) ──
const W = {}; for (const [w, s] of [[30, "iljI.,:;'!|°· ()[]"], [40, 'ftr-/*"'], [50, 'szcJ?'], [60, 'aeovxyk0123456789LFETSZ€%'], [64, 'bdghnpquBPRKXYVCß+=<>#'], [74, 'ADGHNOQUÄÖÜ&'], [94, 'mwMW@…']]) for (const c of s) W[c] = w;
const width = (t, size) => [...String(t)].reduce((a, c) => a + (W[c] ?? (c.codePointAt(0) > 0x2000 ? 105 : 66)), 0) / 100 * size;
const clean = s => String(s || '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim() || '?';
/** Text that never gets wider than max: smaller first, then shortened */
function T(x, y, size, t, { w = 400, a = 'start', o = 1, max = 0, f = '#fff' } = {}) {
    t = String(t); if (max && width(t, size) > max) { const s = Math.max(size * 0.62, size * max / width(t, size)); if (width(t, s) > max) { while (width(t + '…', s) > max && t.length > 1) t = [...t].slice(0, -1).join(''); t = t.trim() + '…'; } size = s; }
    return `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="${w}" font-size="${size.toFixed(1)}" text-anchor="${a}" fill="${f}"${o < 1 ? ` opacity="${o}"` : ''}>${esc(t)}</text>`;
}
function lines(t, size, max, n) { const out = ['']; for (const w of String(t).split(' ')) { const l = out.at(-1), c = l ? l + ' ' + w : w; if (width(c, size) <= max || !l) out[out.length - 1] = c; else out.push(w); } if (out.length > n) { out.length = n; out[n - 1] += ' …'; } return out; }
const rect = (x, y, w, h, f, r = 0, o = 1) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + f + '" opacity="' + o + '"/>';
const disc = (x, y, r, f, o = 1) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '" opacity="' + o + '"/>';
const bar = (x, y, w, h, part, f = '#fff') => rect(x, y, w, h, '#fff', h / 2, 0.25) + (part > 0 ? rect(x, y, Math.max(h, w * Math.min(1, part)), h, f, h / 2) : '');

// ── Background and photos ──
const TINTS = ['#35505f', '#5a4632', '#3f5540', '#5b3a3a', '#46506a', '#4d5357', '#6a5230', '#2f5555'];
const tint = s => TINTS[[...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7) % TINTS.length];
/** Blurred, darkened photo; without a photo a calm colour */
async function back(pic, w, h, { name = '', dark = 0.5, blur = 30 } = {}) {
    if (!pic) return sharp(svg(w, h, rect(0, 0, w, h, tint(name)) + rect(0, 0, w, h, DARK, 0, 0.18))).png().toBuffer();
    const small = await sharp(pic).rotate().resize(Math.round(w / 4), Math.round(h / 4), { fit: 'cover' }).flatten({ background: '#777' }).blur(Math.max(0.5, blur / 4)).modulate({ saturation: 1.1 }).png().toBuffer();
    return sharp(await sharp(small).resize(w, h, { kernel: 'cubic' }).png().toBuffer()).composite([{ input: svg(w, h, rect(0, 0, w, h, DARK, 0, dark)) }]).png().toBuffer();
}
const cut = async (b, w, h, r = 0, position = 'centre') => { const i = sharp(await sharp(b).rotate().resize(w, h, { fit: 'cover', position }).ensureAlpha().png().toBuffer()); return r ? i.composite([{ input: svg(w, h, rect(0, 0, w, h, '#000', r)), blend: 'dest-in' }]).png().toBuffer() : i.png().toBuffer(); };
/** Round profile picture, otherwise the first letter */
async function face(pic, name, cx, cy, r) {
    if (pic) return { input: await cut(pic, 2 * r, 2 * r, r), left: Math.round(cx - r), top: Math.round(cy - r) };
    return disc(cx, cy, r, '#fff', 0.24) + T(cx, cy + r * 0.34, r * 0.95, [...clean(name)][0].toUpperCase(), { a: 'middle', w: 600 });
}
async function out(w, h, bg, parts) {
    const layers = []; let s = ''; const flush = () => { if (s) layers.push({ input: svg(w, h, s), left: 0, top: 0 }); s = ''; };
    for (const p of parts.flat()) if (typeof p === 'string') s += p; else if (p) { flush(); layers.push(p); } flush();
    return sharp(bg).composite(layers).flatten({ background: DARK }).jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toBuffer();
}

// ── Weather icons ──
const KIND = c => (c <= 1 ? 'sun' : c <= 3 ? 'cloud' : c <= 48 ? 'fog' : [71, 73, 75, 77, 85, 86].includes(c) ? 'snow' : c >= 95 ? 'storm' : 'rain');
const stroke = (d, s, w = 3.6) => '<path d="' + d + '" stroke="#fff" stroke-width="' + (w * s).toFixed(1) + '" stroke-linecap="round" fill="none"/>';
const cloud = (x, y, s) => '<path transform="translate(' + x + ' ' + y + ') scale(' + (s * 0.14).toFixed(3) + ')" d="M-150 90A90 90 0 0 1-150-90 130 130 0 0 1 95-110 100 100 0 0 1 160 90Z" fill="#fff"/>';
function icon(k, x, y, s) {
    if (k === 'sun') return disc(x, y, 13 * s, '#fff') + [0, 45, 90, 135, 180, 225, 270, 315].map(a => '<g transform="rotate(' + a + ' ' + x + ' ' + y + ')">' + stroke('M' + x + ' ' + (y - 19 * s) + 'v' + -7 * s, s) + '</g>').join('');
    if (k === 'snow') return [0, 60, 120].map(a => '<g transform="rotate(' + a + ' ' + x + ' ' + y + ')">' + stroke('M' + x + ' ' + (y - 24 * s) + 'v' + 48 * s + 'M' + (x - 6 * s) + ' ' + (y - 21 * s) + 'l' + 6 * s + ' ' + 6 * s + 'l' + 6 * s + ' ' + -6 * s + 'M' + (x - 6 * s) + ' ' + (y + 21 * s) + 'l' + 6 * s + ' ' + -6 * s + 'l' + 6 * s + ' ' + 6 * s, s, 3) + '</g>').join('');
    if (k === 'fog') return [-14, 0, 14].map((d, i) => stroke('M' + (x - (i === 1 ? 24 : 18) * s) + ' ' + (y + d * s) + 'h' + (i === 1 ? 48 : 36) * s, s, 4.5)).join('');
    if (k === 'rain') return cloud(x, y - 5 * s, s) + [-11, 2, 15].map(d => stroke('M' + (x + d * s) + ' ' + (y + 14 * s) + 'l' + -5 * s + ' ' + 11 * s, s)).join('');
    if (k === 'storm') return cloud(x, y - 6 * s, s) + '<path transform="translate(' + x + ' ' + (y + 15 * s) + ') scale(' + s + ')" d="M4-11-8 4h7l-3 11L9-1H2l5-10Z" fill="' + YELLOW + '" stroke="' + DARK + '" stroke-opacity=".55" stroke-width="1.6"/>';
    return cloud(x, y, s);
}
/** photo: { data, credit } or null */
async function weather({ city, code, temp, feels, wind, days, label, photo }) {
    const r = Math.round, pic = photo?.data, shade = '<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="' + DARK + '" stop-opacity=".42"/><stop offset=".28" stop-color="' + DARK + '" stop-opacity=".18"/><stop offset=".55" stop-color="' + DARK + '" stop-opacity=".5"/><stop offset="1" stop-color="' + DARK + '" stop-opacity=".9"/></linearGradient></defs><rect width="1080" height="1080" fill="url(#s)"/>';
    const bg = pic ? await cut(pic, 1080, 1080, 0, await sharp(pic).metadata().then(d => (d.height > d.width ? 'top' : 'centre'))) : svg(1080, 1080, rect(0, 0, 1080, 1080, { sun: '#8a6234', cloud: '#4c5f6e', rain: '#384f63', snow: '#58718a', storm: '#363b48', fog: '#5a6165' }[KIND(code)]));
    return out(1080, 1080, bg, [pic ? shade : '', T(70, 135, 76, clean(city), { w: 700, max: 940 }), pic ? '' : icon(KIND(code), 800, 400, 6), T(62, 740, 300, r(temp) + '°', { w: 700 }), T(1010, 665, 56, label || '', { w: 600, a: 'end', max: 420 }), T(1010, 725, 38, 'Feels like ' + r(feels) + '°, wind ' + r(wind) + ' km/h', { a: 'end', o: 0.9 }),
        rect(70, 800, 940, 2, '#fff', 0, 0.3), days.slice(0, 4).map((d, i) => T(70 + i * 245, 865, 38, d.day, { o: 0.85 }) + icon(KIND(d.code), 100 + i * 245, 930, 1.5) + T(162 + i * 245, 944, 46, r(d.max) + '°', { w: 600 }) + T(162 + i * 245, 994, 36, r(d.min) + '°', { o: 0.75 })).join(''), photo?.credit ? T(70, 1050, 22, photo.credit, { o: 0.65, max: 940 }) : '']);
}

const mmss = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
async function song({ title, artist, seconds, cover }) {
    const t = lines(clean(title), 70, 940, 2);
    return out(1080, 1080, await back(cover, 1080, 1080, { name: title, dark: 0.45, blur: 44 }), [
        disc(770, 390, 296, '#121212') + [270, 246, 222, 198, 174, 150].map(r => '<circle cx="770" cy="390" r="' + r + '" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="2"/>').join('') + disc(770, 390, 108, RED) + disc(770, 390, 13, '#121212'),
        cover ? { input: await cut(cover, 640, 640, 14), left: 70, top: 70 } : rect(70, 70, 640, 640, tint(title), 14) + '<path d="M330 500V280l150-34v210" fill="none" stroke="#fff" stroke-width="18"/>' + disc(294, 500, 40, '#fff') + disc(444, 456, 40, '#fff'),
        t.map((l, i) => T(70, (t.length > 1 ? 815 : 860) + i * 84, 70, l, { w: 700, max: 940 })).join(''), T(70, 1000, 44, clean(artist), { o: 0.85, max: 760 }), T(1010, 1000, 44, mmss(seconds), { a: 'end', w: 600 })]);
}

/** Pokémon as a shadow, with a name the solution in colour */
async function pokemon({ pic, name }) {
    const { sharp } = require('./media'), size = 760, art = await sharp(pic).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().png().toBuffer();
    const show = name ? art : await sharp({ create: { width: size, height: size, channels: 3, background: '#0b1220' } }).joinChannel(await sharp(art).extractChannel(3).toBuffer()).png().toBuffer();
    const bg = '<defs><radialGradient id="g" cx="50%" cy="44%" r="70%"><stop offset="0" stop-color="#7fb2dc"/><stop offset="1" stop-color="#1f4a75"/></radialGradient></defs><rect width="1080" height="1080" fill="url(#g)"/>';
    return out(1080, 1080, await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">${bg}</svg>`)).png().toBuffer(), [{ input: show, left: 160, top: 70 }, T(540, 975, name ? 92 : 68, name ? clean(name) : 'Who\'s that Pokémon?', { w: 700, a: 'middle', max: 960 })]);
}

/** Wide card: profile picture on the left, content on the right */
const wide = async (pic, name, parts) => out(1200, 480, await back(pic, 1200, 480, { name }), [await face(pic, name, 210, 240, 150), ...parts]);
const profile = ({ name, pic, level, rank, xp, next, coins, count }) => wide(pic, name, [T(420, 190, 84, clean(name), { w: 700, max: 440 }), T(1140, 190, 58, 'Level ' + level, { w: 600, a: 'end' }), T(420, 252, 40, rank, { o: 0.88 }), T(1140, 252, 38, nf(xp) + ' / ' + nf(next) + ' XP', { a: 'end', o: 0.88, max: 500 }), bar(420, 290, 720, 34, xp / next), T(420, 395, 42, nf(coins) + ' Coins', { w: 600, max: 430 }), T(1140, 395, 42, nf(count) + ' commands', { a: 'end', o: 0.88 })]);
const money = ({ name, pic, wallet, bank }) => wide(pic, name, [T(420, 120, 44, clean(name), { o: 0.9, max: 700 }), T(414, 245, 124, nf(wallet + bank), { w: 700, max: 560 }), T(1140, 245, 48, 'Coins', { a: 'end', o: 0.88 }), rect(420, 295, 720, 2, '#fff', 0, 0.3), T(420, 355, 36, 'Wallet', { o: 0.8 }), T(420, 412, 50, nf(wallet), { w: 600, max: 340 }), T(790, 355, 36, 'Bank', { o: 0.8 }), T(790, 412, 50, nf(bank), { w: 600, max: 340 })]);
const levelup = ({ name, pic, level, rank }) => wide(pic, name, [T(420, 150, 52, clean(name), { o: 0.92, max: 700 }), T(412, 300, 150, 'Level ' + level, { w: 700, max: 720 }), T(420, 385, 46, rank, { o: 0.88 })]);
const welcome = ({ name, pic, group, count, bye }) => wide(pic, name, [T(420, 150, 48, bye ? 'Goodbye' : 'Welcome', { o: 0.92 }), T(414, 262, 104, clean(name), { w: 700, max: 720 }), rect(420, 305, 720, 2, '#fff', 0, 0.3), T(420, 375, 44, clean(group), { w: 600, max: 720 }), T(420, 428, 36, bye ? '' + nf(count) + ' members left' : 'Member no. ' + nf(count), { o: 0.88 })]);

async function ranking({ title, unit, rows, me }) {
    rows = rows.slice(0, 8); const h = Math.min(168, 830 / rows.length), r = Math.min(53, h * 0.38), parts = [T(70, 135, 72, title, { w: 700, max: 700 }), T(1010, 132, 40, unit, { a: 'end', o: 0.8 })];
    for (const [i, p] of rows.entries()) { const y = 190 + h * (i + 0.5); parts.push(i ? rect(240, y - h / 2, 770, 2, '#fff', 0, 0.2) : '', T(92, y + 17, 48, i + 1, { w: 600, a: 'middle', f: i ? '#fff' : YELLOW }), await face(p.pic, p.name, 180, y, Math.round(r)), T(262, y + 18, 50, clean(p.name), { w: 600, max: 460 }), T(1010, y + 18, 48, nf(p.value), { a: 'end', max: 270 })); }
    if (me) parts.push(T(70, 1052, 32, me, { o: 0.85 }));
    return out(1080, 1080, await back(rows[0].pic, 1080, 1080, { name: rows[0].name, blur: 44, dark: 0.55 }), parts);
}

/** Two people side by side: photo A on the left, photo B on the right in the background */
async function two(a, b, w, h) { const half = w / 2, [l, r] = await Promise.all([back(a.pic, half, h, { name: a.name }), back(b.pic, half, h, { name: b.name })]); return sharp({ create: { width: w, height: h, channels: 3, background: DARK } }).composite([{ input: l, left: 0, top: 0 }, { input: r, left: half, top: 0 }]).png().toBuffer(); }
const heart = (x, y, s, f = RED) => '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M0 30C-46-2-34-34-14-34-6-34-1-29 0-23 1-29 6-34 14-34 34-34 46-2 0 30Z" fill="' + f + '"/>';
const pair = async (a, b, mid) => out(1200, 640, await two(a, b, 1200, 640), [await face(a.pic, a.name, 230, 270, 150), await face(b.pic, b.name, 970, 270, 150), T(230, 500, 48, clean(a.name), { w: 600, a: 'middle', max: 380 }), T(970, 500, 48, clean(b.name), { w: 600, a: 'middle', max: 380 }), ...mid]);
const ship = ({ a, b, pct }) => pair(a, b, [T(600, 312, 124, pct + ' %', { w: 700, a: 'middle', max: 400 }), bar(150, 560, 900, 30, pct / 100, RED)]);
const couple = ({ a, b, title, sub }) => pair(a, b, [heart(600, 265, 2.6), T(600, 585, 44, title + (sub ? ' ' + sub : ''), { a: 'middle', o: 0.95, max: 1000 })]);

// ── Games ──
const names = async (a, b, turn, y, fa, fb, pics) => [await face(pics[0], a, 110, y, 50), await face(pics[1], b, 970, y, 50), T(185, y + 16, 46, clean(a), { w: 600, max: 330, o: turn === 1 ? 0.55 : 1 }), T(895, y + 16, 46, clean(b), { w: 600, a: 'end', max: 330, o: turn === 0 ? 0.55 : 1 }), rect(60, y + 72, 455, 10, fa, 5, turn === 1 ? 0.25 : 1), rect(565, y + 72, 455, 10, fb, 5, turn === 0 ? 0.25 : 1)];
async function ttt({ board, a, b, turn, line, pics = [] }) {
    const X = 210, S = 220, Y = 60; let s = [1, 2].map(i => rect(X + i * S - 3, Y, 6, 3 * S, '#fff', 3, 0.55) + rect(X, Y + i * S - 3, 3 * S, 6, '#fff', 3, 0.55)).join('');
    board.forEach((v, i) => { const x = X + (i % 3 + 0.5) * S, y = Y + (Math.floor(i / 3) + 0.5) * S, o = line && !line.includes(i) ? 0.3 : 1; s += v === 'X' ? '<path d="M' + (x - 58) + ' ' + (y - 58) + 'l116 116m0-116l-116 116" stroke="' + RED + '" stroke-width="28" stroke-linecap="round" opacity="' + o + '"/>' : v === 'O' ? '<circle cx="' + x + '" cy="' + y + '" r="62" fill="none" stroke="' + BLUE + '" stroke-width="28" opacity="' + o + '"/>' : line ? '' : T(x, y + 24, 66, i + 1, { a: 'middle', o: 0.4 }); });
    return out(1080, 960, await back(pics[turn === 1 ? 1 : 0], 1080, 960, { name: turn === 1 ? b : a, dark: 0.68, blur: 44 }), [s, ...await names(a, b, turn, 830, RED, BLUE, pics)]);
}
async function four({ board, a, b, turn, win = [], pics = [] }) {
    const S = 126, X = 99, Y = 40, on = new Set(win.map(String)); let s = rect(X - 14, Y - 14, 7 * S + 28, 6 * S + 28, DARK, 26, 0.45);
    board.forEach((r, y) => r.forEach((v, x) => { const cx = X + (x + 0.5) * S, cy = Y + (y + 0.5) * S; s += disc(cx, cy, 52, v === 1 ? RED : v === 2 ? YELLOW : '#fff', v ? (on.size && !on.has(y + ',' + x) ? 0.35 : 1) : 0.13); if (on.has(y + ',' + x)) s += '<circle cx="' + cx + '" cy="' + cy + '" r="34" fill="none" stroke="#fff" stroke-width="8"/>'; }));
    s += [1, 2, 3, 4, 5, 6, 7].map(i => T(X + (i - 0.5) * S, 858, 40, i, { a: 'middle', o: 0.8 })).join('');
    return out(1080, 1080, await back(pics[turn], 1080, 1080, { name: turn ? b : a, dark: 0.62, blur: 44 }), [s, ...await names(a, b, turn, 960, RED, YELLOW, pics)]);
}

/** Price chart: points = prices, old → new */
async function chart({ name, symbol, price, change, points, logo, span }) {
    const lo = Math.min(...points), hi = Math.max(...points), up = change >= 0, f = up ? GREEN : RED, X = 60, Wd = 1080, Y = 300, H = 230, at = (v, i) => [X + i / (points.length - 1) * Wd, Y + H - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * H], p = points.map((v, i) => at(v, i).map(n => n.toFixed(1)).join(' ')), eur = v => v.toLocaleString('en-US', { maximumFractionDigits: v < 1 ? 6 : 2, minimumFractionDigits: v < 1 ? 0 : 2 }) + ' €';
    const [ex, ey] = at(points.at(-1), points.length - 1);
    return out(1200, 640, await back(logo, 1200, 640, { name, dark: 0.72, blur: 60 }), [logo ? { input: await cut(logo, 110, 110, 55), left: 60, top: 55 } : '', T(logo ? 195 : 60, 105, 56, name, { w: 700, max: 470 }), T(logo ? 195 : 60, 155, 38, symbol, { o: 0.8 }), T(1140, 110, 68, eur(price), { w: 700, a: 'end', max: 460 }), T(1140, 165, 42, '24 h ' + (up ? '+' : '−') + Math.abs(change).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %', { a: 'end', w: 600, f }),
        '<path d="M' + X + ' ' + (Y + H) + 'L' + p.join('L') + 'L' + (X + Wd) + ' ' + (Y + H) + 'Z" fill="' + f + '" opacity=".16"/><path d="M' + p.join('L') + '" fill="none" stroke="' + f + '" stroke-width="6" stroke-linejoin="round"/>' + disc(ex, ey, 11, f), T(60, 262, 30, 'High ' + eur(hi), { o: 0.75 }), T(60, 592, 30, 'Low ' + eur(lo), { o: 0.75 }), T(1140, 592, 30, span, { a: 'end', o: 0.75 })]);
}
async function banner({ commands, pic }) {
    return out(1280, 640, await back(pic, 1280, 640, { name: C.name, blur: 44 }), [pic ? await face(pic, C.name, 1010, 320, 190) : '', T(76, 340, 150, C.name, { w: 700, max: pic ? 700 : 1120 }), T(84, 420, 46, nf(commands) + ' commands', { w: 600 }), T(84, 482, 40, C.studio, { o: 0.85 })]);
}
module.exports = { weather, song, pokemon, profile, money, ranking, ship, couple, welcome, levelup, ttt, four, chart, banner, width, clean };
