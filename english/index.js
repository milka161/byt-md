'use strict';
// 乃YT 乃OT · start and connection
const fs = require('fs'), path = require('path');
const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = require('@whiskeysockets/baileys');
const C = require('./config'), registry = require('./lib/command'), db = require('./lib/db'), handler = require('./lib/handler');
const stats = require('./lib/stats'), dashboard = require('./lib/dashboard');
stats.captureConsole();

for (const f of fs.readdirSync(path.join(__dirname, 'plugins')).filter(x => x.endsWith('.js')).sort()) {
    try { require(path.join(__dirname, 'plugins', f)); } catch (e) { console.error(`❌ Plugin ${f}:`, e.message); }
}
console.log(`🔌 ${registry.commands.length} commands loaded`);

if (C.dashboard) dashboard.start(C.dashboard);

let retries = 0;
const again = why => {
    const wait = Math.min(60000, 2000 * 2 ** retries++);
    console.log(`🔄 ${why}, next try in ${wait / 1000}s`);
    setTimeout(() => start().catch(e => again(e.message)), wait);
};
async function start() {
    const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, 'auth'));
    const { version } = await fetchLatestBaileysVersion();
    const conn = makeWASocket({
        version, auth: state, logger: require('pino')({ level: 'silent' }),
        browser: [C.studio, 'Chrome', '120.0.0'], markOnlineOnConnect: false, syncFullHistory: false,
    });
    handler.attach(conn);
    dashboard.attach(conn);
    require('./lib/names').attach(conn);
    for (const c of registry.hooks.connect || []) c(conn);
    let asked = false;
    conn.ev.on('creds.update', saveCreds);
    conn.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
        if (qr && C.pairingNumber && !asked) {
            asked = true;
            try { console.log('🔑 Pairing code:', await conn.requestPairingCode(String(C.pairingNumber).replace(/\D/g, ''))); } catch (e) { console.log('Pairing:', e.message); }
        } else if (qr && !C.pairingNumber) require('qrcode-terminal').generate(qr, { small: true });
        if (connection === 'open') { retries = 0; console.log(`✅ ${C.name} is online`); }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            if (code === DisconnectReason.loggedOut) return console.log('🚪 Logged out. Rename the "auth" folder, start again and scan the QR code.');
            if (code === DisconnectReason.connectionReplaced) retries = 5;
            again(`Connection lost (${code ?? '?'})`);
        }
    });
}
// Aborted uploads and downloads must not stop the bot
process.on('unhandledRejection', e => console.error('⚠️', e?.message || e));
process.on('uncaughtException', e => {
    if (/^(ECONN|ETIMEDOUT|EPIPE|ENOTFOUND|EAI_AGAIN|ENOENT|UND_ERR)/.test(String(e?.code))) return console.error('⚠️', e.message);
    console.error(e); process.exit(1);
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => { db.flush(); process.exit(0); });
start().catch(e => again(e.message));
