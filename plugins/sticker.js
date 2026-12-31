'use strict';
const { command } = require('../lib/command');
const M = require('../lib/media'), { Say, clip } = require('../lib/util');
const cat = 'Sticker';
const src = (m, ...k) => { const s = m.media(...k); if (!s) throw new Say('🏷️ Antworte auf ' + (k.includes('sticker') && k.length === 1 ? 'einen Sticker.' : 'ein Bild oder Video.')); return s; };
const words = (m, text, p, c) => { const t = text || m.quoted?.text; if (!t) throw new Say(`✍️ *${p}${c.name} <text>*`); return t; };

command({ name: 'sticker', alias: ['s', 'stiker'], usage: '(Bild/Video)', desc: 'Bild/Video zu Sticker', category: cat }, async m => { const s = src(m, 'image', 'video', 'sticker'); return m.send({ sticker: await M.sticker(await s.download(), { video: s.kind === 'video' }) }); });
command({ name: 'take', alias: ['wm', 'steal'], usage: '<paket> | <autor>', desc: 'Stickerpaket umbenennen', category: cat }, async (m, { text }) => { const [a, b] = text.split('|').map(s => s.trim()); return m.send({ sticker: await M.exif(await src(m, 'sticker').download(), clip(a || m.pushName, 60), clip(b || '', 60)) }); });
command({ name: 'toimg', alias: ['photo'], usage: '(Sticker)', desc: 'Sticker zu Bild', category: cat }, async m => m.send({ image: await M.sharp(await src(m, 'sticker').download()).png().toBuffer() }));
command({ name: 'circle', alias: ['scircle'], usage: '(Bild)', desc: 'Runder Sticker', category: cat }, async m => {
    const b = await M.sharp(await src(m, 'image', 'sticker').download()).rotate().resize(512, 512, { fit: 'cover' }).composite([{ input: M.svg(512, 512, '<circle cx="256" cy="256" r="256" fill="#fff"/>'), blend: 'dest-in' }]).png().toBuffer();
    return m.send({ sticker: await M.sticker(b) });
});
/** Text so groß wie möglich in ein Quadrat setzen */
function textSvg(t, { fill, stroke, bg = '', font = 'Arial Black, Arial', weight = 900 }) {
    t = clip(t, 200);
    let lines, size = 0;                                                  // Umbruch wählen, bei dem die Schrift am größten wird
    for (let max = Math.min(16, Math.max(...t.split(/\s+/).map(w => [...w].length))); max <= 30; max++) {
        const l = M.wrap(t, max), z = Math.min(460 / (Math.max(...l.map(x => [...x].length)) * 0.66), 470 / (l.length * 1.15), 220);
        if (z > size) { size = z; lines = l; }
    }
    const y0 = 256 - (lines.length - 1) * size * 0.575 + size * 0.36;
    return M.svg(512, 512, bg + lines.map((l, i) => `<text x="256" y="${y0 + i * size * 1.15}" font-family="${font}" font-weight="${weight}" font-size="${size}" text-anchor="middle" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="${size / 9}" paint-order="stroke" stroke-linejoin="round"` : ''}>${M.esc(l)}</text>`).join(''));
}
command({ name: 'ttp', usage: '<text>', desc: 'Text-Sticker', category: cat }, async (m, { text, prefix, command: c }) => m.send({ sticker: await M.sticker(textSvg(words(m, text, prefix, c), { fill: '#fff', stroke: '#000' })) }));
command({ name: 'attp', usage: '<text>', desc: 'Animierter Text-Sticker', category: cat }, async (m, { text, prefix, command: c }) => {
    const t = words(m, text, prefix, c), n = 8, frames = [];
    for (let i = 0; i < n; i++) frames.push(await M.sharp(textSvg(t, { fill: `hsl(${i * 45},100%,55%)`, stroke: '#fff' })).ensureAlpha().raw().toBuffer());
    const webp = await M.sharp(Buffer.concat(frames), { raw: { width: 512, height: 512 * n, channels: 4, pageHeight: 512 } }).webp({ quality: 70, loop: 0, delay: Array(n).fill(110) }).toBuffer();
    return m.send({ sticker: await M.exif(webp) });
});
command({ name: 'brat', usage: '<text>', desc: 'Brat-Sticker', category: cat }, async (m, { text, prefix, command: c }) => {
    const svg = textSvg(words(m, text, prefix, c).toLowerCase(), { fill: '#000', bg: '<rect width="512" height="512" fill="#fff"/>', font: 'Arial Narrow, Arial', weight: 400 });
    return m.send({ sticker: await M.sticker(await M.sharp(svg).blur(1.6).png().toBuffer()) });
});
command({ name: 'qc', alias: ['quotely'], usage: '<text>', desc: 'Nachricht als Zitat-Sticker', category: cat }, async (m, { conn, text, prefix, command: c }) => {
    const other = !text && m.quoted, lines = M.wrap(clip(words(m, text, prefix, c), 300), 24), name = other ? await require('../lib/names').nameOf(conn, m.chat, other.sender) : m.pushName;
    const w = 430, h = 84 + lines.length * 36;
    let pic = null; try { pic = Buffer.from(await (await fetch(await conn.profilePictureUrl(other ? other.sender : m.sender, 'image'), { signal: AbortSignal.timeout(8000) })).arrayBuffer()); } catch { /* ohne Bild */ }
    const ava = pic ? await M.sharp(pic).resize(72, 72).composite([{ input: M.svg(72, 72, '<circle cx="36" cy="36" r="36"/>'), blend: 'dest-in' }]).png().toBuffer()
        : await M.sharp(M.svg(72, 72, `<circle cx="36" cy="36" r="36" fill="#7c5cff"/><text x="36" y="48" font-family="Arial" font-size="34" fill="#fff" text-anchor="middle">${M.esc([...name.replace('+', '')][0] || '?')}</text>`)).png().toBuffer();
    const bubble = M.svg(w + 82, h, `<rect x="82" width="${w}" height="${h}" rx="26" fill="#1f2c34"/><text x="106" y="42" font-family="Segoe UI, Arial" font-weight="700" font-size="26" fill="#53bdeb">${M.esc(clip(name, 24))}</text>${lines.map((l, i) => `<text x="106" y="${82 + i * 36}" font-family="Segoe UI, Arial" font-size="28" fill="#e9edef">${M.esc(l)}</text>`).join('')}`);
    return m.send({ sticker: await M.sticker(await M.sharp(bubble).composite([{ input: ava, left: 0, top: 0 }]).png().toBuffer()) });
});
command({ name: 'smeme', alias: ['meme2'], usage: '<oben> | <unten>', desc: 'Meme-Sticker aus Bild', category: cat }, async (m, { text, prefix }) => {
    const s = src(m, 'image', 'sticker'), [top, bottom] = text.split('|').map(x => x.trim());
    if (!text) throw new Say(`✍️ *${prefix}smeme oben | unten*`);
    const row = (t, isTop) => { const l = M.wrap(clip(t || '', 80).toUpperCase(), 16); return t ? l.map((x, i) => `<text x="256" y="${isTop ? 56 + i * 52 : 494 - (l.length - 1 - i) * 52}" font-family="Impact, Arial Black" font-size="50" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="7" paint-order="stroke">${M.esc(x)}</text>`).join('') : ''; };
    const b = await M.sharp(await s.download()).rotate().resize(512, 512, { fit: 'cover' }).composite([{ input: M.svg(512, 512, row(top, true) + row(bottom, false)) }]).png().toBuffer();
    return m.send({ sticker: await M.sticker(b) });
});
command({ name: 'dado', alias: ['dice', 'würfel'], desc: 'Würfel-Sticker', category: cat }, async m => {
    const n = 1 + Math.floor(Math.random() * 6), P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n];
    return m.send({ sticker: await M.sticker(M.svg(512, 512, `<rect x="56" y="56" width="400" height="400" rx="70" fill="#fff" stroke="#222" stroke-width="12"/>${P.map(i => `<circle cx="${146 + (i % 3) * 110}" cy="${146 + Math.floor(i / 3) * 110}" r="36" fill="#d22"/>`).join('')}`)) });
});
