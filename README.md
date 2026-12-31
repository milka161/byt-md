<h1 align="center">byt-md</h1>

<p align="center">
  <img src="https://img.shields.io/badge/WhatsApp-multi--device-25D366?style=for-the-badge">
  <img src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?style=for-the-badge">
  <img src="https://img.shields.io/badge/commands-364-c98a3c?style=for-the-badge">
  <img src="https://img.shields.io/github/license/milka161/byt-md?style=for-the-badge&color=blue">
</p>

A WhatsApp bot with 364 commands: downloads, stickers, games with buttons, an RPG with coins and levels, group moderation, picture cards and a dashboard in your browser. The bot itself speaks German.

The style follows the well-known MD bots (Levanter, GataBot-MD, TheMystic-Bot-MD). The code is its own, nothing was copied from them.

<p align="center"><img src="assets/cards.png" width="90%" alt="Sample cards: leaderboard, tic-tac-toe, connect four, profile and ship"></p>

## Before you start

- It connects through [Baileys](https://github.com/WhiskeySockets/Baileys), which is not an official WhatsApp API. WhatsApp can block numbers that use it. Take a number you can live without.
- The pinned versions of Baileys (7.0.0-rc.9) and sharp have known security advisories, `npm audit` lists them. The bot is tested with exactly these versions.
- The `auth` folder is the key to your WhatsApp account. Never share or upload it.

## Install

You need [Node.js](https://nodejs.org) 20 or newer. For the downloads you also need [yt-dlp](https://github.com/yt-dlp/yt-dlp) in your PATH.

```
git clone https://github.com/milka161/byt-md.git
cd byt-md
npm install
```

1. Put your number into `owners` in `config.js`, with country code and without the plus. In groups WhatsApp often only sends an internal id (LID), so add that one as well.
2. Start the bot with `start.bat` on Windows or `./start.sh` on Linux and macOS. Both start it again after `.restart`.
3. Scan the QR code in WhatsApp under Linked devices. If you prefer a pairing code, set `pairingNumber` in `config.js`.
4. Send `.menu`.

## What it can do

| Category | Commands | Examples |
| --- | --- | --- |
| Download | 13 | `.play`, `.video`, `.tiktok`, `.instagram` |
| Search | 29 | `.weather`, `.wiki`, `.crypto`, `.anime` |
| Stickers and pictures | 53 | `.sticker`, `.qc`, `.ascii`, `.wanted` |
| Audio and video | 45 | `.nightcore`, `.8d`, `.tomp3`, `.compress` |
| Games and fun | 67 | `.songquiz`, `.quiz`, `.guesspokemon`, `.ttt` |
| RPG | 34 | `.work`, `.fight`, `.shop`, `.leaderboard` |
| Groups and protection | 49 | `.antilink`, `.antidelete`, `.welcome`, `.warn` |
| Tools, AI and the rest | 74 | `.translate`, `.reminder`, `.imagine`, `.ai` |

`.menu all` lists every command, `.menu <command>` explains one.

- **Buttons:** menu and quizzes use WhatsApp buttons. `.btntest` shows which kinds your phones display, `.buttons off` switches to numbers.
- **Song quiz:** eight seconds of music and four answers, by artist or genre, for example `.songquiz eminem` or `.songquiz 90er`.
- **Quiz:** the questions are in `daten/quiz.txt`, one per line. Add your own.
- **Dashboard:** open http://localhost:3737 while the bot runs. Switches, statistics and logs, only reachable from the same computer.
- **City photos:** put your own picture into `staedte` to use it for `.weather`.
- **Group switches** like `.antilink`, `.antidelete` and `.welcome` are off until an admin turns them on.

`.ai` needs a running [Ollama](https://ollama.com). `.imagine` and `.aisticker` work without a key, but slowly. A token in the environment variable `BOT_POLLINATIONS_TOKEN` helps.

## Your data

Everything stays in the folder of the bot: `auth` (login), `data.json` (settings, coins, statistics), `names.json` (WhatsApp names), `cache`, `banner` and `tmp`. All of them are in `.gitignore`. Commands that search, download, translate or draw send your input to the service behind them.

## Your own command

Create a file in `plugins`:

```js
const { command } = require('../lib/command');

command({ name: 'hallo', alias: ['hi'], usage: '<name>', desc: 'Sagt Hallo', category: 'Fun' },
    (m, { text }) => m.reply(`Hallo ${text || m.pushName}`));
```

After `.restart` it is in the menu.

## Tests

`npm test` runs the bot against a simulated connection. Nothing is sent to WhatsApp.

## Credits

[Baileys](https://github.com/WhiskeySockets/Baileys), [sharp](https://sharp.pixelplumbing.com), FFmpeg and yt-dlp. City photos come from Wikidata and Wikimedia Commons with the photographer named on the card, song previews from Deezer, Pokémon data from [PokeAPI](https://pokeapi.co).

This project has nothing to do with WhatsApp or Meta. Only download what you are allowed to. License: [MIT](LICENSE).
