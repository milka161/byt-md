'use strict';
// Nachgebaute WhatsApp-Verbindung: es wird nichts verschickt, data.json bleibt unberührt.
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
process.env.BYT_DATA_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'byt-')), 'data.json');
const files = {}, load = Module._load;
Module._load = function (id, ...r) { const x = load.call(this, id, ...r); return id !== '@whiskeysockets/baileys' ? x : new Proxy(x, { get: (t, k) => (k === 'downloadMediaMessage' ? async ({ message }) => files[Object.keys(message)[0]] : t[k]) }); };
process.env.BYT_CACHE_DIR = path.join(path.dirname(process.env.BYT_DATA_FILE), 'cache');
process.env.BYT_BANNER_DIR = path.join(path.dirname(process.env.BYT_DATA_FILE), 'banner');
const dir = path.join(__dirname, '..', 'plugins');
for (const f of fs.readdirSync(dir).sort()) require(path.join(dir, f));
require('../config').owners = ['98'];
const H = require('../lib/handler'), M = require('../lib/media');

const G = '1@g.us', ME = '4900@s.whatsapp.net', ANNA = '11@lid', BEN = '12@lid', ADM = '13@lid', OWNER = '98@lid';
const sent = [], calls = [], state = { botAdmin: true }; let n = 0;
const rec = name => async (...a) => { calls.push([name, ...a]); return {}; };
const conn = {
    user: { id: '4900:1@s.whatsapp.net', lid: '99:1@lid' }, ev: { on() {} },
    sendMessage: async (jid, c) => { sent.push({ jid, ...c }); return { key: { id: `OUT${++n}`, remoteJid: jid, fromMe: true } }; },
    relayMessage: async (jid, message, o) => { sent.push({ jid, relay: message, nodes: o.additionalNodes }); return o.messageId; }, waUploadToServer: async () => ({ mediaUrl: 'https://mmg.whatsapp.net/x', directPath: '/x' }),
    groupMetadata: async id => ({ id, subject: 'Test', creation: 1.7e9, desc: 'd', participants: [{ id: ANNA, phoneNumber: '4911@s.whatsapp.net' }, { id: BEN }, { id: ADM, admin: 'admin' }, { id: OWNER }, { id: '99@lid', admin: state.botAdmin ? 'admin' : null }] }),
    groupRequestParticipantsList: async () => [], groupGetInviteInfo: async () => ({ subject: 'X', size: 3 }), fetchStatus: async () => [], fetchBlocklist: async () => [],
    groupInviteCode: async () => 'CODE', groupFetchAllParticipating: async () => ({ a: { subject: 'Test', participants: [1] } }), profilePictureUrl: async () => { throw new Error('privat'); },
    ...Object.fromEntries(['groupParticipantsUpdate', 'groupSettingUpdate', 'groupRevokeInvite', 'groupUpdateSubject', 'groupUpdateDescription', 'updateProfilePicture', 'updateBlockStatus', 'groupAcceptInvite', 'groupLeave', 'updateProfileStatus', 'groupRequestParticipantsUpdate', 'groupToggleEphemeral', 'rejectCall'].map(k => [k, rec(k)])),
};
/** eine Nachricht an den Bot; → { out: gesendete Inhalte ohne Reaktionen, text } */
async function say(text, { tap, from = ANNA, chat = G, quote, mention, fromMe = false, age = 0, type = 'text', id } = {}) {
    H.flood.clear();                                                      // die Befehls-Bremse hat einen eigenen Test
    const a = sent.length, info = { ...(quote ? { quotedMessage: quote.message, participant: quote.from || BEN, stanzaId: 'Q1' } : {}), mentionedJid: mention };
    const message = tap ? { listResponseMessage: { singleSelectReply: { selectedRowId: text } } } : type === 'text' ? { extendedTextMessage: { text, contextInfo: info } } : { [`${type}Message`]: { caption: text, seconds: 2, contextInfo: info } };
    const key = { id: id || `IN${++n}`, remoteJid: chat, fromMe, ...(chat.endsWith('@g.us') ? { participant: from } : {}) };
    await H.onMessage(conn, { key, pushName: from === BEN ? 'Ben' : 'Anna', messageTimestamp: Math.floor(Date.now() / 1000) - age, message });
    const out = sent.slice(a).filter(x => !x.react);
    return { out, key, text: out.map(x => x.text || x.caption || '').join('\n') };
}
/** Beispieldateien zum Bearbeiten */
async function fixtures() {
    files.imageMessage = await M.sharp({ create: { width: 320, height: 200, channels: 3, background: '#38f' } }).jpeg().toBuffer();
    files.stickerMessage = await M.sticker(files.imageMessage);
    const gen = (args, ext) => new Promise((res, rej) => { const f = M.tmp(ext); require('child_process').execFile(M.ffmpegPath(), ['-y', ...args, f], e => { if (e) return rej(e); const b = fs.readFileSync(f); M.drop(f); res(b); }); });
    files.audioMessage = await gen(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2'], 'mp3');
    files.videoMessage = await gen(['-f', 'lavfi', '-i', 'testsrc=duration=2:size=320x240:rate=10', '-f', 'lavfi', '-i', 'sine=duration=2', '-pix_fmt', 'yuv420p', '-shortest'], 'mp4');
    return files;
}
const media = k => ({ message: { [`${k}Message`]: { seconds: 2 } } });
module.exports = { say, sent, calls, conn, state, fixtures, media, files, H, M, G, ME, ANNA, BEN, ADM, OWNER };
