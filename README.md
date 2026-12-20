# Schriftly

Getippten Text in Handschrift umwandeln – als radierbare GoodNotes-Datei, als PDF für Notes Plus, Notability & Co. oder als PNG. Läuft komplett im Browser, nichts wird hochgeladen.

## Quellen und Lizenzen

- Handschriften: UJIpenchars2 (F. Prat, M. Castro, D. Llorens, A. Marzal, J. Vilar), CC BY 4.0, doi:10.24432/C5FG8S – aufbereitet von Schriftbot (MIT, github.com/AdaAtakul/Schriftbot)
- EMS Felix (Sheldon B. Michaels, SIL Open Font License) und Hershey Script aus dem Paket hersheytext (MIT)
- GoodNotes-Format und Papiermaße nach Schriftbot (MIT) und goodnotes-codec (MIT)

## Zugangssperre

Die Seite ist zurzeit mit einem Zugangscode gesperrt. `index.html` ist nur die Sperrseite („Bald verfügbar“); die eigentliche Seite (index.html, app.js, fonts.json) liegt verschlüsselt in `schriftly.enc` (AES-GCM, Schlüssel per PBKDF2 aus dem Code) und wird erst im Browser mit dem richtigen Code entschlüsselt. Groß-/Kleinschreibung und doppelte Leerzeichen im Code spielen keine Rolle.

Neue Version verschlüsseln: `node werkzeug/verschluesseln.mjs <Ordner mit index.html, app.js, fonts.json> "<Code>"`
