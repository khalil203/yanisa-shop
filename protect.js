/* Build step: turns the readable source into the protected files the site serves.
   node protect.js   (needs: npm i  — devDependencies in package.json)
   Readable source: pos/source/app.js, pos/source/style.css, pos/src/*.js (→ pos/modules.js), site/index.html
   Served (generated, do not edit): pos/app.js, pos/modules.js, pos/style.css, index.html */
const fs = require('fs'), path = require('path');
const Obf = require('javascript-obfuscator'), csso = require('csso'), { minify } = require('html-minifier-terser');
const R = p => path.join(__dirname, p);
const YEAR = new Date().getFullYear();
const BANNER = `/*! © ${YEAR} Yanisa Shop · ญาณิศา ฟู้ดแอนด์ฟรุต (YANISA FOOD & FRUIT). All rights reserved.
 * Proprietary software. Copying, modifying, redistributing or reusing this code, in whole or in part, is prohibited without written permission. */\n`;
const DOMAINS = ['yanisashop.dpdns.org', '.yanisashop.dpdns.org', 'khalil203.github.io', 'localhost', '127.0.0.1'];
const obf = (code, prefix) => Obf.obfuscate(code, {
  compact: true, target: 'browser', identifiersPrefix: prefix, identifierNamesGenerator: 'hexadecimal', renameGlobals: false,
  stringArray: true, stringArrayEncoding: ['base64'], stringArrayThreshold: 0.8, stringArrayRotate: true, stringArrayShuffle: true,
  stringArrayWrappersCount: 1, stringArrayCallsTransform: false, splitStrings: false, unicodeEscapeSequence: false,
  selfDefending: true, debugProtection: false, disableConsoleOutput: false, controlFlowFlattening: false, deadCodeInjection: false,
  transformObjectKeys: false, numbersToExpressions: false, simplify: true,
  domainLock: DOMAINS, domainLockRedirectUrl: 'about:blank'
}).getObfuscatedCode();
const t0 = Date.now();
fs.writeFileSync(R('pos/app.js'), BANNER + obf(fs.readFileSync(R('pos/source/app.js'), 'utf8'), 'ya'));
fs.writeFileSync(R('pos/modules.js'), BANNER + obf(fs.readFileSync(R('pos/modules.js'), 'utf8'), 'ym'));
fs.writeFileSync(R('pos/style.css'), BANNER + csso.minify(fs.readFileSync(R('pos/source/style.css'), 'utf8')).css);
(async () => {
  let html = fs.readFileSync(R('site/index.html'), 'utf8');
  html = html.replace(/<script>([\s\S]*?)<\/script>\s*<\/body>/, (m, js) => `<script>${obf(js, 'ys')}</script>\n</body>`);
  html = await minify(html, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true, minifyCSS: true, minifyJS: false, keepClosingSlash: false });
  fs.writeFileSync(R('index.html'), `<!-- © ${YEAR} Yanisa Shop · ญาณิศา ฟู้ดแอนด์ฟรุต. All rights reserved. Unauthorized copying prohibited. -->\n` + html);
  console.log('protected in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
})();
