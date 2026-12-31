<h1 align="center">byt-md</h1>

<p align="center">
  <img src="https://img.shields.io/badge/WhatsApp-multi--device-25D366?style=for-the-badge">
  <img src="https://img.shields.io/badge/Node.js-20.9%2B-5FA04E?style=for-the-badge">
  <img src="https://img.shields.io/badge/commands-364-c98a3c?style=for-the-badge">
  <img src="https://img.shields.io/github/license/milka161/byt-md?style=for-the-badge&color=blue">
</p>

A WhatsApp bot with 364 commands: downloads, stickers, games with buttons, an RPG with coins and levels, group moderation, picture cards and a dashboard in your browser.

The bot comes in two languages. Both folders are complete, take the one you want:

| Folder | Language | Guide |
| --- | --- | --- |
| [`english`](english) | menu, answers, cards and quiz in English | [english/README.md](english/README.md) |
| [`german`](german) | Menü, Antworten, Karten und Quiz auf Deutsch | [german/README.md](german/README.md) |

The style follows the well-known MD bots (Levanter, GataBot-MD, TheMystic-Bot-MD). The code is its own, nothing was copied from them.

<p align="center"><img src="assets/whatsapp.png" width="100%" alt="Screenshots from WhatsApp: menu with buttons, category list, quiz, weather and Bitcoin price"></p>
<p align="center"><sub>The German version in WhatsApp on Android</sub></p>

<p align="center"><img src="assets/cards.png" width="90%" alt="Sample cards: leaderboard, tic-tac-toe, connect four, profile and ship"></p>

<p align="center"><img src="assets/dashboard.png" width="90%" alt="Dashboard in the browser: commands per day, most popular commands and a live log"></p>
<p align="center"><sub>The dashboard in your browser</sub></p>

## Before you start

- It connects through [Baileys](https://github.com/WhiskeySockets/Baileys), which is not an official WhatsApp API. WhatsApp can block numbers that use it. Take a number you can live without.
- The `auth` folder is the key to your WhatsApp account. Never share or upload it.
- Run only one version at a time on the same number, otherwise both answer.

## Install

You need [Node.js](https://nodejs.org) 20.9 or newer. For the downloads you also need [yt-dlp](https://github.com/yt-dlp/yt-dlp) in your PATH.

```
git clone https://github.com/milka161/byt-md.git
cd byt-md/english     # or byt-md/german
npm install
```

1. Put your number into `owners` in `config.js`, with country code and without the plus. In groups WhatsApp often only sends an internal id (LID), so add that one as well.
2. Start the bot with `start.bat` on Windows or `./start.sh` on Linux and macOS. Both start it again after `.restart`.
3. Scan the QR code in WhatsApp under Linked devices. If you prefer a pairing code, set `pairingNumber` in `config.js`.
4. Send `.menu`.

The guide in each folder explains the commands, the dashboard and how to add your own command.

## Credits

[Baileys](https://github.com/WhiskeySockets/Baileys), [sharp](https://sharp.pixelplumbing.com), FFmpeg and yt-dlp. City photos come from Wikidata and Wikimedia Commons with the photographer named on the card, song previews from Deezer, Pokémon data from [PokeAPI](https://pokeapi.co).

This project has nothing to do with WhatsApp or Meta. Only download what you are allowed to. License: [MIT](LICENSE).
