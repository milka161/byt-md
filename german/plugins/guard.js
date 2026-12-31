'use strict';
// Schalter mit Wirkung: Antilink, Antiword, Antidelete, Welcome, Goodbye, AFK
const { command, on } = require('../lib/command');
const S = require('../lib/style'), db = require('../lib/db'), H = require('../lib/handler');
const { at, num, Say, left, clip, avatar, card } = require('../lib/util'), { textOf, norm } = require('../lib/serialize');
const { normalizeMessageContent } = require('@whiskeysockets/baileys');
const A = { category: 'Schutz', admin: true };

function toggle(name, label, extra = {}) {
    command({ name, usage: extra.usage || 'on | off', desc: `${label} an/aus`, ...A, botAdmin: !!extra.botAdmin, alias: extra.alias }, async (m, { args, text, prefix: p }) => {
        const g = db.group(m.chat), a = (args[0] || '').toLowerCase();
        if (a === 'on' || a === 'off') { g[name] = a === 'on' ? (g[name] || true) : false; db.save(); return m.reply(S.toggled(label, a === 'on')); }
        if (extra.more && a) { const r = await extra.more(g, a, text.slice(args[0].length).trim()); if (r) { db.save(); return m.reply(r); } }
        return m.reply(`${S.status(label, !!g[name])}\n\n> *Usage:*\n- ${p}${name} on | off${extra.help ? `\n- ${extra.help(p)}` : ''}`);
    });
}
const templ = key => (g, a, rest) => {
    if (a === 'reset') { delete g[`${key}Text`]; return `✅ *${key} zurückgesetzt.*`; }
    if (a !== 'set' || !rest) return null;
    g[`${key}Text`] = clip(rest, 1000); g[key] = true; return `✅ *${key} gesetzt.*`;
};
toggle('antilink', 'Antilink', { botAdmin: true, usage: 'on | all | off', help: p => `${p}antilink all (jeder Link, sonst nur WhatsApp-Einladungen)`, more: (g, a) => (a === 'all' ? (g.antilink = 'all', '✅ *Antilink* ist jetzt *an* (alle Links).') : null) });
toggle('antidelete', 'Antidelete', { alias: ['antidel'] });
toggle('welcome', 'Welcome', { usage: 'on | off | set <text>', more: templ('welcome'), help: p => `${p}welcome set Hey &user in &group (&count, &desc)` });
toggle('goodbye', 'Goodbye', { usage: 'on | off | set <text>', more: templ('goodbye'), help: p => `${p}goodbye set Tschüss &user` });
toggle('levelup', 'Level-Up');
command({ name: 'antiword', usage: 'on | off | add | del <wort>', desc: 'Wörter verbieten', ...A, botAdmin: true }, async (m, { args, prefix: p }) => {
    const g = db.group(m.chat), a = (args[0] || '').toLowerCase(), w = args.slice(1).join(' ').toLowerCase(); g.words = g.words || [];
    if (a === 'on' || a === 'off') { g.antiwordOn = a === 'on'; db.save(); return m.reply(S.toggled('Antiword', g.antiwordOn)); }
    if (a === 'add' && w) { if (!g.words.includes(w)) g.words.push(w); g.antiwordOn = true; db.save(); return m.reply(`✅ *${w}* hinzugefügt.`); }
    if (a === 'del' && w) { g.words = g.words.filter(x => x !== w); db.save(); return m.reply(`✅ *${w}* entfernt.`); }
    return m.reply(`${S.status('Antiword', !!g.antiwordOn)}\n📝 ${g.words.join(', ') || '-'}\n\n> *Usage:*\n- ${p}antiword on | off\n- ${p}antiword add | del <wort>`);
});

// ── AFK ──
command({ name: 'afk', usage: '[grund]', desc: 'Abwesend melden' }, m => { db.user(m.uid).afk = { t: Date.now(), why: clip(m.body.split(/\s+/).slice(1).join(' '), 150), ids: m.ids }; db.save(); return m.reply(`💤 *${m.pushName}* ist jetzt *AFK*.`); });

