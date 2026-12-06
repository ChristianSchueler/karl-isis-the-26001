# Karl-Isis the 26001 - AI powered cocktail bot
Source code for Cocktail Robot for Roboexotica 2023, 2024, 2026 see  [christianschueler.at/technologie/karl-isis-der-250100-ki-cocktail-bot/](https://christianschueler.at/technologie/karl-isis-der-250100-ki-cocktail-bot/)

(c) 2023-2026 Christian Schüler, [christianschueler.at](http://christianschueler.at/)

Using TypeScript, Electron, Socket.IO, onoff and of course AI models via OpenRouter API.

This is the main repo of the Karl-Isis the 26001 cocktail mixing robot. Based on Karl-Isis the 25001.

### Prerequisites

#### Dependencies Windows

*   [Node.js & NPM](https://www.npmjs.com/package/download)

#### Dependencies Ubuntu Linux

* https://nodejs.org/en/download -> Linux
* ```sudo apt install build-essential curl -y```

### Installing

Instructions for first build the server, then electron-rebuild and then the UI.

```
git clone git@github.com:ChristianSchueler/karl-isis-the-26001.git
npm install
npm run build
./node_modules/.bin/electron-rebuild
cd ui
npm install
npm run build
```
Please see below for config.

You might use npm run watch.

### Building on Raspberry Pi / Windows

There is IngredientPump.ts and CocktailButtons.ts having import from either Gpio mock class or onoff. Uncomment onoff on Rasperry Pi. Uncomment Gpio.ts on Windows.

TODO:
```
npm install-scripts approve epoll 
npm run electron-rebuild
```

### Running on NodeJS instead of Electron

Might need a

```
npm rebuild
```

### Starting

```
npm run start
```

To start the web server. Browse to http://localhost:5000 to show the UI

Or use
```
npm run startui
```

to fire of Electron as web broswer and all is done. You might want to disable the screensaver / screen blank: https://forums.raspberrypi.com/viewtopic.php?t=219854

### Configuration

Secrets go into `.env`, everything else into `config.json`.

Create a copy of the .env.TEMPLATE file, name it .env and fill in. The app does not start without `.env`.

```
# OpenRouter API key goes here, get it from https://openrouter.ai/settings/keys
OPENROUTER_API_KEY="INSERT KEY HERE"
```

`config.json` holds all other settings, e.g. debug, fullscreen, devtools, timings and the AI models selectable in the UI
(key, display name, OpenRouter model id, logo and description).

### Troubleshooting

I found that on Raspberry Pi and using our home internet provied, OpenAI API throws ConnectionErrors. It's working using the 
Windows Dev machine, however. Changing the used internet connection on Raspi worked. 

```
sudo nano /etc/wpa_supplicant/wpa_supplicant.conf
sudo wpa_cli -i wlan0 reconfigure
hostname -I
iwconfig wlan0
ifconfig
```
