'use strict';
const fs = require('fs'), { execFile } = require('child_process');
const { command } = require('../lib/command');
const M = require('../lib/media'), { Say, clip, fmt, buffer, json, sleep, card } = require('../lib/util');
const D = o => ({ category: 'Download', ...o });
const dur = s => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '?');

let running = 0;
async function yt(args) {
    if (running >= 3) throw new Say('⏳ *Zu viele Downloads.* Versuch es gleich nochmal.');
    running++;
    try {
        for (let i = 1; ; i++) try { return await once(args); } catch (e) {   // YouTube lehnt manchmal mit 403 ab, ein neuer Versuch bekommt neue Links
            if (!e.retry || i === 3) throw e;
            await sleep(1000);
        }
    } finally { running--; }
}
function once(args) {
    return new Promise((res, rej) => execFile('yt-dlp', ['--js-runtimes', 'node', '--no-playlist', '--no-warnings', '--socket-timeout', '15', '--concurrent-fragments', '4', '--ffmpeg-location', M.ffmpegPath(), ...args],
            { timeout: 180000, windowsHide: true, maxBuffer: 64e6 }, (e, out, err) => {
                if (!e) return res(out);
                const line = String(err || e.message).split('\n').filter(l => /ERROR/.test(l)).pop() || e.message;
                console.error('yt-dlp:', clip(line, 200));
                if (/HTTP Error 403/.test(line)) return rej(Object.assign(new Say('❌ *YouTube blockt gerade.*\nOwner: *.ytupdate*'), { retry: true }));
                rej(new Say(/login|sign in|cookies|private|empty media/i.test(line) ? '🔒 *Privat oder nur mit Login.*' : '❌ *Download fehlgeschlagen.*'));
            }));
}
const info = out => { const l = String(out).split('\n').find(x => x.startsWith('{')); return l ? JSON.parse(l) : null; };
const YT = /^(https?:\/\/)?((www|m|music)\.)?(youtube\.com|youtu\.be)\//i;
const ytTarget = (t, p, n) => {
    if (!t) throw new Say(`🎵 *${p}${n} <titel oder link>*`);
    if (/^https?:\/\//i.test(t)) { if (!YT.test(t)) throw new Say('❌ *Kein YouTube-Link.*'); return t.split(/\s/)[0]; }
    return `ytsearch1:${t}`;
};
const JSONOUT = ['--no-simulate', '--dump-json'];

command(D({ name: 'play', alias: ['song', 'mp3', 'yta', 'ytmp3'], usage: '<titel|link>', desc: 'Musik von YouTube' }), async (m, { text, prefix }) => {
    const url = ytTarget(text, prefix, 'play'), f = M.tmp('m4a');         // m4a direkt von YouTube, ohne langsames Umwandeln
    try {
        const v = info(await yt([url, '-f', 'ba[ext=m4a]/ba', '-x', '--audio-format', 'm4a', '--match-filter', '!is_live & duration<?3600', ...JSONOUT, '-o', f]));
        if (!v || !fs.existsSync(f)) throw new Say('❌ *Nichts gefunden.*');
        const text2 = `🎵 *${v.title}*\n👤 ${v.uploader || v.channel || '?'}\n⏱️ ${dur(v.duration)} · 👁️ ${fmt(v.view_count || 0)}\n🔗 ${v.webpage_url}`;
        const pic = v.thumbnail && await card(async () => require('../lib/cards').song({ title: v.title, artist: v.uploader || v.channel, seconds: v.duration, cover: await buffer(v.thumbnail, { ms: 8000 }) }));
        await m.send(pic ? { image: pic, caption: `🎵 *${v.title}*\n🔗 ${v.webpage_url}` } : { text: text2 });
        await m.send({ audio: fs.readFileSync(f), mimetype: 'audio/mp4' });
    } finally { M.drop(f); }
});
command(D({ name: 'video', alias: ['ytmp4', 'ytv'], usage: '<titel|link>', desc: 'Video von YouTube (480p)' }), async (m, { text, prefix }) => {
    const url = ytTarget(text, prefix, 'video'), f = M.tmp('mp4');
    try {
        const v = info(await yt([url, '-f', 'bv*[height<=480][ext=mp4][vcodec^=avc1]+ba[ext=m4a]/b[height<=480][ext=mp4]/b[ext=mp4]', '--merge-output-format', 'mp4', '--max-filesize', '60M', '--match-filter', '!is_live & duration<?1800', ...JSONOUT, '-o', f]));
        if (!v || !fs.existsSync(f)) throw new Say('❌ *Nicht gefunden oder zu groß.*');
        await m.send({ video: fs.readFileSync(f), caption: `🎬 *${v.title}*\n⏱️ ${dur(v.duration)}`, mimetype: 'video/mp4' });
    } finally { M.drop(f); }
});
command(D({ name: 'yts', alias: ['ytsearch'], usage: '<suche>', desc: 'YouTube-Suche' }), async (m, { text, prefix }) => {
    if (!text) throw new Say(`🔎 *${prefix}yts <suche>*`);
    const l = JSON.parse(await yt([`ytsearch8:${text}`, '--flat-playlist', '--dump-single-json'])).entries || [];
    return m.reply(l.length ? `🔎 *YOUTUBE*\n\n${l.map((v, i) => `*${i + 1}.* ${v.title}\n⏱️ ${dur(v.duration)} · ${v.channel || v.uploader || '?'}\n🔗 ${v.url}`).join('\n\n')}` : '❌ *Nichts gefunden.*');
});
// Links anderer Seiten: jeder Befehl nimmt nur Links seiner eigenen Seite an
for (const [name, alias, label, hosts, audio] of [
    ['tiktok', ['tt'], 'TikTok', /(^|\.)tiktok\.com$/], ['instagram', ['ig', 'insta'], 'Instagram', /(^|\.)instagram\.com$/],
    ['facebook', ['fb'], 'Facebook', /(^|\.)(facebook\.com|fb\.watch)$/], ['twitter', ['x'], 'X/Twitter', /(^|\.)(twitter\.com|x\.com)$/],
    ['reddit', [], 'Reddit', /(^|\.)(reddit\.com|redd\.it)$/], ['pinterest', ['pin'], 'Pinterest', /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/],
    ['soundcloud', ['sc'], 'SoundCloud', /(^|\.)soundcloud\.com$/, true]]) {
    command(D({ name, alias, usage: '<link>', desc: `${label}-Download` }), async (m, { args, prefix }) => {
        let u; try { u = new URL(args[0]); } catch { throw new Say(`🔗 *${prefix}${name} <link>*`); }
        if (!/^https?:$/.test(u.protocol) || !hosts.test(u.hostname)) throw new Say(`❌ *Kein ${label}-Link.*`);
        const f = M.tmp(audio ? 'mp3' : 'mp4');
        try {
            const v = info(await yt([u.href, ...(audio ? ['-x', '--audio-format', 'mp3'] : ['-f', 'bv*+ba/b', '-S', 'vcodec:h264,res:720,acodec:aac', '--merge-output-format', 'mp4']), '--max-filesize', '60M', '--match-filter', '!is_live & duration<?1800', ...JSONOUT, '-o', f]));
            if (!v || !fs.existsSync(f)) throw new Say('❌ *Nicht gefunden oder zu groß.*');
            const buf = fs.readFileSync(f);
            await m.send(audio ? { audio: buf, mimetype: 'audio/mpeg' } : { video: buf, mimetype: 'video/mp4', caption: `📥 *${label.toUpperCase()}*\n${clip(v.title || '', 200)}` });
        } finally { M.drop(f); }
    });
}
command(D({ name: 'gitclone', alias: ['git'], usage: '<github-link>', desc: 'GitHub-Repo als ZIP' }), async (m, { text, prefix }) => {
    const r = /github\.com\/([\w.-]+)\/([\w.-]+)/i.exec(text); if (!r) throw new Say(`🔗 *${prefix}gitclone https://github.com/user/repo*`);
    const repo = r[2].replace(/\.git$/, ''); let j;
    try { j = await json(`https://api.github.com/repos/${r[1]}/${repo}`); } catch { throw new Say('❌ *Repo nicht gefunden.*'); }
    if (j.size > 60000) throw new Say('❌ *Repo zu groß.*');
    return m.send({ document: await buffer(`https://codeload.github.com/${r[1]}/${repo}/zip/refs/heads/${j.default_branch}`, { ms: 60000 }), fileName: `${repo}.zip`, mimetype: 'application/zip', caption: `📦 *${j.full_name}*\n⭐ ${fmt(j.stargazers_count)}` });
});
// YouTube ändert oft etwas, dann braucht yt-dlp ein Update
const sh = (cmd, args, timeout) => new Promise(res => execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 8e6 }, (e, out, err) => res({ ok: !e, text: String(out || err || e?.message).trim() })));
command({ name: 'ytupdate', desc: 'yt-dlp aktualisieren', category: 'Owner', owner: true }, async (m, { conn }) => {
    const old = (await sh('yt-dlp', ['--version'], 20000)).text;
    const s = await m.reply(`🔄 *yt-dlp* ${old} wird aktualisiert…`);
    const r = await sh('python', ['-m', 'pip', 'install', '-U', 'yt-dlp[default]'], 180000);
    if (!r.ok) { console.error('ytupdate:', clip(r.text, 400)); throw new Say('❌ *Update fehlgeschlagen.* Details in der Konsole.'); }
    return conn.sendMessage(m.chat, { text: `✅ *yt-dlp:* ${old} ➜ ${(await sh('yt-dlp', ['--version'], 20000)).text}`, edit: s.key });
});
