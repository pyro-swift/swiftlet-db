# Running the in-memory core outside a page

Both [examples](../examples/workers) use the packaged core. From the repository root:

```sh
npm ci && npm run build
node examples/workers/build.mjs
# Optional: test both recipes using the installed Playwright Chromium
node examples/workers/test.mjs
```

## Chrome extension (Manifest V3)

Load `examples/workers/out/mv3` as an unpacked extension. Open its popup and add a score. Stop the service worker from Chrome's extension tools, then reopen the popup. The scores remain.

Chrome [stops idle service workers](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle). The example owns a small collection in one worker. It restores plain rows from [extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage) before the first read and serializes writes. A successful reply means the save finished. Failed saves discard the in-memory copy. This copies the whole collection and is subject to the extension storage quota. It is not the offline database format.

## Dedicated Web Worker

Serve `examples/workers/out` over HTTP and run this in a page on the same origin:

```js
const worker = new Worker("./query-worker.js", { type: "module" });
worker.onmessage = ({ data }) => console.log(data); // { rows } or { error }
worker.postMessage([{ id: "ada", score: 12 }, { id: "grace", score: 15 }]);
```

The worker sends an initial empty result, then the top five whenever they change. The page receives copies. Terminating the worker drops its database.

## Office task pane

Use the core as a task-pane cache. Read from the host on startup and explicitly save through the host API when the workbook or document needs the data. A page reload drops the cache. Office on Mac uses [WKWebView](https://learn.microsoft.com/en-us/office/dev/add-ins/concepts/browsers-used-by-office-web-add-ins); it is outside the offline support matrix. The Windows WebView2 host is not separately qualified for offline use either.
