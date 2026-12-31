'use strict';
// ╭──────────────────────────────────────────╮
//    ⚙️  Settings, change everything here
// ╰──────────────────────────────────────────╯
module.exports = {
    name: '乃YT 乃OT',          // bot name (menu, branding)
    studio: 'BYT Studios',

    prefix: '.',                // command character, for example .menu
    // 👑 Owner: may use all owner commands. Number(s) without + and without @..., your own number:
    owners: [],                 // for example ['491700000000', '123456789012345'] = number + LID (groups often only send the LID)

    selfReply: true,            // react to commands from YOUR own number (the bot runs on your number)
    mode: 'public',             // public = everyone may use commands, private = only you (switch: .mode)
    dashboard: 3737,            // web dashboard on http://localhost:3737 (only on this PC), 0 = off
    pairingNumber: '',          // optional: number for a pairing code instead of a QR code, for example '491700000000'
};
