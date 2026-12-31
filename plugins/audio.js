'use strict';
const { command } = require('../lib/command');
const M = require('../lib/media'), { Say, buffer } = require('../lib/util');
const R = r => `aresample=48000,asetrate=${48000 * r},aresample=48000`;
const FX = {
    bass: ['Bass', 'bass=g=15:f=110:w=0.6'], treble: ['Höhen', 'treble=g=12'], blown: ['Übersteuert', 'acrusher=.1:1:64:0:log'], deep: ['Tief', `${R(0.72)},atempo=1.38`],
    earrape: ['Laut', 'volume=14dB,alimiter=limit=0.9'], fast: ['Schnell', 'atempo=1.6'], slow: ['Langsam', 'atempo=0.75'], nightcore: ['Nightcore', R(1.25)], slowed: ['Slowed + Reverb', `${R(0.85)},aecho=0.8:0.85:70:0.35`],
    reverse: ['Rückwärts', 'areverse'], robot: ['Roboter', "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=w512:overlap=0.75"], chipmunk: ['Chipmunk', `${R(1.5)},atempo=0.75`],
    echo: ['Echo', 'aecho=0.8:0.9:500:0.4'], vibrato: ['Vibrato', 'vibrato=f=7:d=0.6'], tremolo: ['Tremolo', 'tremolo=f=6:d=0.8'], '8d': ['8D', 'apulsator=hz=0.12'],
    lofi: ['Lo-Fi', 'aresample=22050,lowpass=f=3200,atempo=0.92,volume=1.3'], radio: ['Altes Radio', 'highpass=f=500,lowpass=f=2800,volume=1.6'], underwater: ['Unter Wasser', 'lowpass=f=420,volume=2'],
    hall: ['Halle', 'aecho=0.8:0.88:60|120|200:0.4|0.3|0.2'], karaoke: ['Stimme leiser', 'pan=stereo|c0=c0-c1|c1=c1-c0'], phaser: ['Phaser', 'aphaser=in_gain=0.6:speed=0.8'], flanger: ['Flanger', 'flanger=depth=5:speed=0.7'], low: ['Tiefere Tonlage', `${R(0.84)},atempo=1.19`], high: ['Höhere Tonlage', `${R(1.2)},atempo=0.8333`],
};
const src = async (m, ...k) => { const s = m.media(...k); if (!s) throw new Say(`🎧 Antworte auf ${k.includes('video') ? 'ein Audio oder Video' : 'ein Audio'}.`); if ((s.node?.seconds || 0) > 900) throw new Say('❌ *Zu lang (max. 15 Min.).*'); return s.download(); };
for (const [name, [desc, af]] of Object.entries(FX)) command({ name, usage: '(Audio)', desc: `Effekt: ${desc}`, category: 'Audio' }, async m => m.send({ audio: await M.mp3(await src(m, 'audio', 'video'), af), mimetype: 'audio/mpeg' }));
command({ name: 'tomp3', alias: ['toaudio'], usage: '(Video)', desc: 'Video zu MP3', category: 'Audio' }, async m => m.send({ audio: await M.mp3(await src(m, 'video', 'audio')), mimetype: 'audio/mpeg' }));
command({ name: 'toptt', alias: ['tovn'], usage: '(Audio)', desc: 'Als Sprachnachricht', category: 'Audio' }, async m => m.send({ audio: await M.voice(await src(m, 'audio', 'video')), mimetype: 'audio/ogg; codecs=opus', ptt: true }));
command({ name: 'cut', alias: ['trim'], usage: '<start> <ende> (Audio)', desc: 'Audio schneiden (Sekunden)', category: 'Audio' }, async (m, { args, prefix }) => {
    const [a, b] = args.map(Number); if (!(a >= 0 && b > a)) throw new Say(`✂️ *${prefix}cut 10 25*`);
    return m.send({ audio: await M.mp3(await src(m, 'audio', 'video'), `atrim=${a}:${b},asetpts=N/SR/TB`), mimetype: 'audio/mpeg' });
});
command({ name: 'tts', alias: ['say'], usage: '[sprache] <text>', desc: 'Text vorlesen', category: 'Audio' }, async (m, { args, prefix }) => {
    let l = 'de', w = [...args]; if (w.length > 1 && /^[a-z]{2}$/i.test(w[0]) && ['de', 'en', 'es', 'fr', 'it', 'tr', 'pt', 'nl', 'pl', 'ru', 'ja', 'ko', 'ar', 'hi'].includes(w[0].toLowerCase())) l = w.shift().toLowerCase();
    const t = (w.join(' ') || m.quoted?.text || '').slice(0, 600); if (!t) throw new Say(`🗣️ *${prefix}tts <text>*`);
    const parts = M.wrap(t, 180), out = []; for (const p of parts) if (p.trim()) out.push(await buffer(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${l}&q=${encodeURIComponent(p)}`));
    return m.send({ audio: await M.voice(Buffer.concat(out)), mimetype: 'audio/ogg; codecs=opus', ptt: true });
});
