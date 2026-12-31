'use strict';
const { command, on } = require('../lib/command');
const S = require('../lib/style'), db = require('../lib/db'), C = require('../config');
const { target, at, Say, sleep, clip } = require('../lib/util');
const { uidOf } = require('../lib/handler');
const O = { category: 'Owner', owner: true };
command({ name: 'mode', usage: 'public | private', desc: 'Who may use the bot', ...O }, (m, { args, prefix: p }) => {
    const a = (args[0] || '').toLowerCase();
    if (!['public', 'private'].includes(a)) return m.reply(`⚙️ *Mode:* ${db.data.settings.mode || C.mode}\n\n> *Usage:*\n- ${p}mode public | private`);
    db.data.settings.mode = a; db.save(); return m.reply(`✅ *Mode* is now *${a}*.`);
});
command({ name: 'setprefix', usage: '<character>', desc: 'Change the prefix', ...O }, (m, { args }) => {
    if (!/^[^\p{L}\p{N}\s]{1,2}$/u.test(args[0] || '')) throw new Say('❌ 1–2 special characters, for example *!*');
    db.data.settings.prefix = args[0]; db.save(); return m.reply(`✅ *Prefix* is now *${args[0]}*`);
});
for (const [name, val] of [['banuser', true], ['unbanuser', false]]) command({ name, usage: '@user', desc: val ? 'Ban a user' : 'Unban a user', ...O }, async (m, { conn, prefix: p }) => {
    const t = target(m); if (!t) throw new Say(`👤 *${p}${name} @user*`);
    db.user(await uidOf(conn, m, t)).banned = val; db.save(); return m.reply(`${val ? '🚫' : '✅'} ${at(t)} ${val ? 'banned' : 'unbanned'}.`, { mentions: [t] });
});
for (const [name, val] of [['banchat', true], ['unbanchat', false]]) command({ name, desc: val ? 'Switch the bot off here' : 'Switch the bot on here', ...O }, m => { db.group(m.chat).banned = val; db.save(); return m.reply(S.toggled('Bot', !val)); });
for (const name of ['block', 'unblock']) command({ name, usage: '@user', desc: name === 'block' ? 'Block a contact' : 'Unblock a contact', ...O }, async (m, { conn, prefix: p }) => {
    const t = target(m); if (!t) throw new Say(`👤 *${p}${name} @user*`);
    await conn.updateBlockStatus(t, name); return m.reply(`✅ ${at(t)} ${name === 'block' ? 'blocked' : 'unblocked'}.`, { mentions: [t] });
});
command({ name: 'join', usage: '<link>', desc: 'Join a group', ...O }, async (m, { conn, text }) => { const c = /chat\.whatsapp\.com\/([\w-]+)/.exec(text)?.[1]; if (!c) throw new Say('🔗 Group link is missing.'); await conn.groupAcceptInvite(c); return m.reply('✅ *Joined.*'); });
command({ name: 'leave', usage: 'yes', desc: 'Leave the group', group: true, ...O }, async (m, { conn, args, prefix: p }) => { if (args[0] !== 'yes') throw new Say(`⚠️ *YOUR* account leaves the group. Sure? *${p}leave yes*`); return conn.groupLeave(m.chat); });
command({ name: 'grouplist', alias: ['groups'], desc: 'All groups', ...O }, async (m, { conn }) => {
    if (m.isGroup) throw new Say('✉️ *Private chat only!*');
    const l = Object.values(await conn.groupFetchAllParticipating());
    return m.reply(clip(`👥 *GROUPS (${l.length})*\n\n${l.map(g => `➤ ${g.subject} (${g.participants.length})`).join('\n')}`, 6000));
});
command({ name: 'setbio', usage: '<text>', desc: 'Info text of the account', ...O }, async (m, { conn, text }) => { if (!text) throw new Say('❌ Text is missing.'); await conn.updateProfileStatus(clip(text, 139)); return m.reply('✅ *Bio changed.*'); });
command({ name: 'backup', desc: 'Send data.json', ...O }, m => { if (m.isGroup) throw new Say('✉️ *Private chat only!*'); return m.send({ document: Buffer.from(JSON.stringify(db.data)), fileName: 'byt-md-backup.json', mimetype: 'application/json' }); });
command({ name: 'restart', alias: ['reboot'], desc: 'Restart the bot', ...O }, async m => { await m.reply('🔄 *Restarting…*'); await sleep(1000); db.flush(); process.exit(42); });
command({ name: 'setpp', usage: '(image)', desc: 'Change your profile picture', ...O }, async (m, { conn }) => { const s = m.media('image'); if (!s) throw new Say('🖼️ Reply to a picture.'); await conn.updateProfilePicture(conn.user.id, await s.download()); return m.reply('✅ *Profile picture changed.*'); });
command({ name: 'blocklist', alias: ['blocked'], desc: 'Blocked contacts', ...O }, async (m, { conn }) => { if (m.isGroup) throw new Say('✉️ *Private chat only!*'); const l = await conn.fetchBlocklist(); return m.reply(`🚫 *BLOCKED (${l.length})*\n${l.slice(0, 100).map(j => `➤ ${at(j)}`).join('\n')}`); });
command({ name: 'cleartmp', desc: 'Delete temporary files', ...O }, m => { const fs = require('fs'), path = require('path'), { TMP } = require('../lib/media'); let n = 0; for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); try { if (Date.now() - fs.statSync(p).mtimeMs > 6e5) { fs.unlinkSync(p); n++; } } catch { /* in use */ } } return m.reply(`🧹 *${n}* files deleted.`); });
command({ name: 'anticall', usage: 'on | off', desc: 'Reject calls automatically', ...O }, (m, { args, prefix: p }) => { const s = db.data.settings; if (!['on', 'off'].includes(args[0])) return m.reply(`${S.status('Anticall', !!s.anticall)}\n\n> *Usage:*\n- ${p}anticall on | off`); s.anticall = args[0] === 'on'; db.save(); return m.reply(S.toggled('Anticall', s.anticall)); });
command({ name: 'userlist', alias: ['banlist'], desc: 'Banned users', ...O }, m => { const l = Object.entries(db.data.users).filter(x => x[1].banned); return m.reply(`🚫 *BANNED (${l.length})*\n${l.map(([j, u]) => `➤ ${u.name || at(j)}`).join('\n') || '-'}`); });
on('connect', conn => conn.ev.on('call', async l => { if (db.data.settings.anticall) for (const c of l) if (c.status === 'offer') try { await conn.rejectCall(c.id, c.from); } catch (e) { console.error('Call:', e.message); } }));