// ── Nachrichten prüfen ──
const store = new Map();                                                  // für Antidelete, nur im Speicher
on('message', async (m, { conn }) => {
    if (!m.isGroup) return;
    const g = db.group(m.chat);
    if (g.antidelete && !m.fromMe && m.kind) { store.set(m.key.id, { t: Date.now(), chat: m.chat, msg: m.raw }); if (store.size > 600) store.delete(store.keys().next().value); }
    const u = db.data.users[m.uid];
    if (u?.afk && !m.isCmd && Date.now() - u.afk.t > 3000) { const t = left(Date.now() - u.afk.t); delete u.afk; db.save(); await m.reply(`👋 *${m.pushName}* ist zurück. (${t})`); }
    const asked = [...m.mentioned, m.quoted?.sender].filter(Boolean);
    if (asked.length && !m.fromMe) { const a = Object.values(db.data.users).find(x => x.afk?.ids?.some(i => asked.includes(i))); if (a) await m.reply(`💤 *AFK* seit ${left(Date.now() - a.afk.t)}${a.afk.why ? `\n📝 ${a.afk.why}` : ''}`); }

    if (m.fromMe || m.isOwner || !m.body) return;
    const link = g.antilink && (/(chat\.whatsapp\.com\/|whatsapp\.com\/channel\/)/i.test(m.body) || (g.antilink === 'all' && /\b(https?:\/\/|www\.)\S+/i.test(m.body)));
    const word = g.antiwordOn && (g.words || []).find(w => ` ${m.body.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${w} `));
    if ((!link && !word) || await m.isAdmin() || !await m.botAdmin()) return;
    await conn.sendMessage(m.chat, { delete: m.key });
    await conn.sendMessage(m.chat, { text: link ? `🚫 *ANTILINK*\n${at(m.sender)} Links sind verboten!` : `🚫 *ANTIWORD*\n${at(m.sender)} Dieses Wort ist verboten!`, mentions: [m.sender] });
    return true;
});
on('delete', async (conn, msg, key) => {
    const e = store.get(key.id);
    if (!e || e.chat !== msg.key.remoteJid || !db.group(e.chat).antidelete) return;
    store.delete(key.id);
    const who = norm(e.msg.key.participant);
    if (norm(msg.key.participant) !== who || Date.now() - e.t > 6 * 36e5) return;    // Löschungen durch Admins bleiben gelöscht
    if (Object.keys(e.msg.message || {}).some(k => /viewOnce/i.test(k))) return;     // Einmal-Ansicht bleibt privat
    const c = normalizeMessageContent(e.msg.message), t = textOf(c), media = !(c.conversation || c.extendedTextMessage);
    await conn.sendMessage(e.chat, { text: `🗑️ *ANTIDELETE*\n👤 ${at(who)}${!media && t ? `\n💬 ${t}` : ''}`, mentions: [who] });
    if (media) await conn.sendMessage(e.chat, { forward: e.msg });
});

// ── Welcome / Goodbye ──
on('group', async (conn, { chat, action, people }) => {
    const g = db.group(chat), key = action === 'add' ? 'welcome' : action === 'remove' ? 'goodbye' : null;
    if (!key || !g[key]) return;
    const { meta } = await H.groupInfo(conn, chat, true);
    for (const p of people.slice(0, 5)) {
        const tpl = g[`${key}Text`] || (key === 'welcome' ? '👋 *WELCOME* &user\n\n📛 &group\n👥 Mitglied Nr. &count' : '👋 *GOODBYE* &user');
        const vars = { user: at(p), group: meta.subject, count: meta.participants.length, desc: meta.desc || '' };
        const text = tpl.replace(/&(user|group|count|desc)/g, (_, k) => vars[k]);
        const image = await card(async () => require('../lib/cards').welcome({ ...await require('../lib/names').person(conn, chat, p), group: meta.subject, count: meta.participants.length, bye: key === 'goodbye' }));
        await conn.sendMessage(chat, image ? { image, caption: text, mentions: [p] } : { text, mentions: [p] });
    }
});
module.exports = { store };
