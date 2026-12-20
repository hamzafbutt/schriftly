// Holt die unverschlüsselten Dateien (index.html, app.js, fonts.json) aus schriftly.enc zurück, z. B. zum Weiterarbeiten.
// Aufruf:  node werkzeug/entschluesseln.mjs <Zielordner> "<Code>"
// Die Platzhalter __APP_URL__ / __FONTS_URL__ werden wieder zu app.js / fonts.json. Den Zielordner NICHT ins Repository legen.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const [dest, code] = process.argv.slice(2);
if (!dest || !code) { console.error('Aufruf: node werkzeug/entschluesseln.mjs <Zielordner> "<Code>"'); process.exit(1); }
const norm = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
const buf = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'schriftly.enc'));
const { subtle } = globalThis.crypto;
const base = await subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey({ name: 'PBKDF2', salt: buf.subarray(0, 16), iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
const { html, app, fonts } = JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(16, 28) }, key, buf.subarray(28))));
mkdirSync(dest, { recursive: true });
writeFileSync(join(dest, 'index.html'), html.replace('<script src="__APP_URL__"></script>', `<script src="app.js?v=${Date.now() % 1000}"></script>`));
writeFileSync(join(dest, 'app.js'), app.replace("fetch('__FONTS_URL__')", "fetch('fonts.json?v=2')"));
writeFileSync(join(dest, 'fonts.json'), fonts);
console.log('entschlüsselt nach', dest);
