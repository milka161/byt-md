'use strict';
// Turns a raw Baileys message into a handy object.
const { jidNormalizedUser, getContentType, downloadMediaMessage, normalizeMessageContent } = require('@whiskeysockets/baileys');
const norm = j => (j ? jidNormalizedUser(j) : '');

const textOf = c => {
    const n = c?.[getContentType(c || {})];
    return typeof n === 'string' ? n : n?.text || n?.caption || n?.selectedButtonId || n?.singleSelectReply?.selectedRowId || n?.selectedId || '';
};
const kindOf = type => (type ? type.replace(/Message$/, '') : '');       // image, video, audio, sticker, document …

function serialize(conn, msg) {
    const key = msg.key, chat = key.remoteJid, isGroup = String(chat).endsWith('@g.us'), fromMe = !!key.fromMe;
    const content = normalizeMessageContent(msg.message) || {};
    const type = getContentType(content), node = content[type], info = node?.contextInfo;
    const sender = fromMe ? norm(conn.user.id) : norm(isGroup ? key.participant : chat);
    const alt = fromMe ? norm(conn.user.lid) : norm(isGroup ? key.participantAlt : key.remoteJidAlt);
    const ids = [sender, alt].filter(Boolean);                            // the same person as a number and as a LID
    const dl = (k, message) => () => downloadMediaMessage({ key: k, message }, 'buffer', {}, { reuploadRequest: conn.updateMediaMessage, logger: require('pino')({ level: 'silent' }) });

    let quoted = null;
    if (info?.quotedMessage) {
        const qc = normalizeMessageContent(info.quotedMessage), qt = getContentType(qc), qs = norm(info.participant);
        const me = [norm(conn.user.id), norm(conn.user.lid)].includes(qs);
        const qk = { remoteJid: chat, fromMe: me, id: info.stanzaId, ...(isGroup ? { participant: info.participant } : {}) };
        quoted = { key: qk, kind: kindOf(qt), node: qc?.[qt], text: textOf(qc), sender: qs, fromMe: me, download: dl(qk, qc) };
    }
    const tap = require('./buttons').tapped(msg.message);                 // tapped button = typed command
    const m = {
        tap, raw: msg, key, chat, isGroup, fromMe, sender, ids, pushName: msg.pushName || 'you',
        uid: ids.find(j => j.endsWith('@lid')) || sender,                 // fixed key for scores
        kind: kindOf(type), node, body: tap || textOf(content), mentioned: (info?.mentionedJid || []).map(norm), quoted, download: dl(key, content),
        reply: (text, extra = {}) => conn.sendMessage(chat, { text: String(text), ...extra }, { quoted: msg }),
        send: (ct, opts = {}) => conn.sendMessage(chat, ct, { quoted: msg, ...opts }),
        react: emoji => conn.sendMessage(chat, { react: { text: emoji, key } }),
    };
    /** own or quoted media of one of the kinds, otherwise null */
    m.media = (...kinds) => (kinds.includes(m.kind) ? m : quoted && kinds.includes(quoted.kind) ? quoted : null);
    return m;
}
module.exports = { serialize, textOf, norm };
