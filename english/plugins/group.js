'use strict';
const { command } = require('../lib/command');
const S = require('../lib/style'), db = require('../lib/db'), H = require('../lib/handler');
const { target, at, Say, clip } = require('../lib/util'), { norm } = require('../lib/serialize');
const cat = 'Group', A = { category: cat, admin: true }, B = { ...A, botAdmin: true };
const must = (m, p, c) => { const t = target(m); if (!t) throw new Say(`👤 *${p}${c.name} @user*`); return t; };
/** Owner, bot and (for .kick) admins are protected */
async function safe(conn, m, t, admins = true) {
    const g = await H.groupInfo(conn, m.chat, true);
    const p = g.meta.participants.find(x => [x.id, x.lid, x.phoneNumber].filter(Boolean).map(norm).includes(t));
    if (!p) throw new Say('❌ Not in the group.');
    const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean).map(norm);
    if (ids.some(i => H.meIds(conn).includes(i)) || H.isOwner(ids)) throw new Say('👑 *Protected.*');
    if (admins && p.admin) throw new Say('🛡️ *I cannot remove admins.*');
    return p.id;
}
command({ name: 'kick', alias: ['ban', 'remove'], usage: '@user', desc: 'Remove a member', ...B }, async (m, { conn, prefix, command: c }) => {
    const t = must(m, prefix, c); await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t)], 'remove');
    return m.reply(`👢 ${at(t)} removed.`, { mentions: [t] });
});
for (const [name, icon, txt] of [['promote', '⬆️', 'is now an *admin*.'], ['demote', '⬇️', 'is no longer an *admin*.']])
    command({ name, usage: '@user', desc: name === 'promote' ? 'Make someone an admin' : 'Take admin rights away', ...B }, async (m, { conn, prefix, command: c }) => {
        const t = must(m, prefix, c); await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t, false)], name);
        return m.reply(`${icon} ${at(t)} ${txt}`, { mentions: [t] });
    });
for (const [name, alias, set, ok] of [['mute', ['close'], 'announcement', '🔒 *Group closed.*'], ['unmute', ['open'], 'not_announcement', '🔓 *Group opened.*'],
    ['lock', [], 'locked', '🔒 *Group info locked.*'], ['unlock', [], 'unlocked', '🔓 *Group info unlocked.*']])
    command({ name, alias, desc: ok.replace(/[*.🔒🔓]/gu, '').trim(), ...B }, async (m, { conn }) => { await conn.groupSettingUpdate(m.chat, set); return m.reply(ok); });

command({ name: 'link', alias: ['invite', 'gclink'], desc: 'Invite link', ...B }, async (m, { conn }) => m.reply(`🔗 https://chat.whatsapp.com/${await conn.groupInviteCode(m.chat)}`));
command({ name: 'revoke', alias: ['resetlink'], desc: 'Reset the link', ...B }, async (m, { conn }) => { await conn.groupRevokeInvite(m.chat); return m.reply('✅ *Link reset.*'); });
command({ name: 'setname', alias: ['gcname'], usage: '<name>', desc: 'Change the group name', ...B }, async (m, { conn, text }) => { if (!text) throw new Say('❌ Name is missing.'); await conn.groupUpdateSubject(m.chat, clip(text, 100)); return m.reply('✅ *Name changed.*'); });
command({ name: 'setdesc', usage: '<text>', desc: 'Change the description', ...B }, async (m, { conn, text }) => { if (!text) throw new Say('❌ Text is missing.'); await conn.groupUpdateDescription(m.chat, text); return m.reply('✅ *Description changed.*'); });
command({ name: 'setppgc', alias: ['setgpp'], usage: '(image)', desc: 'Change the group picture', ...B }, async (m, { conn }) => { const s = m.media('image'); if (!s) throw new Say('🖼️ Reply to a picture.'); await conn.updateProfilePicture(m.chat, await s.download()); return m.reply('✅ *Group picture changed.*'); });

