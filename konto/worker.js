// Schriftly-Konto: Anmeldung und Speichern der eigenen Handschrift.
// Läuft als Cloudflare Worker, Daten im KV-Speicher „KONTO“:
//   u:<name>   → { salt, hash, rsalt, rhash, created }   (Passwort und Notfall-Code nur als PBKDF2-Hash)
//   s:<sha256> → <name>                                   (Sitzung, 90 Tage)
//   h:<name>   → eigene Handschrift (JSON)
//   f:<name>   → Fehlversuche (15 Minuten)
const ORIGINS = ['https://hamzafbutt.github.io', 'http://localhost:8000', 'http://localhost:8765'];
const ITER = 100000, SESSION_TTL = 90 * 24 * 3600, MAX_FONT = 1_500_000, MAX_FAIL = 10;
const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
async function pbkdf2(pw, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations: ITER }, key, 256));
}
const sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
// zeitkonstanter Vergleich
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const normName = n => String(n || '').trim().toLowerCase();
const validName = n => /^[a-z0-9äöüß._-]{3,30}$/.test(n);
const validPw = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;
// Notfall-Code: 4×4 Zeichen ohne leicht verwechselbare (0/O, 1/I/L)
const recoveryCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const r = rand(16); return [...r].map((v, i) => (i && i % 4 === 0 ? '-' : '') + A[v % A.length]).join(''); };
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400', 'Vary': 'Origin',
    };
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    const fail = (msg, status = 400) => json({ fehler: msg }, status);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const KV = env.KONTO, path = new URL(req.url).pathname;
    const body = async () => { try { return await req.json(); } catch { return {}; } };
    const session = async () => {
      const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (t.length < 20) return null;
      const n = await KV.get('s:' + await sha(t));
      return n && await KV.get('u:' + n) ? n : null;
    };
    const newSession = async name => { const t = b64(rand(32)); await KV.put('s:' + await sha(t), name, { expirationTtl: SESSION_TTL }); return t; };
    const tooMany = async name => +(await KV.get('f:' + name) || 0) >= MAX_FAIL;
    const failed = async name => { const n = +(await KV.get('f:' + name) || 0) + 1; await KV.put('f:' + name, String(n), { expirationTtl: 900 }); };

    try {
      if (path === '/registrieren' && req.method === 'POST') {
        const { name: raw, passwort } = await body(), name = normName(raw);
        if (!validName(name)) return fail('Der Benutzername braucht 3 bis 30 Zeichen: Buchstaben, Zahlen, Punkt, Strich.');
        if (!validPw(passwort)) return fail('Das Passwort braucht mindestens 8 Zeichen.');
        if (await KV.get('u:' + name)) return fail('Diesen Benutzernamen gibt es schon. Such dir bitte einen anderen aus.', 409);
        const code = recoveryCode(), salt = b64(rand(16)), rsalt = b64(rand(16));
        await KV.put('u:' + name, JSON.stringify({ salt, hash: await pbkdf2(passwort, salt), rsalt, rhash: await pbkdf2(normCode(code), rsalt), created: Date.now() }));
        return json({ name, token: await newSession(name), notfallcode: code });
      }
      if (path === '/anmelden' && req.method === 'POST') {
        const { name: raw, passwort } = await body(), name = normName(raw);
        if (!validName(name) || typeof passwort !== 'string') return fail('Benutzername oder Passwort stimmt nicht.', 401);
        if (await tooMany(name)) return fail('Zu viele Versuche. Bitte warte 15 Minuten.', 429);
        const u = JSON.parse(await KV.get('u:' + name) || 'null');
        if (!u || !same(await pbkdf2(passwort, u.salt), u.hash)) { await failed(name); return fail('Benutzername oder Passwort stimmt nicht.', 401); }
        return json({ name, token: await newSession(name) });
      }
      if (path === '/zuruecksetzen' && req.method === 'POST') {
        const { name: raw, notfallcode, passwort } = await body(), name = normName(raw);
        if (!validPw(passwort)) return fail('Das neue Passwort braucht mindestens 8 Zeichen.');
        if (!validName(name) || await tooMany(name)) return fail('Benutzername oder Notfall-Code stimmt nicht.', 401);
        const u = JSON.parse(await KV.get('u:' + name) || 'null');
        if (!u || !same(await pbkdf2(normCode(notfallcode), u.rsalt), u.rhash)) { await failed(name); return fail('Benutzername oder Notfall-Code stimmt nicht.', 401); }
        // neues Passwort und neuer Notfall-Code (der alte ist damit verbraucht)
        const code = recoveryCode(); u.salt = b64(rand(16)); u.hash = await pbkdf2(passwort, u.salt); u.rsalt = b64(rand(16)); u.rhash = await pbkdf2(normCode(code), u.rsalt);
        await KV.put('u:' + name, JSON.stringify(u));
        return json({ name, token: await newSession(name), notfallcode: code });
      }
      const name = await session();
      if (!name) return fail('Bitte melde dich an.', 401);
      if (path === '/schrift' && req.method === 'GET') return json({ name, schrift: JSON.parse(await KV.get('h:' + name) || 'null') });
      if (path === '/schrift' && req.method === 'PUT') {
        const text = await req.text();
        if (text.length > MAX_FONT) return fail('Die Schrift ist zu groß.', 413);
        let data; try { data = JSON.parse(text); } catch { return fail('Ungültige Daten.'); }
        if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Ungültige Daten.');
        await KV.put('h:' + name, JSON.stringify(data));
        return json({ ok: true });
      }
      if (path === '/abmelden' && req.method === 'POST') {
        const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
        await KV.delete('s:' + await sha(t));
        return json({ ok: true });
      }
      if (path === '/konto' && req.method === 'DELETE') {
        const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
        await Promise.all([KV.delete('u:' + name), KV.delete('h:' + name), KV.delete('s:' + await sha(t))]);
        return json({ ok: true });
      }
      return fail('Unbekannte Adresse.', 404);
    } catch (e) {
      return fail('Fehler im Dienst. Bitte später nochmal versuchen.', 500);
    }
  },
};
