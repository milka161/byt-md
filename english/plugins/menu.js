'use strict';
const os = require('os');
const { command, on, byCategory, commands, find } = require('../lib/command');
const S = require('../lib/style'), C = require('../config'), db = require('../lib/db');
const { left, Say } = require('../lib/util'), stats = require('../lib/stats'), banner = require('../lib/banner'), B = require('../lib/buttons');
const t0 = stats.started;
const ICON = { General: '📌', Download: '📥', Search: '🔎', Sticker: '🏷️', Image: '🎨', Logo: '✨', Video: '🎬', Audio: '🎧', Tools: '🧰', AI: '🤖', Games: '🎮', Fun: '🎉', Reactions: '💞', RPG: '💰', Group: '👥', Protection: '🛡️', Owner: '👑' };
const MORE = String.fromCharCode(8206).repeat(4001);                      // "Read more", so that the full list does not fill the chat
const NEW = ['guesspokemon', 'songquiz', 'quiz', 'device', 'ascii', 'crypto', 'weather', 'setbanner', 'partner', 'ship', 'ttt', 'connect4'];
const line = (c, p) => `│ ${p}${c.name}${c.usage ? ` _${c.usage}_` : ''}`;
const block = (cat, list, p) => `╭─❏ ${ICON[cat] || '🔹'} *${cat.toUpperCase()}* ❏\n${list.map(c => line(c, p)).join('\n')}\n╰─────────────────`;
const some = (icon, title, list, p) => `╭─❏ ${icon} *${title}* ❏\n${list.map(c => `${line(c, p)}\n│    ${c.desc}`).join('\n')}\n╰─────────────────`;
const shown = () => commands.filter(c => !c.hidden && !c.owner);
/** Extra pages: popular, new, random */
const PAGES = {
    popular: p => { const n = stats.all().cmds, l = shown().filter(c => n[c.name] && c.name !== 'menu').sort((a, b) => n[b.name] - n[a.name]).slice(0, 10); return some('🔥', 'POPULAR', l.length ? l : ['play', 'sticker', 'weather', 'ttt', 'tiktok'].map(find).filter(Boolean), p); },
    new: p => some('🆕', 'NEW', NEW.map(find).filter(Boolean), p),
    random: p => some('🎲', 'RANDOM', [...shown()].sort(() => Math.random() - 0.5).slice(0, 5), p),
};
// Last menu per person: choose by number or button, the page gets edited instead of sent again
const open = new Map();
const cats = () => [...byCategory()];
async function page(m, conn, text) {
    const id = `${m.chat}|${m.uid}`, o = open.get(id), full = S.withFooter(text);
    // Only edit while the page is still near the bottom. Otherwise it is sent again and the old one is deleted.
    if (o?.page && !o.stale && o.seen <= 3 && Date.now() - o.pt < 12 * 6e4) { o.t = Date.now(); return conn.sendMessage(m.chat, { text: full, edit: o.page }); }
    const s = await m.reply(full); open.set(id, { ...(o || {}), t: Date.now(), page: s?.key, pt: Date.now(), seen: 0, stale: false }); if (o?.page && s?.key) conn.sendMessage(m.chat, { delete: o.page }).catch(() => {}); if (open.size > 500) open.delete(open.keys().next().value); return s;
}
const numbers = () => cats().map(([k, l], i) => `*${i + 1}* ${ICON[k] || '🔹'} ${k} (${l.length})`).join('\n');

