// Verschlüsselt Schriftly (index.html, app.js, fonts.json) mit einem Zugangscode.
// Aufruf:  node werkzeug/verschluesseln.mjs <Ordner mit den unverschlüsselten Dateien> "<Code>"
// Ergebnis: schriftly.enc im Hauptordner des Repositorys. Die Sperrseite (index.html) entschlüsselt sie im Browser.
// Aufbau der Datei: 16 Byte Salz | 12 Byte IV | AES-GCM-Geheimtext (Schlüssel: PBKDF2-SHA256, 250 000 Runden).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const [src, code] = process.argv.slice(2);
if (!src || !code) { console.error('Aufruf: node werkzeug/verschluesseln.mjs <Ordner> "<Code>"'); process.exit(1); }
const norm = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
let html = readFileSync(join(src, 'index.html'), 'utf8');
let app = readFileSync(join(src, 'app.js'), 'utf8');
const fonts = readFileSync(join(src, 'fonts.json'), 'utf8');
// Platzhalter, die die Sperrseite nach dem Entschlüsseln durch Adressen im Speicher ersetzt
const appTag = /<script src="app\.js\?v=[^"]*"><\/script>/;
if (!appTag.test(html)) throw new Error('<script src="app.js?v=…"> nicht in index.html gefunden');
html = html.replace(appTag, '<script src="__APP_URL__"></script>');
const fontsRef = /fetch\('fonts\.json(\?v=[^']*)?'\)/;
if (!fontsRef.test(app)) throw new Error("fetch('fonts.json…') nicht in app.js gefunden");
app = app.replace(fontsRef, "fetch('__FONTS_URL__')");
const plain = new TextEncoder().encode(JSON.stringify({ html, app, fonts }));
const { subtle } = globalThis.crypto;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const out = new Uint8Array(28 + ct.length);
out.set(salt, 0); out.set(iv, 16); out.set(ct, 28);
const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'schriftly.enc');
writeFileSync(dest, out);
console.log('geschrieben:', dest, out.length, 'Byte');
