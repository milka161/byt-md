'use strict';
const { command, on } = require('../lib/command');
const db = require('../lib/db'), H = require('../lib/handler');
const { pick, rand, Say, fmt, target, at, json, card, avatar } = require('../lib/util');
const K = require('../lib/cards'), { nameOf } = require('../lib/names');
const cat = 'Games', games = new Map();                                  // one game per chat; answers come without a prefix
const win = (uid, n) => { const u = db.user(uid); u.coins += n; u.xp += Math.round(n / 5); db.save(); return `💰 +${fmt(n)}`; };
function open(m, conn, g, sec = 120) {
    if (games.has(m.chat)) throw new Say('🎮 *A game is already running here.* (.stopgame)');
    games.set(m.chat, Object.assign(g, { by: m.uid, conn, chat: m.chat, seen: 0 }));
    const reply = m.reply; m.reply = async (text, extra) => { g.title = text.split('\n')[0]; g.now = text.split('\n').slice(1).filter(l => !l.startsWith('⏱️')).join('\n').trim(); const s = g.card ? await show(g, text.split('\n').slice(1).join('\n').trim(), extra) : await reply(text, extra); if (!g.card) { g.key = s?.key; g.t = Date.now(); } g.restart(); return s; };
    g.restart = () => {                                                       // the time counts again from every move and from when the message is sent
        clearTimeout(g.timer); if (games.get(m.chat) !== g) return;
        g.timer = setTimeout(() => { if (games.get(m.chat) !== g) return; games.delete(m.chat); show(g, `⏰ *Time is up!*${g.solution ? `\n✅ ${g.solution}` : ''}`).catch(() => {}); }, sec * 1000); g.timer.unref();
    };
    g.restart();
}
/** Show the state of a game: text gets edited, for pictures the new one is sent and the old one disappears.
 *  If the message is far up in the chat or too old to edit, it is sent again at the bottom. */
async function show(g, text, extra = {}, keep = true) {
    if (g.done) return g.done(text);                                          // .quiz and .songquiz show the solution themselves
    if (g.card || !keep) g.now = text; else text = `${g.now}\n\n${text}`;       // the question stays visible in the result
    const old = g.key, pic = g.card && await card(g.card), body = `${g.title}\n\n${!pic && g.board ? `${g.board()}\n\n` : ''}${text}`.trim();
    if (!pic && old && !g.wasPic && g.seen < 12 && Date.now() - g.t < 12 * 6e4) return g.conn.sendMessage(g.chat, { text: body, edit: old, ...extra });
    const s = await g.conn.sendMessage(g.chat, { ...(pic ? { image: pic, caption: body } : { text: body }), ...extra });
    g.key = s?.key; g.wasPic = !!pic; g.t = Date.now(); g.seen = 0;
    if (old) await g.conn.sendMessage(g.chat, { delete: old }).catch(() => {});
    return s;
}
const end = m => { clearTimeout(games.get(m.chat)?.timer); games.delete(m.chat); };
const same = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();

