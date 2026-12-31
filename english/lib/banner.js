'use strict';
// Menu banner: your own picture/video from banner/ or one drawn by the bot.
const fs = require('fs'), path = require('path');
const M = require('./media'), { commands } = require('./command');
const DIR = process.env.BYT_BANNER_DIR || path.join(__dirname, '..', 'banner');
const file = ext => path.join(DIR, `banner.${ext}`);
let drawn = null, last = null;
/** Default banner with the bot's profile picture, redrawn every hour */
async function draw(conn) {
    if (conn) last = conn;
    const id = last?.user?.id?.replace(/:\d+@/, '@'), pic = id ? await require('./util').avatar(last, id) : null;
    if (!drawn || drawn.pic !== !!pic || Date.now() - drawn.t > 36e5) drawn = { t: Date.now(), pic: !!pic, data: await require('./cards').banner({ commands: commands.filter(c => !c.hidden).length, pic }) };
    return drawn.data;
}
/** → { kind: 'image' | 'video', data, custom } */
async function get(conn) {
    if (conn) last = conn;
    if (fs.existsSync(file('mp4'))) return { kind: 'video', data: fs.readFileSync(file('mp4')), custom: true };
    if (fs.existsSync(file('jpg'))) return { kind: 'image', data: fs.readFileSync(file('jpg')), custom: true };
    return { kind: 'image', data: await draw(), custom: false };
}
function reset() { for (const e of ['jpg', 'mp4']) try { fs.unlinkSync(file(e)); } catch { /* there was none */ } }
/** Take over a picture or video (10 seconds at most, no sound). Convert first, then replace. */
async function set(buf, video) {
    const out = video
        ? await M.ff(buf, ['-t', '10', '-an', '-vf', "scale='trunc(min(720,iw)/2)*2':-2,fps=24", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', 'faststart'], 'mp4')
        : await M.sharp(buf).rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#f5f4ef' }).jpeg({ quality: 88 }).toBuffer();
    fs.mkdirSync(DIR, { recursive: true }); reset(); fs.writeFileSync(file(video ? 'mp4' : 'jpg'), out);
}
module.exports = { draw, get, set, reset };
