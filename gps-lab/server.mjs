import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { pathToFileURL } from 'node:url';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const trialLength = 15_000;
const fixLifetime = 10_000;
const maxRooms = 64;
const routes = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/location-map.js': ['location-map.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/vendor/leaflet/leaflet.css': ['vendor/leaflet/leaflet.css', 'text/css'],
  '/vendor/leaflet/leaflet.js': ['vendor/leaflet/leaflet.js', 'text/javascript'],
  '/vendor/leaflet/LICENSE': ['vendor/leaflet/LICENSE', 'text/plain'],
};
const staticFiles = new Map(Object.entries(routes).map(([path, [file, type]]) => [
  path, [readFileSync(new URL(`public/${file}`, import.meta.url)), type],
]));

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(status, message) {
  throw new RequestError(status, message);
}

function separation(a, b) {
  const rad = Math.PI / 180;
  const center = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, center)));
}

function recentFix(fix, now) {
  return fix && now - fix.at < fixLifetime ? fix : null;
}

function quality(fix, now) {
  const recent = recentFix(fix, now);
  return { accuracy: recent?.accuracy ?? null, ageMs: recent ? now - recent.at : null };
}

function eligibleFixes(room, now) {
  const a = recentFix(room.hunter.fix, now);
  const b = recentFix(room.runner?.fix, now);
  return a && b && a.accuracy <= 10 && b.accuracy <= 10 ? [a, b] : null;
}

function checkRange(room, now) {
  const trial = room.trial;
  const pair = eligibleFixes(room, now);
  if (!pair || separation(...pair) > trial.radius) {
    trial.inRangeSince = null;
    if (trial.offerAt !== null) trial.offerClosed = true;
    return false;
  }
  return true;
}

function offerTag(room, now) {
  const trial = room.trial;
  if (!trial || now >= trial.endsAt || trial.offerClosed || !checkRange(room, now)) return false;
  trial.inRangeSince ??= now;
  if (now - trial.inRangeSince < trial.holdMs) return false;
  trial.offerAt ??= now;
  return now - trial.offerAt < 5000;
}

function result(trial) {
  return {
    id: trial.id,
    trueDistance: trial.trueDistance,
    radius: trial.radius,
    holdMs: trial.holdMs,
    site: trial.site,
    startedAt: new Date(trial.startedAt).toISOString(),
    goodAtMark: trial.goodAtMark,
    goodDuring: trial.goodDuring,
    offeredMs: trial.offerAt === null ? null : trial.offerAt - trial.startedAt,
    shownMs: trial.shownMs,
    displayed: trial.displayed,
    attempt: trial.attempt,
  };
}

function snapshot(room, player, now) {
  const trial = room.trial;
  const isHunter = player === room.hunter;
  const active = Boolean(trial && now < trial.endsAt);
  if (active && eligibleFixes(room, now)) trial.goodDuring = true;
  return {
    code: room.code,
    role: isHunter ? 'hunter' : 'runner',
    mode: room.mode,
    paired: Boolean(room.runner),
    ownFix: quality(player.fix, now),
    otherFix: quality((isHunter ? room.runner : room.hunter)?.fix, now),
    trial: trial ? {
      id: trial.id, active, trueDistance: trial.trueDistance,
      remainingMs: Math.max(0, trial.endsAt - now),
      tagged: trial.attempt === 'hit',
    } : null,
    tag: isHunter && active ? offerTag(room, now) : false,
    results: isHunter ? room.trials.filter(item => now >= item.endsAt).map(result) : [],
  };
}

function createPlayer() {
  return { token: randomBytes(24).toString('hex'), fix: null };
}

