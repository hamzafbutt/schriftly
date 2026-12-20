# Schriftly

Getippten Text in Handschrift umwandeln – als radierbare GoodNotes-Datei, als PDF für Notes Plus, Notability & Co. oder als PNG. Läuft komplett im Browser, nichts wird hochgeladen.

## Quellen und Lizenzen

- Handschriften: UJIpenchars2 (F. Prat, M. Castro, D. Llorens, A. Marzal, J. Vilar), CC BY 4.0, doi:10.24432/C5FG8S – aufbereitet von Schriftbot (MIT, github.com/AdaAtakul/Schriftbot)
- EMS Felix (Sheldon B. Michaels, SIL Open Font License) und Hershey Script aus dem Paket hersheytext (MIT)
- GoodNotes-Format und Papiermaße nach Schriftbot (MIT) und goodnotes-codec (MIT)

## Zugangssperre

Die Seite ist zurzeit mit einem Zugangscode gesperrt. `index.html` ist nur die Sperrseite („Bald verfügbar“); die eigentliche Seite (index.html, app.js, fonts.json) liegt verschlüsselt in `schriftly.enc` (AES-GCM, Schlüssel per PBKDF2 aus dem Code) und wird erst im Browser mit dem richtigen Code entschlüsselt. Groß-/Kleinschreibung und doppelte Leerzeichen im Code spielen keine Rolle.

Neue Version verschlüsseln: `node werkzeug/verschluesseln.mjs <Ordner mit index.html, app.js, fonts.json> "<Code>"`

## Konto (Anmeldung)

Auf der Seite kann man sich ein Konto anlegen (Benutzername + Passwort, keine E-Mail), damit die eigene Handschrift auf allen Geräten verfügbar ist.

- Dienst: Cloudflare Worker `schriftly-konto` → https://schriftly-konto.schriftly.workers.dev, Quelltext in `konto/worker.js`, Einstellungen in `konto/wrangler.toml`. Daten im KV-Speicher (Passwort und Notfall-Code nur als PBKDF2-Hash).
- Hochladen nach Änderungen: im Ordner `konto` `npx wrangler deploy` (braucht einen Cloudflare-API-Token).
- Die Seite selbst spricht den Dienst in `app.js` an (Abschnitt „Konto“). Erlaubte Herkunft (CORS): `https://hamzafbutt.github.io`.
- Weiterarbeiten an der Seite: `node werkzeug/entschluesseln.mjs <Ordner außerhalb des Repositorys> "<Code>"`, ändern, dann mit `werkzeug/verschluesseln.mjs` wieder verschlüsseln.

