# Live leaderboard

Download [leaderboard.html](leaderboard.html) and open the file in a browser. It contains the library and demo; no server or network connection is required.

To regenerate the page after a core change:

```sh
npm ci && npm run build
node demo/build.mjs
node demo/test.mjs
```