const everyone = async (conn, m) => (await H.groupInfo(conn, m.chat, true)).meta.participants.map(p => p.id);
command({ name: 'tagall', alias: ['everyone'], usage: '[text]', desc: 'Mention everyone', ...A }, async (m, { conn, text }) => {
    const ids = await everyone(conn, m);
    return m.reply(`📢 *${text || 'TAG ALL'}*\n\n${ids.map(i => `➤ ${at(i)}`).join('\n')}`, { mentions: ids });
});
command({ name: 'hidetag', alias: ['tag'], usage: '<text>', desc: 'Mention everyone invisibly', ...A }, async (m, { conn, text }) => {
    const t = text || m.quoted?.text; if (!t) throw new Say('❌ Text is missing.');
    return conn.sendMessage(m.chat, { text: t, mentions: await everyone(conn, m) });
});
command({ name: 'admins', alias: ['tagadmins'], usage: '[text]', desc: 'Mention the admins', category: cat, group: true }, async (m, { conn, text }) => {
    const ids = (await H.groupInfo(conn, m.chat)).meta.participants.filter(p => p.admin).map(p => p.id);
    return m.reply(`🛡️ *${text || 'ADMINS'}*\n\n${ids.map(i => `➤ ${at(i)}`).join('\n')}`, { mentions: ids });
});
command({ name: 'groupinfo', alias: ['ginfo', 'infogp'], desc: 'Info about the group', category: cat, group: true }, async (m, { conn }) => {
    const { meta: g } = await H.groupInfo(conn, m.chat, true), s = db.group(m.chat);
    return m.reply(S.withFooter(S.box('GROUP INFO', [`📛 ${g.subject}`, `👥 ${g.participants.length} members`, `🛡️ ${g.participants.filter(p => p.admin).length} admins`,
        ...(g.creation ? [`📅 ${new Date(g.creation * 1000).toLocaleDateString('en-GB')}`] : []),
        ...['antilink', 'antidelete', 'antiword', 'welcome', 'goodbye', 'levelup'].map(k => S.status(k, !!(k === 'antiword' ? s.antiwordOn : s[k])))])));
});
command({ name: 'poll', alias: ['survey'], usage: '<question> | a | b', desc: 'Create a poll', category: cat }, async (m, { text, conn, prefix }) => {
    const [name, ...values] = text.split('|').map(s => s.trim()).filter(Boolean);
    if (values.length < 2 || values.length > 12 || new Set(values).size !== values.length) throw new Say(`📊 *${prefix}poll Pizza or kebab? | Pizza | Kebab*`);
    return conn.sendMessage(m.chat, { poll: { name, values, selectableCount: 1 } });
});
command({ name: 'delete', alias: ['del', 'dlt'], desc: 'Delete the quoted message', category: cat }, async (m, { conn }) => {
    if (!m.quoted) throw new Say('🗑️ Reply to a message.');
    if (!m.isOwner && !await m.isAdmin()) throw new Say('🛡️ *Admins only!*');
    if (!m.quoted.fromMe && !await m.botAdmin()) throw new Say('🤖 *I need to be an admin for that!*');
    return conn.sendMessage(m.chat, { delete: m.quoted.key });
});
command({ name: 'warn', usage: '@user [reason]', desc: 'Warn someone (3 = kick)', ...A }, async (m, { conn, text, prefix, command: c }) => {
    const t = must(m, prefix, c); await safe(conn, m, t);
    const w = db.group(m.chat).warns = db.group(m.chat).warns || {}; w[t] = (w[t] || 0) + 1; db.save();
    const reason = text.replace(/@\d+/g, '').trim();
    if (w[t] < 3) return m.reply(`⚠️ ${at(t)} *${w[t]}/3*${reason ? `\n📝 ${reason}` : ''}`, { mentions: [t] });
    if (!await m.botAdmin()) return m.reply(`⚠️ ${at(t)} *3/3*\n🤖 I need to be an admin to remove someone.`, { mentions: [t] });
    await conn.groupParticipantsUpdate(m.chat, [await safe(conn, m, t)], 'remove'); delete w[t]; db.save();
    return m.reply(`👢 ${at(t)} *3/3*, removed.`, { mentions: [t] });
});
command({ name: 'unwarn', alias: ['resetwarn'], usage: '@user', desc: 'Delete warnings', ...A }, async (m, { prefix, command: c }) => { const t = must(m, prefix, c); delete (db.group(m.chat).warns || {})[t]; db.save(); return m.reply(`✅ ${at(t)} *0/3*`, { mentions: [t] }); });
command({ name: 'listwarn', alias: ['warns'], desc: 'All warnings', category: cat, group: true }, async m => { const w = Object.entries(db.group(m.chat).warns || {}); return m.reply(w.length ? `⚠️ *WARNS*\n${w.map(([j, n]) => `➤ ${at(j)} ${n}/3`).join('\n')}` : '✅ *No warnings.*', { mentions: w.map(x => x[0]) }); });
