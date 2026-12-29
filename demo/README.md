# Live leaderboard

Download [leaderboard.html](leaderboard.html) and open the file in a browser. It contains the library and demo; no server or network connection is required.

The bundled core is the [v1.2.1 release](https://github.com/pyro-swift/swiftlet-db/commit/8d4ac04858a3129908dcd7955f2c2e03b1cb07ea). To regenerate the same release demo, use a Git checkout containing that revision. Changing the pin requires a new release.

```sh
npm ci
node demo/build.mjs
node demo/test.mjs
```