command({ name: 'math', alias: ['maths'], usage: '[easy|medium|hard]', desc: 'Mental arithmetic', category: cat }, (m, { args, conn }) => {
    const [max, ops, prize] = { hard: [99, '+-*', 400], medium: [60, '+-*', 200] }[args[0]] || [20, '+-', 80], o = pick([...ops]);
    let a = rand(2, max), b = rand(2, o === '*' ? Math.min(max, 20) : max); if (o === '-' && b > a) [a, b] = [b, a];
    const r = o === '+' ? a + b : o === '-' ? a - b : a * b;
    open(m, conn, { solution: String(r), try: t => (/^-?\d+$/.test(t) && +t === r ? prize : 0) }, 60); return m.reply(`🧮 *MATH*\n\n*${a} ${o === '*' ? '×' : o} ${b} = ?*\n⏱️ 60 s · 💰 ${prize}`);
});
command({ name: 'guess', alias: ['number'], desc: 'Guess the number (1–100)', category: cat }, (m, { conn }) => { const n = rand(1, 100); let c = 0; open(m, conn, { solution: String(n), try: t => { if (!/^\d{1,3}$/.test(t)) return 0; c++; return +t === n ? Math.max(50, 300 - c * 25) : +t < n ? '⬆️ *Higher*' : '⬇️ *Lower*'; } }, 180); return m.reply('🔢 *GUESS*\n\nA number between *1* and *100*.'); });
const QA = (name, alias, desc, icon, list) => command({ name, alias, desc, category: cat }, (m, { conn }) => { const [q, ...a] = pick(list); open(m, conn, { solution: a[0], try: t => (a.some(x => same(t) === same(x)) ? 150 : 0) }); return m.reply(`${icon} *${name.toUpperCase()}*\n\n${q}\n⏱️ 120 s · 💰 150`); });
QA('riddle', ['riddles', 'puzzle'], 'Riddle', '🧩', [['What gets wetter the more it dries?', 'Towel', 'The towel', 'A towel'], ['What has teeth but cannot bite?', 'Comb', 'A comb', 'Saw', 'Gear'], ['What belongs to you but is used more by others?', 'Name', 'Your name', 'My name'], ['What has a bed but never sleeps?', 'River', 'A river'], ['What has hands but cannot clap?', 'Clock', 'A clock'], ['What has four legs but cannot walk?', 'Table', 'A table', 'Chair'], ['What goes through a door without opening it?', 'Sound', 'Air', 'Noise'], ['The more you take away, the bigger it gets. What is it?', 'Hole', 'A hole'], ['What falls without getting hurt?', 'Rain', 'The rain', 'Snow'], ['What has a neck but no head?', 'Bottle', 'A bottle', 'Shirt'], ['What has cities but no houses, and rivers but no water?', 'Map', 'World map', 'A map'], ['What do you have to break before you can use it?', 'Egg']]);
QA('flag', ['guessflag'], 'Guess the flag', '🏳️', [['🇯🇵', 'Japan'], ['🇧🇷', 'Brazil'], ['🇨🇦', 'Canada'], ['🇵🇹', 'Portugal'], ['🇰🇷', 'South Korea'], ['🇲🇽', 'Mexico'], ['🇳🇴', 'Norway'], ['🇬🇷', 'Greece'], ['🇪🇬', 'Egypt'], ['🇦🇷', 'Argentina'], ['🇭🇷', 'Croatia'], ['🇫🇮', 'Finland'], ['🇮🇳', 'India'], ['🇿🇦', 'South Africa'], ['🇻🇳', 'Vietnam'], ['🇯🇲', 'Jamaica'], ['🇳🇵', 'Nepal'], ['🇸🇰', 'Slovakia'], ['🇺🇦', 'Ukraine'], ['🇹🇭', 'Thailand']]);
const W = 'computer butterfly bicycle rainbow chocolate airplane library penguin volcano guitar firefighter hospital waterfall cactus robot trampoline turtle christmas labyrinth elephant keyboard marmalade thunderstorm astronaut'.split(' ');
command({ name: 'hangman', alias: ['hang', 'guessword'], desc: 'Guess the word letter by letter', category: cat }, (m, { conn }) => {
    const w = pick(W), hit = new Set(); let life = 7; const show = () => [...w].map(c => (hit.has(c) ? c.toUpperCase() : '_')).join(' ');
    open(m, conn, { solution: w.toUpperCase(), try: t => { t = t.toLowerCase(); if (t === w) return 250; if (!/^[a-z]$/.test(t) || hit.has(t)) return 0; hit.add(t); if (!w.includes(t)) life--; if ([...w].every(c => hit.has(c))) return 250; return life ? `\`${show()}\`\n❤️ ${life}` : null; } }, 240); return m.reply(`🪢 *HANGMAN*\n\n\`${show()}\`\n❤️ ${life}\n\nSend a letter.`);
});
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], NUM = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
command({ name: 'ttt', alias: ['tictactoe'], usage: '[@user]', desc: 'Tic-Tac-Toe', category: cat }, async (m, { conn }) => {
    const t = target(m), foe = t && await H.uidOf(conn, m, t); if (foe === m.uid) throw new Say('❌ *Not against yourself.*');
    const b = Array(9).fill(null), P = [m.uid, foe], names = [at(m.sender), t ? at(t) : '🤖'], ment = [m.sender, t].filter(Boolean); let turn = 0;
    const won = s => LINES.some(l => l.every(i => b[i] === s)), full = () => b.every(Boolean), free = () => b.map((x, i) => (x ? -1 : i)).filter(i => i >= 0);
    const best = () => { for (const s of ['O', 'X']) for (const i of free()) { b[i] = s; const w = won(s); b[i] = null; if (w) return i; } return !b[4] && Math.random() < 0.8 ? 4 : pick(free()); };
    const u = t && await nameOf(conn, m.chat, t), line = () => LINES.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]]));
    const board = () => [0, 3, 6].map(r => b.slice(r, r + 3).map((x, i) => (x === 'X' ? '❌' : x === 'O' ? '⭕' : NUM[r + i])).join('')).join('\n');
    open(m, conn, { mentions: ment, board, card: async () => K.ttt({ pics: [await avatar(conn, m.sender), t && await avatar(conn, t)], board: b, a: m.pushName, b: foe ? u : 'Bot', turn: line() ? (b[line()[0]] === 'X' ? 0 : 1) : full() ? -1 : turn, line: line() }), try: (x, who) => {
        if (!/^[1-9]$/.test(x) || who.uid !== P[turn]) return 0; if (b[x - 1]) return '❌'; const s = turn ? 'O' : 'X'; b[x - 1] = s;
        if (won(s)) return { text: '', prize: 200 }; if (full()) return { text: '🤝 *It\'s a tie!*', over: true };
        if (!foe) { b[best()] = 'O'; if (won('O')) return { text: '🤖 *The bot wins!*', over: true }; if (full()) return { text: '🤝 *It\'s a tie!*', over: true }; } else turn ^= 1;
        return `👉 ${names[turn]} (1-9)`;
    } }, 300); return m.reply(`🎮 *TIC TAC TOE*\n👉 ${names[0]} (1-9)`, { mentions: ment });
});
command({ name: 'stopgame', alias: ['delttt'], desc: 'End the game', category: cat }, async m => { const g = games.get(m.chat); if (!g) throw new Say('❌ *No game running.*'); if (g.by !== m.uid && !m.isOwner && !await m.isAdmin()) throw new Say('❌ *Only the person who started it.*'); end(m); return show(g, `🛑 *Stopped.*${g.solution ? `\n✅ ${g.solution}` : ''}`); });
on('message', async m => {
    const g = games.get(m.chat), t = m.body.trim(); if (!g) return; g.seen++; if (m.isCmd || !t || t.length > 60) return;
    const r = g.try(t, m); if (r === 0) return; const extra = g.mentions ? { mentions: g.mentions } : {};
    if (typeof r === 'string' && r.startsWith('❌')) { await m.react('❌'); return true; }
    if (r === null) { end(m); await show(g, `💀 *You lost!*\n✅ ${g.solution}`); } else if (typeof r === 'number') { end(m); await m.react('🎉'); await show(g, `🎉 *${m.pushName}* got it!\n✅ ${g.solution}\n${win(m.uid, r)}`); }
    else if (r.over) { end(m); await show(g, r.text, extra); } else if (r.prize) { end(m); await m.react('🎉'); await show(g, `${r.text ? `${r.text}\n\n` : ''}🏆 *${m.pushName} wins!*\n${win(m.uid, r.prize)}`, extra); } else { g.restart(); await show(g, r, extra, false); g.restart(); }
    return true;
});
const bet = (m, a, p, n) => { const u = db.user(m.uid), b = /^all$/i.test(a || '') ? Math.min(u.coins, u.endless ? 1e6 : u.coins) : /^\d{1,12}$/.test(a || '') ? +a : 0; if (!b) throw new Say(`🎰 *${p}${n} <bet>*\n💰 ${fmt(u.coins)}`); if (b > u.coins) throw new Say(`❌ *Not enough coins.* (${fmt(u.coins)})`); return [u, b]; };
command({ name: 'slot', alias: ['slots', 'spin'], usage: '<bet>', desc: 'Slot machine', category: cat }, (m, { args, prefix: p }) => { const [u, b] = bet(m, args[0], p, 'slot'), S = ['🍒', '🍋', '🍇', '💎', '7️⃣'], r = [pick(S), pick(S), pick(S)], n = new Set(r).size, w = n === 1 ? b * 8 : n === 2 ? Math.floor(b * 1.4) : 0; u.coins += w - b; db.save(); return m.reply(`🎰 *SLOT*\n\n┃ ${r.join(' │ ')} ┃\n\n${w ? `🎉 *+${fmt(w - b)}*` : `💸 *-${fmt(b)}*`}\n💰 ${fmt(u.coins)}`); });
command({ name: 'coinflip', alias: ['cf'], usage: '<heads|tails> <bet>', desc: 'Coin flip', category: cat }, (m, { args, prefix: p }) => { const s = (args[0] || '').toLowerCase(); if (!['heads', 'tails'].includes(s)) throw new Say(`🪙 *${p}coinflip heads 50*`); const [u, b] = bet(m, args[1], p, 'coinflip heads'), r = pick(['heads', 'tails']), w = r === s; u.coins += w ? Math.floor(b * 0.95) : -b; db.save(); return m.reply(`🪙 *${r.toUpperCase()}*\n${w ? `🎉 +${fmt(Math.floor(b * 0.95))}` : `💸 -${fmt(b)}`}\n💰 ${fmt(u.coins)}`); });
command({ name: 'rps', alias: ['rockpaperscissors'], usage: '<scissors|rock|paper>', desc: 'Rock, paper, scissors', category: cat }, (m, { args, prefix: p }) => { const L = ['scissors', 'rock', 'paper'], E = ['✌️', '✊', '✋'], a = L.indexOf((args[0] || '').toLowerCase()); if (a < 0) throw new Say(`✌️ *${p}rps scissors | rock | paper*`); const b = rand(0, 2), d = (a - b + 3) % 3; return m.reply(`👤 ${E[a]}  VS  ${E[b]} 🤖\n\n${d === 0 ? '🤝 *It\'s a tie!*' : d === 1 ? `🎉 *You won!* ${win(m.uid, 30)}` : '💀 *You lost!*'}`); });
module.exports = { games, show, open, end, win, bet, same, QA };
