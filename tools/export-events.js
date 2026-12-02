// node tools/export-events.js fight/index.html fight/events.json  -> sound-event list (real time) from a page exposing window.EVENTS
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(process.argv[2]));
  const ev = await p.evaluate(() => window.EVENTS); fs.writeFileSync(process.argv[3], JSON.stringify(ev.sort((a, c) => a.t - c.t), null, 1)); console.log(ev.length, 'events'); await b.close(); })();
