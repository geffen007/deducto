const fs = require('node:fs');
const path = require('node:path');
const read = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
// Function replacements: a replacement *string* would interpret "$'" and "$&" found in the sources.
const html = read('ui.html')
  .replace('<script>/*ENGINE*/</script>', () => '<script id="engine-code">' + read('engine.js') + '</script>')
  .replace('/*DEMO*/', () => read('demo.js'))
  .replace('/*APP*/', () => read('app.js'))
  .replace('<meta name="theme-color"', () => '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color"');
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
