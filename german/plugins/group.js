'use strict';
const { command } = require('../lib/command');
const S = require('../lib/style'), db = require('../lib/db'), H = require('../lib/handler');
const { target, at, Say, clip } = require('../lib/util'), { norm } = require('../lib/serialize');
const cat = 'Gruppe', A = { category: cat, admin: true }, B = { ...A, botAdmin: true };
const must = (m, p, c) => { const t = target(m); if (!t) throw new Say(`👤 *${p}${c.name} @user*`); return t; };
/** Owner, Bot und (für .kick) Admins sind geschützt */
async function safe(conn, m, t, admins = true) {
    const g = await H.groupInfo(conn, m.chat, true);
    const p = g.meta.participants.find(x => [x.id, x.lid, x.phoneNumber].filter(Boolean).map(norm).includes(t));
    if (!p) throw new Say('❌ Nicht in der Gruppe.');
    const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean).map(norm);
    if (ids.some(i => H.meIds(conn).includes(i)) || H.isOwner(ids)) throw new Say('👑 *Geschützt.*');
    if (admins && p.admin) throw new Say('🛡️ *Admins kann ich nicht entfernen.*');
    return p.id;
}
command({ name: 'kick', alias: ['ban', 'remove'], usage: '@user', desc: 'Mitglied entfernen', ...B }, async (m, { conn, prefix, command: c }) => {
    const t = must(m, prefix, c); await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t)], 'remove');
    return m.reply(`👢 ${at(t)} entfernt.`, { mentions: [t] });
});
for (const [name, icon, txt] of [['promote', '⬆️', 'ist jetzt *Admin*.'], ['demote', '⬇️', 'ist kein *Admin* mehr.']])
    command({ name, usage: '@user', desc: name === 'promote' ? 'Zum Admin machen' : 'Admin entziehen', ...B }, async (m, { conn, prefix, command: c }) => {
        const t = must(m, prefix, c); await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t, false)], name);
        return m.reply(`${icon} ${at(t)} ${txt}`, { mentions: [t] });
    });
for (const [name, alias, set, ok] of [['mute', ['close'], 'announcement', '🔒 *Gruppe geschlossen.*'], ['unmute', ['open'], 'not_announcement', '🔓 *Gruppe geöffnet.*'],
    ['lock', [], 'locked', '🔒 *Gruppeninfo gesperrt.*'], ['unlock', [], 'unlocked', '🔓 *Gruppeninfo freigegeben.*']])
    command({ name, alias, desc: ok.replace(/[*.🔒🔓]/gu, '').trim(), ...B }, async (m, { conn }) => { await conn.groupSettingUpdate(m.chat, set); return m.reply(ok); });

command({ name: 'link', alias: ['invite', 'gclink'], desc: 'Einladungslink', ...B }, async (m, { conn }) => m.reply(`🔗 https://chat.whatsapp.com/${await conn.groupInviteCode(m.chat)}`));
command({ name: 'revoke', alias: ['resetlink'], desc: 'Link zurücksetzen', ...B }, async (m, { conn }) => { await conn.groupRevokeInvite(m.chat); return m.reply('✅ *Link zurückgesetzt.*'); });
command({ name: 'setname', alias: ['gcname'], usage: '<name>', desc: 'Gruppenname ändern', ...B }, async (m, { conn, text }) => { if (!text) throw new Say('❌ Name fehlt.'); await conn.groupUpdateSubject(m.chat, clip(text, 100)); return m.reply('✅ *Name geändert.*'); });
command({ name: 'setdesc', usage: '<text>', desc: 'Beschreibung ändern', ...B }, async (m, { conn, text }) => { if (!text) throw new Say('❌ Text fehlt.'); await conn.groupUpdateDescription(m.chat, text); return m.reply('✅ *Beschreibung geändert.*'); });
command({ name: 'setppgc', alias: ['setgpp'], usage: '(Bild)', desc: 'Gruppenbild ändern', ...B }, async (m, { conn }) => { const s = m.media('image'); if (!s) throw new Say('🖼️ Antworte auf ein Bild.'); await conn.updateProfilePicture(m.chat, await s.download()); return m.reply('✅ *Gruppenbild geändert.*'); });

