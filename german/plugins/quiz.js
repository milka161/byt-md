'use strict';
// .quiz und .songquiz: vier Antworten zum Antippen, A bis D schreiben geht auch. Jeder hat einen Versuch.
const fs = require('fs'), path = require('path');
const { command } = require('../lib/command'), { games, open, end } = require('./games');
const { Say, buffer, card, fmt } = require('../lib/util'), S = require('../lib/style'), C = require('../config'), db = require('../lib/db');
const B = require('../lib/buttons'), songs = require('../lib/songs'), pokemon = require('../lib/pokemon'), K = require('../lib/cards');
const cat = 'Spiele', L = ['A', 'B', 'C', 'D'], SONG_SEC = 60;
let no = 0;
const buttonsOn = () => db.data.settings.buttons !== 'off';
const free = m => { if (games.has(m.chat)) throw new Say('🎮 *Hier läuft schon ein Spiel.* (.stopgame)'); };
/** Nachricht mit Buttons, sonst als Text */
async function post(conn, chat, { text, image, buttons }) {
    if (buttonsOn()) try { return await B.replies(conn, chat, { text, image, footer: C.studio, buttons, max: 4 }); } catch (e) { console.error('Buttons:', e.message); }
    return conn.sendMessage(chat, image ? { image, caption: text } : { text });
}
/** Runde starten. right = Index der richtigen Antwort, result() → { image? } für die Auflösung */
async function start(m, conn, { title, options, right, prize, sec, again, againText, before, result, image, accept }) {
    const id = `q${Date.now().toString(36)}${++no}`, tried = new Set(), solution = `${L[right]}: ${options[right]}`;
    const g = {
        solution, done: async text => {
            const r = result ? await result().catch(e => { console.error('Auflösung:', e.message); return {}; }) : {};
            const s = await post(conn, m.chat, { text: `${title}\n\n${text}`, image: r.image, buttons: [{ id: again, text: againText }] });
            if (g.key) await conn.sendMessage(m.chat, { delete: g.key }).catch(() => {});
            return s;
        },
        try: (t, x) => {
            const tap = /^(q[a-z0-9]+):([A-D])$/.exec(t); if (tap && tap[1] !== id) return 0;      // Knopf aus einer alten Runde
            const c = tap ? tap[2] : /^[a-d]$/i.test(t) ? t.toUpperCase() : /^[1-4]$/.test(t) ? L[t - 1] : null; if (!c && accept?.(t) && !tried.has(x.uid)) return prize;                  // richtigen Namen geschrieben
            if (!c || tried.has(x.uid)) return 0;
            tried.add(x.uid); return L.indexOf(c) === right ? prize : m.isGroup ? '❌' : null;       // allein im Chat ist nach einem Fehler Schluss
        },
    };
    open(m, conn, g, sec);
    try {
        if (before) await before();
        const s = await post(conn, m.chat, { text: `${title}\n\n${options.map((o, i) => `*${L[i]}* ${o}`).join('\n')}\n\n⏱️ ${sec} Sek. · 💰 ${fmt(prize)}`, image, buttons: options.map((o, i) => ({ id: `${id}:${L[i]}`, text: `${L[i]} ${o}` })) });
        if (games.get(m.chat) === g) { g.key = s?.key; g.restart(); } else if (s?.key) await conn.sendMessage(m.chat, { delete: s.key }).catch(() => {});
        return s;
    } catch (e) { if (games.get(m.chat) === g) end(m); throw e; }
}

