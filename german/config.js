'use strict';
// ╭──────────────────────────────────────────╮
//    ⚙️  Einstellungen – hier alles anpassen
// ╰──────────────────────────────────────────╯
module.exports = {
    name: '乃YT 乃OT',          // Bot-Name (Menü, Branding)
    studio: 'BYT Studios',

    prefix: '.',                // Befehls-Zeichen, z. B. .menu
    // 👑 Owner: darf alle Owner-Befehle. Nummer(n) ohne + und ohne @... – deine eigene Nummer:
    owners: [],                 // z. B. ['491700000000', '123456789012345'] = Nummer + LID (Gruppen melden oft nur die LID)

    selfReply: true,            // auf Befehle von DEINER eigenen Nummer reagieren (der Bot läuft ja auf deiner Nummer)
    mode: 'public',             // public = alle dürfen Befehle nutzen, private = nur du (umschalten: .mode)
    dashboard: 3737,            // Web-Dashboard auf http://localhost:3737 (nur auf diesem PC), 0 = aus
    pairingNumber: '',          // optional: Nummer für Pairing-Code statt QR, z. B. '491700000000'
};
