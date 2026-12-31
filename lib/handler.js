'use strict';
// Verteilt eingehende Nachrichten und Gruppen-Ereignisse an die Plugins.
const C = require('../config'), db = require('./db'), registry = require('./command');
const { serialize, norm } = require('./serialize');
const { num, Say, left } = require('./util'), stats = require('./stats');

const prefix = () => db.data.settings.prefix || C.prefix;
const isOwner = ids => ids.some(j => C.owners.map(String).includes(num(j)));

// ── Gruppendaten (kurz zwischengespeichert) ──
const cache = new Map(), names = new Map();                                 // names: Gruppennamen fürs Dashboard
async function groupInfo(conn, chat, fresh = false) {
    const old = cache.get(chat);
    if (!fresh && old && Date.now() - old.t < 60000) return old;
    const meta = await conn.groupMetadata(chat);
    const admins = new Set(meta.participants.filter(p => p.admin).flatMap(p => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(norm)));
    const e = { t: Date.now(), meta, admins };
    cache.set(chat, e);
    return e;
}
const meIds = conn => [conn.user.id, conn.user.lid].filter(Boolean).map(norm);
/** @Erwähnung → derselbe Schlüssel wie m.uid (LID, falls bekannt) */
async function uidOf(conn, m, jid) {
    if (!m.isGroup || jid.endsWith('@lid')) return jid;
    const p = (await groupInfo(conn, m.chat)).meta.participants.find(x => [x.id, x.lid, x.phoneNumber].filter(Boolean).map(norm).includes(jid));
    return norm([p?.id, p?.lid].find(x => x?.endsWith('@lid')) || jid);
}
const has = (g, ids) => ids.some(j => g.admins.has(j));
const flood = new Map();
function tooFast(uid) {                                                   // höchstens 8 Befehle in 10 Sek. pro Person
    const now = Date.now(), l = (flood.get(uid) || []).filter(t => now - t < 10000);
    l.push(now); flood.set(uid, l);
    if (flood.size > 2000) flood.clear();
    return l.length > 8;
}

async function onMessage(conn, msg) {
    const proto = msg.message?.protocolMessage;
    if (proto?.type === 0 && proto.key) { for (const h of registry.hooks.delete) await h(conn, msg, proto.key); return; }
    if (!msg.message || msg.key.remoteJid === 'status@broadcast') return;
    const m = serialize(conn, msg), p = prefix();
    m.isOwner = m.fromMe || isOwner(m.ids);
    m.isCmd = m.body.startsWith(p) && !!registry.find(m.body.slice(p.length).trim().split(/\s+/)[0]);
    m.isAdmin = async () => m.isGroup && has(await groupInfo(conn, m.chat), m.ids);
    m.botAdmin = async () => m.isGroup && has(await groupInfo(conn, m.chat), meIds(conn));

    if (m.kind) stats.message();
    for (const h of registry.hooks.message) {
        try { if (await h(m, { conn, prefix: p })) return; } catch (e) { console.error('Hook:', e.message); }
    }
    if (!m.isCmd || (m.fromMe && !C.selfReply)) return;
    const age = Date.now() / 1000 - Number(msg.messageTimestamp || 0);
    if (Number(msg.messageTimestamp) && age > 180) return;                // Befehle aus der Zeit, als der Bot aus war
    if (!m.isOwner) {
        if ((db.data.settings.mode || C.mode) === 'private') return;
        if (db.data.users[m.uid]?.banned || db.group(m.chat).banned) return;
        if (tooFast(m.uid)) return;
        if (db.data.settings.off?.includes(registry.find(m.body.slice(p.length).trim().split(/\s+/)[0]).name)) return;     // im Dashboard abgeschaltet
        if (db.group(m.chat).off?.includes(registry.find(m.body.slice(p.length).trim().split(/\s+/)[0]).name)) return;   // .tog
    }
    const line = m.body.slice(p.length).trim(), name = line.split(/\s+/)[0], text = line.slice(name.length).trim();
    const command = registry.find(name);
    if (command.owner && !m.isOwner) return m.reply('👑 *Nur für den Owner!*');
    if (command.group && !m.isGroup) return m.reply('👥 *Nur in Gruppen!*');
    if (command.admin && !m.isOwner && !await m.isAdmin()) return m.reply('🛡️ *Nur für Admins!*');
    if (command.botAdmin && !await m.botAdmin()) return m.reply('🤖 *Ich muss dafür Admin sein!*');

    let shown = false, state = 'ok'; const t0 = Date.now(), where = m.isGroup ? cache.get(m.chat)?.meta.subject || names.get(m.chat) || 'Gruppe' : 'Privatchat';
    const slow = setTimeout(() => { shown = true; m.react('⏳').catch(() => {}); }, 1500);
    try {
        await command.handler(m, { conn, args: text ? text.split(/\s+/) : [], text, prefix: p, command });
        if (shown) m.react('✅').catch(() => {});
    } catch (e) {
        if (shown) m.react('❌').catch(() => {});
        state = e instanceof Say ? 'note' : 'error';
        if (e instanceof Say) return await m.reply(e.message);
        console.error(`[${p}${command.name}]`, e?.message || e);
        await m.reply('❌ *Fehler!* Versuch es später nochmal.').catch(() => {});
    } finally { clearTimeout(slow); stats.command(m, command.name, state, Date.now() - t0, where); }
}

/** Wartezeit pro Person. Wirft eine Meldung, wenn sie noch läuft; sonst wird sie neu gestartet. */
function cooldown(user, key, ms) {
    const rest = (user.cd[key] || 0) + ms - Date.now();
    if (rest > 0) throw new Say(`⏳ *Cooldown:* ${left(rest)}`);
    user.cd[key] = Date.now(); db.save();
}

function attach(conn) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const msg of messages) try { await onMessage(conn, msg); } catch (e) { console.error('Nachricht:', e?.message || e); }
    });
    conn.ev.on('group-participants.update', async u => {
        cache.delete(u.id);
        const people = (u.participants || []).map(p => norm(typeof p === 'string' ? p : p.id));
        for (const h of registry.hooks.group) try { await h(conn, { chat: u.id, action: u.action, people }); } catch (e) { console.error('Gruppe:', e.message); }
    });
    conn.ev.on('groups.update', l => { for (const g of l) cache.delete(g.id); });
}
module.exports = { names, flood, attach, onMessage, groupInfo, meIds, uidOf, prefix, isOwner, cooldown };
