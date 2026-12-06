# (c) 2023-2026 Christian Schüler, [christianschueler.at](http://christianschueler.at/)

Using esbuild, TypeScript, gsap and Socket.IO.

This is the user interface of the Karl-Isis the 26001 cocktail mixing robot.

It connects to the server via socket.io: the server tells the UI which screen to show, the UI reports user input (e.g. selected AI model) back to the server.

### Prerequisites

#### Dependencies

*   [Node.js & NPM](https://www.npmjs.com/package/download)

### Installing

```
git clone git@github.com:ChristianSchueler/karl-isis-the-26001.git
cd karl-isis-the-26001/ui
npm install
npm run build
```
You might use npm run watch.
