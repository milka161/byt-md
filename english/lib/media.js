'use strict';
// Pictures, stickers, audio: sharp for pictures, ffmpeg for everything else.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const C = require('../config');
const TMP = path.join(__dirname, '..', 'tmp');
fs.mkdirSync(TMP, { recursive: true });
const tmp = ext => path.join(TMP, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
const drop = f => { try { fs.unlinkSync(f); } catch { /* already gone */ } };
const ffmpegPath = () => { try { return require('@ffmpeg-installer/ffmpeg').path; } catch { return 'ffmpeg'; } };
const sharp = (...a) => require('sharp')(...a);

/** ffmpeg: buffer in, buffer out */
function ff(buf, args, ext, inExt = 'bin') {
    const i = tmp(inExt), o = tmp(ext);
    fs.writeFileSync(i, buf);
    return new Promise((res, rej) => execFile(ffmpegPath(), ['-y', '-i', i, ...args, o], { timeout: 120000, windowsHide: true, maxBuffer: 8e6 }, (e, _o, err) => {
        try { if (e) return rej(new Error(String(err || e.message).trim().split('\n').pop())); res(fs.readFileSync(o)); }
        catch (x) { rej(x); } finally { drop(i); drop(o); }
    }));
}

/** Write pack name and author into the sticker */
async function exif(webp, pack = C.name, author = C.studio) {
    const { Image } = require('node-webpmux');
    const j = Buffer.from(JSON.stringify({ 'sticker-pack-id': 'byt-md', 'sticker-pack-name': pack, 'sticker-pack-publisher': author, emojis: ['🤖'] }));
    const head = Buffer.from([0x49, 0x49, 0x2A, 0, 8, 0, 0, 0, 1, 0, 0x41, 0x57, 7, 0, 0, 0, 0, 0, 0x16, 0, 0, 0]);
    head.writeUIntLE(j.length, 14, 4);
    const img = new Image(); await img.load(webp); img.exif = Buffer.concat([head, j]);
    return img.save(null);
}
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
async function sticker(buf, { video = false, pack, author } = {}) {
    const webp = video
        ? await ff(buf, ['-t', '6', '-an', '-vf', 'fps=12,scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000', '-c:v', 'libwebp', '-loop', '0', '-q:v', '45', '-compression_level', '5'], 'webp')
        : await sharp(buf).rotate().resize(512, 512, { fit: 'contain', background: CLEAR }).webp({ quality: 85 }).toBuffer();
    return exif(webp, pack, author);
}
const voice = buf => ff(buf, ['-vn', '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1'], 'ogg');
const mp3 = (buf, af) => ff(buf, ['-vn', ...(af ? ['-af', af] : []), '-c:a', 'libmp3lame', '-b:a', '128k'], 'mp3');
const gifToMp4 = buf => ff(buf, ['-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'], 'mp4', 'gif');

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
/** Break text into lines */
function wrap(t, max) {
    const out = [];
    for (const para of String(t).split('\n')) {
        let line = '';
        for (let w of para.split(/\s+/)) {
            while ([...w].length > max) { if (line) { out.push(line); line = ''; } out.push([...w].slice(0, max).join('')); w = [...w].slice(max).join(''); }
            if ([...(line + ' ' + w)].length > max && line) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
        }
        out.push(line);
    }
    return out;
}
const svg = (w, h, inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inner}</svg>`);
module.exports = { TMP, tmp, drop, ff, ffmpegPath, sharp, exif, sticker, voice, mp3, gifToMp4, esc, wrap, svg, CLEAR };