function write(response, status, data, type = 'application/json') {
  const isPage = type === 'text/html';
  response.writeHead(status, {
    'Content-Type': `${type}; charset=utf-8`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': isPage ? 'strict-origin-when-cross-origin' : 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  });
  response.end(type === 'application/json' ? JSON.stringify(data) : data);
}

async function readBody(request) {
  if (request.headers['content-type'] !== 'application/json') fail(415, 'Expected JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2048) fail(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks)); }
  catch { fail(400, 'Invalid JSON.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Expected an object.');
  return data;
}

export function createLabServer({ clock = Date.now, tls } = {}) {
  const rooms = new Map();

  function prune(now) {
    for (const [code, room] of rooms) {
      if (now - room.createdAt > 4 * 60 * 60_000 || now - room.lastSeen > 30 * 60_000) {
        rooms.delete(code);
        continue;
      }
      for (const player of [room.hunter, room.runner]) {
        if (player) player.fix = recentFix(player.fix, now);
      }
    }
  }

  async function handle(request, response) {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (request.method === 'GET' && staticFiles.has(path)) {
      const [content, type] = staticFiles.get(path);
      return write(response, 200, content, type);
    }
    if (request.method !== 'POST' || !path.startsWith('/api/')) fail(404, 'Page not found.');
    const body = await readBody(request);
    const now = clock();
    prune(now);

    if (path === '/api/create') {
      if (!['gps', 'simulation'].includes(body.mode) || body.consent !== true) fail(400, 'Select a mode and confirm consent.');
      if (rooms.size >= maxRooms) fail(503, 'The lab is full. Try again after another session ends.');
      let code;
      do {
        code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
      } while (rooms.has(code));
      const hunter = createPlayer();
      rooms.set(code, { code, mode: body.mode, hunter, runner: null, createdAt: now, lastSeen: now, trial: null, trials: [] });
      return write(response, 201, { code, token: hunter.token, mode: body.mode });
    }

    const room = rooms.get(body.code);
    if (!room) fail(404, 'Session expired or code is incorrect.');
    if (path === '/api/join') {
      if (body.consent !== true) fail(400, 'Confirm consent to join.');
      if (room.runner) fail(409, 'Both places in this session are taken.');
      room.runner = createPlayer();
      room.lastSeen = now;
      return write(response, 201, { code: room.code, token: room.runner.token, mode: room.mode });
    }

    const token = request.headers.authorization;
    const player = [room.hunter, room.runner].find(item => item && token === `Bearer ${item.token}`);
    if (!player) fail(403, 'Join this session to continue.');
    room.lastSeen = now;
    const isHunter = player === room.hunter;
    const trial = room.trial;

    switch (path) {
      case '/api/state':
        return write(response, 200, snapshot(room, player, now));
      case '/api/fix': {
        const { lat, lng, accuracy, ageMs, mode } = body;
        if (mode !== room.mode || ![lat, lng, accuracy, ageMs].every(Number.isFinite)
          || Math.abs(lat) > 90 || Math.abs(lng) > 180 || accuracy < 0 || ageMs < 0 || ageMs >= fixLifetime) {
          fail(400, 'Location fix is invalid or stale.');
        }
        if (!player.fix || now - ageMs > player.fix.at) player.fix = { lat, lng, accuracy, at: now - ageMs };
        if (trial && now < trial.endsAt) {
          if (eligibleFixes(room, now)) trial.goodDuring = true;
          checkRange(room, now);
        }
        return write(response, 200, { ok: true });
      }
      case '/api/stop':
        player.fix = null;
        if (trial && now < trial.endsAt) checkRange(room, now);
        return write(response, 200, { ok: true });
      case '/api/close':
        if (isHunter) rooms.delete(room.code);
        else {
          room.runner = null;
          if (trial && now < trial.endsAt) checkRange(room, now);
        }
        return write(response, 200, { ok: true });
      default:
        if (!isHunter) fail(403, 'Only the Hunter can operate a trial.');
    }

    if (path === '/api/start') {
      const { trueDistance, radius, holdMs, site } = body;
      if (![5, 10, 15, 20].includes(trueDistance) || ![8, 10, 12, 15].includes(radius)
        || ![0, 2000].includes(holdMs) || !['open', 'canopy', 'buildings'].includes(site)) {
        fail(400, 'Choose a supported distance, radius, hold and site.');
      }
      if (!room.runner || (trial && now < trial.endsAt)) fail(409, 'Wait for the Runner or the active trial to finish.');
      if (room.trials.length >= 250) fail(409, 'Export the results and start a new session.');
      const goodAtMark = Boolean(eligibleFixes(room, now));
      room.trial = {
        id: room.trials.length + 1, trueDistance, radius, holdMs, site, startedAt: now,
        endsAt: now + trialLength, goodAtMark, goodDuring: goodAtMark, offerAt: null,
        inRangeSince: null, offerClosed: false, displayed: false, shownMs: null, attempt: null,
      };
      room.trials.push(room.trial);
      return write(response, 201, { id: room.trial.id });
    }

    if (path === '/api/shown' || path === '/api/tag') {
      const observed = room.trials[body.id - 1];
      if (!Number.isInteger(body.id) || !observed || observed.offerAt === null) fail(409, 'There was no TAG offer for this trial.');
      if (path === '/api/shown') {
        observed.displayed = true;
        if (Number.isFinite(body.latencyMs) && body.latencyMs >= 0 && body.latencyMs <= trialLength + 5000) {
          observed.shownMs ??= Math.round(body.latencyMs);
        }
        return write(response, 200, { ok: true });
      }
      if (observed !== trial || now >= trial.endsAt) fail(409, 'This trial has ended.');
      if (!trial.attempt) {
        trial.attempt = offerTag(room, now) ? 'hit' : 'miss';
        trial.offerClosed = true;
      }
      return write(response, 200, { attempt: trial.attempt });
    }

    fail(404, 'Page not found.');
  }

  const listener = (request, response) => {
    handle(request, response).catch(error => {
      if (!(error instanceof RequestError)) console.error(error);
      if (!response.headersSent && !response.destroyed) {
        write(response, error.status ?? 500, { error: error.status ? error.message : 'The lab could not complete this request.' });
      }
    });
  };
  const server = tls ? httpsServer(tls, listener) : httpServer(listener);
  server.requestTimeout = 10_000;
  const cleanup = setInterval(() => prune(clock()), 5000).unref();
  server.on('close', () => clearInterval(cleanup));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { MOLE_HOST: host = '127.0.0.1', MOLE_PORT: port = 4173, MOLE_TLS_CERT: cert, MOLE_TLS_KEY: key } = process.env;
  if (Boolean(cert) !== Boolean(key)) throw new Error('Set both MOLE_TLS_CERT and MOLE_TLS_KEY for direct HTTPS.');
  const tls = cert && key ? { cert: readFileSync(cert), key: readFileSync(key) } : undefined;
  createLabServer({ tls }).listen(Number(port), host, () => {
    console.log(`MOLE GPS lab is running at ${tls ? 'https' : 'http'}://${host}:${port}`);
  });
}