const everyone = async (conn, m) => (await H.groupInfo(conn, m.chat, true)).meta.participants.map(p => p.id);
command({ name: 'tagall', alias: ['everyone'], usage: '[text]', desc: 'Alle markieren', ...A }, async (m, { conn, text }) => {
    const ids = await everyone(conn, m);
    return m.reply(`📢 *${text || 'TAG ALL'}*\n\n${ids.map(i => `➤ ${at(i)}`).join('\n')}`, { mentions: ids });
});
command({ name: 'hidetag', alias: ['tag'], usage: '<text>', desc: 'Alle unsichtbar markieren', ...A }, async (m, { conn, text }) => {
    const t = text || m.quoted?.text; if (!t) throw new Say('❌ Text fehlt.');
    return conn.sendMessage(m.chat, { text: t, mentions: await everyone(conn, m) });
});
command({ name: 'admins', alias: ['tagadmins'], usage: '[text]', desc: 'Admins markieren', category: cat, group: true }, async (m, { conn, text }) => {
    const ids = (await H.groupInfo(conn, m.chat)).meta.participants.filter(p => p.admin).map(p => p.id);
    return m.reply(`🛡️ *${text || 'ADMINS'}*\n\n${ids.map(i => `➤ ${at(i)}`).join('\n')}`, { mentions: ids });
});
command({ name: 'groupinfo', alias: ['ginfo', 'infogp'], desc: 'Infos zur Gruppe', category: cat, group: true }, async (m, { conn }) => {
    const { meta: g } = await H.groupInfo(conn, m.chat, true), s = db.group(m.chat);
    return m.reply(S.withFooter(S.box('GROUP INFO', [`📛 ${g.subject}`, `👥 ${g.participants.length} Mitglieder`, `🛡️ ${g.participants.filter(p => p.admin).length} Admins`,
        ...(g.creation ? [`📅 ${new Date(g.creation * 1000).toLocaleDateString('de-DE')}`] : []),
        ...['antilink', 'antidelete', 'antiword', 'welcome', 'goodbye', 'levelup'].map(k => S.status(k, !!(k === 'antiword' ? s.antiwordOn : s[k])))])));
});
command({ name: 'poll', alias: ['umfrage'], usage: '<frage> | a | b', desc: 'Umfrage erstellen', category: cat }, async (m, { text, conn, prefix }) => {
    const [name, ...values] = text.split('|').map(s => s.trim()).filter(Boolean);
    if (values.length < 2 || values.length > 12 || new Set(values).size !== values.length) throw new Say(`📊 *${prefix}poll Pizza oder Döner? | Pizza | Döner*`);
    return conn.sendMessage(m.chat, { poll: { name, values, selectableCount: 1 } });
});
command({ name: 'delete', alias: ['del', 'dlt'], desc: 'Zitierte Nachricht löschen', category: cat }, async (m, { conn }) => {
    if (!m.quoted) throw new Say('🗑️ Antworte auf eine Nachricht.');
    if (!m.isOwner && !await m.isAdmin()) throw new Say('🛡️ *Nur für Admins!*');
    if (!m.quoted.fromMe && !await m.botAdmin()) throw new Say('🤖 *Ich muss dafür Admin sein!*');
    return conn.sendMessage(m.chat, { delete: m.quoted.key });
});
command({ name: 'warn', usage: '@user [grund]', desc: 'Verwarnen (3 = Kick)', ...A }, async (m, { conn, text, prefix, command: c }) => {
    const t = must(m, prefix, c); await safe(conn, m, t);
    const w = db.group(m.chat).warns = db.group(m.chat).warns || {}; w[t] = (w[t] || 0) + 1; db.save();
    const reason = text.replace(/@\d+/g, '').trim();
    if (w[t] < 3) return m.reply(`⚠️ ${at(t)} *${w[t]}/3*${reason ? `\n📝 ${reason}` : ''}`, { mentions: [t] });
    if (!await m.botAdmin()) return m.reply(`⚠️ ${at(t)} *3/3*\n🤖 Zum Entfernen muss ich Admin sein.`, { mentions: [t] });
    await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t)], 'remove'); delete w[t]; db.save();
    return m.reply(`👢 ${at(t)} *3/3* – entfernt.`, { mentions: [t] });
});
command({ name: 'unwarn', alias: ['resetwarn'], usage: '@user', desc: 'Verwarnungen löschen', ...A }, async (m, { prefix, command: c }) => { const t = must(m, prefix, c); delete (db.group(m.chat).warns || {})[t]; db.save(); return m.reply(`✅ ${at(t)} *0/3*`, { mentions: [t] }); });
command({ name: 'listwarn', alias: ['warns'], desc: 'Alle Verwarnungen', category: cat, group: true }, async m => { const w = Object.entries(db.group(m.chat).warns || {}); return m.reply(w.length ? `⚠️ *WARNS*\n${w.map(([j, n]) => `➤ ${at(j)} ${n}/3`).join('\n')}` : '✅ *Keine Verwarnungen.*', { mentions: w.map(x => x[0]) }); });