command({ name: 'menu', alias: ['help', 'h', 'allmenu', 'cmds'], usage: '[category|command|all]', desc: 'All commands' }, async (m, { text, conn, prefix: p }) => {
    const q = text.toLowerCase().replace(p, ''), btn = db.data.settings.buttons !== 'off';
    if (q === 'all' || q === 'full') return conn.sendMessage(m.chat, { text: `📋 *COMMANDS*\n${MORE}\n${cats().map(([k, l]) => block(k, l, p)).join('\n\n')}\n\n${S.FOOTER}` });
    if (q === 'list') {
        const o = open.get(`${m.chat}|${m.uid}`); if (o) o.stale = true;
        if (btn) try { return await B.list(conn, m.chat, { title: 'MENU', text: 'Choose a category', footer: `${C.name} · ${C.studio}`, button: 'Categories', sections: [{ title: 'Categories', rows: cats().map(([k, l]) => ({ id: `${p}menu ${k.toLowerCase()}`, title: `${ICON[k] || '🔹'} ${k}`, desc: `${l.length} commands` })) }, { title: 'More', rows: [['Popular', 'popular'], ['New', 'new'], ['Random', 'random'], ['All commands', 'all']].map(([title, id]) => ({ id: `${p}menu ${id}`, title })) }] }); } catch (e) { console.error('List:', e.message); }
        open.set(`${m.chat}|${m.uid}`, { ...(open.get(`${m.chat}|${m.uid}`) || { seen: 0 }), num: true, t: Date.now() });
        return page(m, conn, `📋 *CATEGORIES*\n\n${numbers()}`);
    }
    if (q) {
        const cat = cats().find(([k]) => k.toLowerCase() === q);
        const content = cat ? block(cat[0], cat[1], p) : Object.hasOwn(PAGES, q) ? PAGES[q](p) : null;
        if (content) return m.tap ? page(m, conn, content) : m.reply(S.withFooter(content));
        const c = find(q);
        if (!c) return m.reply(`❌ *${p}${q}* not found.`);
        return m.reply(S.withFooter(S.box(p + c.name, [`📝 ${c.desc}`, `⌨️ ${p}${c.name}${c.usage ? ` ${c.usage}` : ''}`,
            ...(c.names[1] ? [`🔁 ${c.names.slice(1).map(n => p + n).join(', ')}`] : []), `📂 ${c.category}`,
            ...(c.owner ? ['👑 Owner'] : c.admin ? ['🛡️ Admins'] : c.group ? ['👥 Group'] : [])])));
    }
    const u = db.data.users[m.uid] && db.user(m.uid), lvl = u?.level || 1;
    const head = `╭═══ *${C.name}* ═══⊷\n${[['User', m.pushName], ['Rank', `${require('./rpg').rank(lvl)} · Level ${lvl}`], ['Uptime', left(Date.now() - t0)], ['Users', stats.users()], ['Commands', commands.filter(c => !c.hidden).length], ['Prefix', p], ['Mode', db.data.settings.mode || C.mode]].map(([k, v]) => `┃❃│ ${k} : ${v}`).join('\n')}\n╰═════════════════⊷`;
    const remember = (s, num = true) => { const o = open.get(`${m.chat}|${m.uid}`); open.set(`${m.chat}|${m.uid}`, { page: o?.page, pt: o?.pt, stale: true, num, t: Date.now(), menu: s?.key?.id, seen: 0 }); return s; };
    const b = await banner.get(conn).catch(e => { console.error('Banner:', e.message); return null; });
    if (btn && b?.kind !== 'video') try { return remember(await B.replies(conn, m.chat, { text: head, footer: `${C.studio}`, image: b?.data, quoted: m.raw, buttons: [['Categories', 'list'], ['Popular', 'popular'], ['Random', 'random']].map(([t, id]) => ({ text: t, id: `${p}menu ${id}` })) }), false); } catch (e) { console.error('Buttons:', e.message); }
    const body = `${head}\n\n${numbers()}\n\n↩️ Reply with the *number*.\n📋 *${p}menu all* · 🔥 *${p}menu popular* · 🆕 *${p}menu new*`;
    if (b) try { return remember(await m.send(b.kind === 'video' ? { video: b.data, gifPlayback: true, caption: body } : { image: b.data, caption: body })); } catch (e) { console.error('Banner:', e.message); }
    return remember(await m.reply(body));
});
// Number after .menu, only if the numbers were shown in the menu (buttons off or fallback): only for the person who opened the menu (5 min) or as a reply to the menu. Running games come first.
on('message', async (m, { conn, prefix: p }) => {
    for (const [id, o] of open) if (id.startsWith(`${m.chat}|`)) o.seen++;
    if (m.isCmd || !/^\d{1,2}$/.test(m.body.trim())) return;
    const mine = open.get(`${m.chat}|${m.uid}`), quoted = m.quoted && [...open].some(([id, o]) => id.startsWith(`${m.chat}|`) && o.num && [o.menu, o.page?.id].includes(m.quoted.key.id));
    if (!quoted && (m.quoted || !mine?.num || Date.now() - mine.t > 3e5 || require('./games').games.has(m.chat))) return;
    if (!m.isOwner && ((db.data.settings.mode || C.mode) === 'private' || db.data.users[m.uid]?.banned || db.group(m.chat).banned)) return;
    const c = cats()[+m.body.trim() - 1]; if (!c) return; await page(m, conn, block(c[0], c[1], p)); return true;
});
command({ name: 'setbanner', usage: '(image/video) | reset', desc: 'Change the banner of the menu', category: 'Owner', owner: true }, async (m, { args, prefix: p }) => {
    if (args[0] === 'reset') { banner.reset(); return m.reply('✅ *Banner reset.*'); }
    const s = m.media('image', 'video'); if (!s) throw new Say(`🖼️ Reply to a picture or video.\n\n> *Usage:*\n- ${p}setbanner\n- ${p}setbanner reset`);
    await banner.set(await s.download(), s.kind === 'video'); return m.reply('✅ *Banner changed.*');
});
command({ name: 'ping', alias: ['speed'], desc: 'Response time' }, async (m, { conn }) => {
    const t = Date.now(), s = await m.reply('🏓 *Ping!*');
    return conn.sendMessage(m.chat, { text: `🏓 *Pong!* ${Date.now() - t} ms`, edit: s.key });
});
command({ name: 'alive', desc: 'Is the bot on?' }, m => m.reply(S.withFooter(`✅ *Online*\n⏱️ ${left(Date.now() - t0)}`)));
command({ name: 'runtime', alias: ['uptime', 'info', 'sys'], desc: 'Uptime and system' }, m => m.reply(S.withFooter(S.box('SYSTEM', [
    `⏱️ Uptime: ${left(Date.now() - t0)}`, `🟢 RAM: ${Math.round(process.memoryUsage().rss / 1048576)} MB / ${Math.round(os.totalmem() / 1073741824)} GB`,
    `💻 ${os.type()} ${os.arch()}`, `🟩 Node ${process.version}`]))));
command({ name: 'owner', alias: ['creator'], desc: 'Contact of the owner' }, m => m.send({ contacts: { displayName: 'Owner', contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${C.studio}\nTEL;waid=${C.owners[0]}:+${C.owners[0]}\nEND:VCARD` }] } }));