// ── .quiz: Fragen aus daten/quiz.txt ──
const NAMES = { geo: '🌍 Geografie', geschichte: '🏛️ Geschichte', wissen: '🔬 Wissenschaft', natur: '🐾 Natur', film: '🎬 Film und Serien', musik: '🎵 Musik', gaming: '🎮 Gaming', technik: '💻 Technik', sport: '⚽ Sport', essen: '🍕 Essen', sprache: '📚 Sprache', kurios: '🤯 Kurios' };
const QUESTIONS = fs.readFileSync(path.join(__dirname, '..', 'daten', 'quiz.txt'), 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')).map(l => l.split('|').map(x => x.trim())).filter(x => x.length === 7 && x.every(Boolean)).map(([k, lvl, q, ...a]) => ({ k, lvl: Math.min(3, Math.max(1, +lvl || 1)), q, a }));
/** Frage, die in diesem Chat am längsten nicht dran war: erst wenn alle durch sind, kommt eine wieder */
function next(chat, k) {
    const all = db.data.quiz = db.data.quiz || {}, seen = all[chat] = all[chat] || [], pool = QUESTIONS.filter(x => !k || x.k === k), key = x => `${x.q}|${x.a[0]}`;
    let l = pool.filter(x => !seen.includes(key(x)));
    if (!l.length) { const keys = new Set(pool.map(key)), last = seen.at(-1); all[chat] = seen.filter(x => !keys.has(x)); l = pool.filter(x => key(x) !== last); }
    const x = songs.mix(l)[0]; all[chat].push(key(x)); db.save(); return x;
}
command({ name: 'quiz', alias: ['trivia'], usage: '[thema]', desc: 'Quizfrage mit vier Antworten', category: cat }, async (m, { conn, text, prefix: p }) => {
    const k = songs.plain(text); if (k && !Object.hasOwn(NAMES, k)) throw new Say(`❓ *QUIZ*\n\n${Object.entries(NAMES).map(([x, n]) => `- ${p}quiz ${x} (${n.split(' ').slice(1).join(' ')})`).join('\n')}\n\n*${p}quiz* mischt alle Themen.`);
    free(m); const x = next(m.chat, k), options = songs.mix(x.a);
    return start(m, conn, { title: `❓ *QUIZ* · ${NAMES[x.k] || x.k} · ${'⭐'.repeat(x.lvl)}\n\n${x.q}`, options, right: options.indexOf(x.a[0]), prize: [100, 200, 350][x.lvl - 1], sec: 60, again: `${p}quiz${k ? ` ${k}` : ''}`, againText: 'Nächste Frage' });
});

// ── .songquiz ──
const played = new Map(), loading = new Set();
command({ name: 'songquiz', alias: ['musikquiz', 'guesssong'], usage: '[künstler|genre]', desc: 'Song erkennen', category: cat }, async (m, { conn, text, prefix: p }) => {
    const query = text.split('|').map(x => x.trim()).find(Boolean)?.slice(0, 60) || '';
    if (/^(genres?|liste|hilfe|help)$/i.test(query)) return m.reply(S.withFooter(`🎵 *SONGQUIZ*\n\n${Object.keys(songs.GENRES).map(g => `- ${p}songquiz ${g}`).join('\n')}\n\nOder ein Künstler: *${p}songquiz Eminem*`));
    free(m); if (loading.has(m.chat)) return; loading.add(m.chat);
    try {
        await m.react('🎧'); const used = played.get(m.chat) || new Set(); let r, audio;
        for (let i = 0; !audio && i < 2; i++) try { r = await songs.round(query, used); if (!r) break; audio = await songs.clip(r.song); } catch (e) { console.error('Songquiz:', e.message); r = undefined; }
        if (r === null) throw new Say(`❌ *${query}* nicht gefunden oder zu wenige Songs.\n\n- ${p}songquiz Eminem\n- ${p}songquiz deutschrap\n- ${p}songquiz genres`);
        if (!audio) throw new Say('❌ *Songs laden gerade nicht.* Probier es gleich nochmal.');
        free(m); used.add(r.song.id); if (used.size > 60) used.delete(used.values().next().value); played.set(m.chat, used); if (played.size > 300) played.delete(played.keys().next().value);
        return await start(m, conn, {
            title: `🎵 *SONGQUIZ* · ${r.label}`, options: r.options.map(o => o.text), right: r.options.findIndex(o => o.id === r.song.id), prize: 200, sec: SONG_SEC, again: `${p}songquiz${query ? ` ${query}` : ''}`, againText: 'Nächster Song',
            before: () => conn.sendMessage(m.chat, { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true }),
            result: async () => ({ image: await card(async () => K.song({ title: r.song.title, artist: r.song.artist, seconds: r.song.seconds, cover: r.song.cover ? await buffer(r.song.cover, { ms: 6000, max: 5e6 }).catch(() => null) : null })) }),
        });
    } finally { loading.delete(m.chat); }
});
// ── .guesspokemon ──
command({ name: 'guesspokemon', alias: ['werist', 'pokequiz'], usage: '[1-9]', desc: 'Pokémon am Schatten erkennen', category: cat }, async (m, { conn, args, prefix: p }) => {
    const gen = args[0] === undefined ? 0 : /^[1-9]$/.test(args[0]) ? +args[0] : -1; if (gen < 0) throw new Say(`❓ *${p}guesspokemon* oder mit Generation: *${p}guesspokemon 1* bis *9*`);
    const key = `poke|${m.chat}`; free(m); if (loading.has(key)) return; loading.add(key);
    try {
        const used = played.get(key) || new Set(); let r, image;
        for (let i = 0; !image && i < 2; i++) try { r = await pokemon.round(gen, used); image = await K.pokemon({ pic: r.pic }); } catch (e) { console.error('Pokémon:', e.message); }
        if (!image) throw new Say('❌ *Pokémon laden gerade nicht.* Probier es gleich nochmal.');
        free(m); used.add(r.mon.id); if (used.size > 60) used.delete(used.values().next().value); played.set(key, used); if (played.size > 300) played.delete(played.keys().next().value);
        const options = songs.mix(r.options), right = [r.mon.de, r.mon.en].map(songs.plain);
        return await start(m, conn, {
            title: `⚡ *GUESS POKEMON*${gen ? ` · Generation ${gen}` : ''}`, options: options.map(o => o.de), right: options.indexOf(r.mon), prize: 150, sec: 60, image, accept: t => right.includes(songs.plain(t)),
            again: `${p}guesspokemon${gen ? ` ${gen}` : ''}`, againText: 'Nächstes Pokémon', result: async () => ({ image: await card(() => K.pokemon({ pic: r.pic, name: r.mon.de })) }),
        });
    } finally { loading.delete(key); }
});
module.exports = { QUESTIONS, NAMES };
