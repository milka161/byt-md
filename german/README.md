# byt-md, deutsche Version

Der komplette Bot auf Deutsch: Menü, Antworten, Bildkarten, Quizfragen und Dashboard. Die englische Version liegt in [../english](../english).

<p align="center"><img src="../assets/whatsapp.png" width="100%" alt="Screenshots aus WhatsApp: Menü mit Buttons, Kategorien, Quiz, Wetter und Bitcoin-Kurs"></p>

<p align="center"><img src="../assets/cards-de.png" width="90%" alt="Beispielkarten: Rangliste, Tic-Tac-Toe, Vier gewinnt, Profil und Ship"></p>

<p align="center"><img src="../assets/dashboard.png" width="90%" alt="Dashboard im Browser: Befehle pro Tag, beliebteste Befehle und Live-Log"></p>

## Bevor du startest

- Der Bot verbindet sich über [Baileys](https://github.com/WhiskeySockets/Baileys). Das ist keine offizielle WhatsApp-Schnittstelle, WhatsApp kann Nummern dafür sperren. Nimm eine Nummer, auf die du verzichten kannst.
- Der Ordner `auth` ist der Schlüssel zu deinem WhatsApp-Konto. Nie weitergeben oder hochladen.
- Lass auf einer Nummer immer nur eine Version laufen, sonst antworten beide.

## Installieren

Du brauchst [Node.js](https://nodejs.org) ab 20.9 und für die Downloads [yt-dlp](https://github.com/yt-dlp/yt-dlp) im PATH.

```
git clone https://github.com/milka161/byt-md.git
cd byt-md/german
npm install
```

1. Trag in `config.js` bei `owners` deine Nummer ein, mit Ländervorwahl und ohne Plus. In Gruppen schickt WhatsApp oft nur eine interne Kennung (LID), trag die auch ein.
2. Starte den Bot mit `start.bat` (Windows) oder `./start.sh` (Linux, macOS). Beide starten ihn nach `.restart` wieder.
3. Scanne den QR-Code in WhatsApp unter Verknüpfte Geräte. Für einen Pairing-Code setzt du `pairingNumber` in `config.js`.
4. Schick `.menu`.

## Gut zu wissen

- `.menu all` zeigt alle Befehle, `.menu <befehl>` erklärt einen.
- `.btntest` zeigt, welche Buttons eure Handys anzeigen, `.buttons off` stellt auf Zahlen um.
- `.songquiz` geht mit Künstler oder Genre, zum Beispiel `.songquiz eminem` oder `.songquiz 90er`.
- Eigene Quizfragen kommen in `daten/quiz.txt`, eine pro Zeile.
- Das Dashboard läuft auf http://localhost:3737, nur auf demselben PC.
- Eigene Stadtfotos für `.weather` kommen in `staedte`.
- Schalter wie `.antilink`, `.antidelete` und `.welcome` sind aus, bis ein Admin sie einschaltet.
- `.ai` braucht ein laufendes [Ollama](https://ollama.com). `.imagine` geht ohne Key, aber langsam. Mit einem Token in `BOT_POLLINATIONS_TOKEN` geht es schneller.

## Deine Daten

Alles bleibt im Ordner des Bots: `auth` (Login), `data.json` (Einstellungen, Coins, Statistik), `names.json` (WhatsApp-Namen), `cache`, `banner` und `tmp`. Nichts davon landet bei git. Befehle, die suchen, laden, übersetzen oder malen, schicken deine Eingabe an den jeweiligen Dienst.

## Eigener Befehl

Leg eine Datei in `plugins` an:

```js
const { command } = require('../lib/command');

command({ name: 'hallo', alias: ['hi'], usage: '<name>', desc: 'Sagt Hallo', category: 'Fun' },
    (m, { text }) => m.reply(`Hallo ${text || m.pushName}`));
```

Nach `.restart` steht er im Menü.

## Tests

`npm test` prüft den Bot mit einer nachgebauten Verbindung. An WhatsApp geht dabei nichts.
