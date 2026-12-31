'use strict';
const { command } = require('../lib/command');
const M = require('../lib/media'), { Say, clip, sleep, json, buffer } = require('../lib/util');
const cat = 'Bild';
const FX = {
    blur: ['Unscharf', s => s.blur(9)], grey: ['Schwarz-Weiß', s => s.greyscale()], invert: ['Negativ', s => s.negate({ alpha: false })],
    sepia: ['Sepia', s => s.recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]])], mirror: ['Spiegeln', s => s.flop()], flip: ['Auf den Kopf', s => s.flip()],
    bright: ['Heller', s => s.modulate({ brightness: 1.35 })], dark: ['Dunkler', s => s.modulate({ brightness: 0.65 })], sharpen: ['Schärfen', s => s.sharpen({ sigma: 2 })],
};
const load = async m => { const s = m.media('image', 'sticker'); if (!s) throw new Say('🖼️ Antworte auf ein Bild.'); return M.sharp(await s.download()).rotate().flatten({ background: '#fff' }); };
for (const [name, [desc, fn]] of Object.entries(FX)) command({ name, usage: '(Bild)', desc, category: cat }, async m => m.send({ image: await fn(await load(m)).jpeg({ quality: 90 }).toBuffer() }));
command({ name: 'pixel', usage: '(Bild)', desc: 'Verpixeln', category: cat }, async m => { const a = await (await load(m)).toBuffer({ resolveWithObject: true }), { width: w, height: h } = a.info; const small = await M.sharp(a.data).resize(48).png().toBuffer(); return m.send({ image: await M.sharp(small).resize(w, h, { fit: 'fill', kernel: 'nearest' }).jpeg().toBuffer() }); });
command({ name: 'rotate', usage: '<90|180|270> (Bild)', desc: 'Drehen', category: cat }, async (m, { args }) => { const a = [90, 180, 270].includes(+args[0]) ? +args[0] : 90, b = await (await load(m)).png().toBuffer(); return m.send({ image: await M.sharp(b).rotate(a).jpeg({ quality: 90 }).toBuffer() }); });
command({ name: 'hd', alias: ['upscale', 'enhance'], usage: '(Bild)', desc: 'Doppelt so groß und schärfer', category: cat }, async m => {
    const a = await (await load(m)).toBuffer({ resolveWithObject: true });
    return m.send({ image: await M.sharp(a.data).resize(Math.min(a.info.width * 2, 4096), Math.min(a.info.height * 2, 4096), { fit: 'inside', kernel: 'lanczos3' }).sharpen({ sigma: 1.2 }).jpeg({ quality: 93 }).toBuffer() });
});
command({ name: 'wanted', usage: '(Bild)', desc: 'Steckbrief', category: cat }, async (m, { text }) => {
    const pic = await (await load(m)).resize(460, 460, { fit: 'cover' }).recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]]).png().toBuffer();
    const t = (y, s, x) => `<text x="300" y="${y}" font-family="Rockwell, Georgia, serif" font-weight="900" font-size="${s}" text-anchor="middle" fill="#4a2c12">${M.esc(x)}</text>`;
    const bg = M.svg(600, 840, `<rect width="600" height="840" fill="#d9b77e"/><rect x="16" y="16" width="568" height="808" fill="none" stroke="#6b4423" stroke-width="8"/>${t(120, 100, 'WANTED')}<rect x="62" y="152" width="476" height="476" fill="#4a2c12"/>${t(700, 40, 'DEAD OR ALIVE')}${t(782, 56, clip(text || '$ 1.000.000', 16))}`);
    return m.send({ image: await M.sharp(bg).composite([{ input: pic, left: 70, top: 160 }]).jpeg().toBuffer() });
});
command({ name: 'ytcomment', usage: '<text>', desc: 'YouTube-Kommentar als Bild', category: cat }, async (m, { text, prefix }) => {
    if (!text) throw new Say(`✍️ *${prefix}ytcomment <text>*`);
    const l = M.wrap(clip(text, 250), 52), h = 120 + l.length * 32;
    return m.send({ image: await M.sharp(M.svg(860, h, `<rect width="860" height="${h}" fill="#0f0f0f"/><circle cx="60" cy="60" r="32" fill="#e53935"/><text x="60" y="72" font-family="Arial" font-size="34" fill="#fff" text-anchor="middle">${M.esc([...m.pushName][0])}</text><text x="112" y="46" font-family="Roboto, Arial" font-size="20" font-weight="700" fill="#f1f1f1">@${M.esc(clip(m.pushName, 30))}</text>${l.map((x, i) => `<text x="112" y="${78 + i * 32}" font-family="Roboto, Arial" font-size="24" fill="#f1f1f1">${M.esc(x)}</text>`).join('')}<text x="112" y="${h - 16}" font-family="Arial" font-size="18" fill="#aaa">Gefällt 1.234 · Antworten</text>`)).png().toBuffer() });
});
// Pollinations: kostenlos ohne Key, aber nur 1 Bild alle 45 Sek. pro Internetanschluss (mit BOT_POLLINATIONS_TOKEN mehr)
async function draw(prompt, size) {
    const token = (process.env.BOT_POLLINATIONS_TOKEN || '').trim();
    for (let i = 0; ; i++) {
        const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(clip(prompt, 600))}?width=${size}&height=${size}&nologo=true&safe=true&seed=${Math.floor(Math.random() * 1e6)}&referrer=byt-bot${token ? `&token=${encodeURIComponent(token)}` : ''}`, { signal: AbortSignal.timeout(60000) });
        if (r.ok && /^image/.test(r.headers.get('content-type') || '')) return Buffer.from(await r.arrayBuffer());
        const wait = +(/Retry after (\d+)s/i.exec(await r.text())?.[1] || 0);
        if (![402, 429, 500, 502, 503].includes(r.status)) throw new Error(`Bild-Dienst HTTP ${r.status}`);
        if (i || wait > 12) throw new Say(`🎨 *Bild-Limit erreicht.*${wait ? ` Wieder in ${wait} Sek.` : ' Versuch es gleich nochmal.'}`);
        await sleep((wait || 3) * 1000 + 500);
    }
}
command({ name: 'imagine', alias: ['dalle', 'bild'], usage: '<text>', desc: 'KI-Bild', category: 'KI' }, async (m, { text, prefix }) => { if (!text) throw new Say(`🎨 *${prefix}imagine <text>*`); return m.send({ image: await draw(text, 1024), caption: `🎨 *${clip(text, 200)}*` }); });
command({ name: 'aisticker', alias: ['aistick'], usage: '<text>', desc: 'KI-Sticker', category: 'KI' }, async (m, { text, prefix }) => { if (!text) throw new Say(`🎨 *${prefix}aisticker <text>*`); return m.send({ sticker: await M.sticker(await draw(`${text}, sticker, die-cut, plain white background`, 512)) }); });
command({ name: 'meme', desc: 'Zufälliges Meme', category: cat }, async m => { for (let i = 0; i < 4; i++) { const j = await json('https://meme-api.com/gimme'); if (!j.nsfw && !j.spoiler) return m.send({ image: { url: j.url }, caption: `😂 *${j.title}*\n👍 ${j.ups}` }); } throw new Say('❌ *Gerade kein Meme.*'); });
command({ name: 'cat', alias: ['katze'], desc: 'Katzenbild', category: cat }, async m => m.send({ image: { url: (await json('https://api.thecatapi.com/v1/images/search?mime_types=jpg,png'))[0].url }, caption: '🐱 *Meow*' }));
command({ name: 'dog', alias: ['hund'], desc: 'Hundebild', category: cat }, async m => m.send({ image: { url: (await json('https://dog.ceo/api/breeds/image/random')).message }, caption: '🐶 *Wuff*' }));
