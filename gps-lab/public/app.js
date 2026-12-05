import { createLocationMap } from './location-map.js';

const $ = id => document.getElementById(id);
const locationMap = createLocationMap({
  canvas: $('location-map'), empty: $('map-empty'), hint: $('map-empty-text'), status: $('map-status'),
  tileStatus: $('map-tile-status'), controls: $('map-controls'), credit: $('map-credit'),
  recenter: $('map-recenter'), zoomIn: $('map-zoom-in'), zoomOut: $('map-zoom-out'),
});
const sessionKey = 'mole-gps-lab';
const anchors = new Map();
const observed = new Map();
let session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
let state;
let polling = false;
let busy = false;
let sendingFix;
let enabled = false;
let latest;
let watch;
let wakeLock;
let lastResultSignature;
let offerVisible = false;

async function api(action, data = {}, forSession = session) {
  const headers = { 'Content-Type': 'application/json' };
  if (forSession) headers.Authorization = `Bearer ${forSession.token}`;
  const response = await fetch(`/api/${action}`, {
    method: 'POST', headers, signal: AbortSignal.timeout(7000),
    body: JSON.stringify({ code: forSession?.code, ...data }),
  });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error), { status: response.status });
  return body;
}

function message(copy = '') {
  $('message').textContent = copy;
  $('message').hidden = !copy;
}

function saveSession(next) {
  session = next;
  if (next) sessionStorage.setItem(sessionKey, JSON.stringify(next));
  else sessionStorage.removeItem(sessionKey);
  state = undefined;
  anchors.clear();
  observed.clear();
  lastResultSignature = undefined;
  $('entry').hidden = Boolean(next);
  $('lab').hidden = true;
  $('connection').textContent = next ? 'Connecting…' : 'Two-phone test';
}

async function action(run) {
  if (busy) return;
  busy = true;
  updateButtons();
  message();
  try { await run(); }
  catch (error) { message(error.message); }
  finally { busy = false; updateButtons(); }
}

function updateButtons() {
  for (const button of document.querySelectorAll('#entry button, #enable, #stop, #close')) button.disabled = busy;
  $('start-trial').disabled = busy || !state?.paired || Boolean(state.trial?.active);
  $('tag').disabled = busy;
}

function setText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}

function signalCopy(fix) {
  if (fix.accuracy === null) return 'Waiting for fresh fix';
  const quality = fix.accuracy <= 10 ? 'Good' : 'Weak';
  return `${quality} · ±${Math.round(fix.accuracy)} m · ${(fix.ageMs / 1000).toFixed(1)} s old`;
}

function updateGeoControls() {
  const simulation = session?.mode === 'simulation';
  $('sim-controls').hidden = !simulation || state?.role !== 'runner';
  $('enable').hidden = enabled;
  $('stop').hidden = !enabled;
  setText('enable', simulation ? 'Enable simulated fixes' : 'Enable GPS');
}

function renderResults(results) {
  const signature = JSON.stringify(results);
  if (lastResultSignature === signature) return;
  lastResultSignature = signature;
  $('table-wrap').hidden = !results.length;
  $('export').disabled = !results.length;
  const rows = results.slice().reverse().map(trial => {
    const display = trial.shownMs !== null ? `${(trial.shownMs / 1000).toFixed(2)} s`
      : trial.displayed ? 'Shown, time unavailable'
      : trial.offeredMs !== null ? 'Offered, display unconfirmed' : 'No offer';
    const row = document.createElement('tr');
    for (const value of [
      `${trial.trueDistance} m`, `${trial.radius} m / ${trial.holdMs / 1000} s`,
      trial.goodAtMark ? 'Good' : 'Weak or stale', display, trial.attempt || '—',
    ]) {
      row.insertCell().textContent = value;
    }
    return row;
  });
  $('rows').replaceChildren(...rows);
  setText('summary', results.length ? `${results.length} recorded ${results.length === 1 ? 'trial' : 'trials'}. CSV includes setting, fix quality and timing.`
    : 'Results appear here after each trial.');
}

function render() {
  $('lab').hidden = false;
  const hunter = state.role === 'hunter';
  setText('role-title', hunter ? 'Hunter' : 'Runner');
  setText('mode-label', state.mode === 'gps' ? 'Phone GPS' : 'Desktop simulation');
  setText('room-code', state.code);
  setText('connection', state.paired ? 'Two phones paired' : 'Waiting to pair');
  setText('own-fix', signalCopy(state.ownFix));
  setText('other-fix', state.paired ? signalCopy(state.otherFix) : 'Waiting to pair');
  $('trial-form').hidden = !hunter;
  $('results').hidden = !hunter;
  const { trial } = state;
  let copy = hunter ? 'Put both phones at the measured marks, then start.' : 'Keep this page open and wait for the Hunter to start.';
  if (!state.paired) copy = 'Waiting for the Runner to join with the pairing code.';
  else if (trial?.tagged) copy = 'TAG confirmed.';
  else if (trial?.active) copy = `Trial ${trial.id} running at the ${trial.trueDistance} m mark.`;
  else if (trial && !hunter) copy = `Trial ${trial.id} finished. Wait for the next mark.`;
  setText('trial-note', copy);
  const showTag = state.tag && document.visibilityState === 'visible';
  $('tag').hidden = !showTag;
  if (showTag && !offerVisible) navigator.vibrate?.(200);
  offerVisible = showTag;
  if (showTag && !observed.has(trial.id)) {
    const current = session;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (session !== current || $('tag').hidden || state?.trial?.id !== trial.id || document.hidden || observed.has(trial.id)) return;
      const anchor = anchors.get(trial.id);
      observed.set(trial.id, { latencyMs: anchor === undefined ? null : performance.now() - anchor, sent: false });
      void sendObservations(current);
    }));
  }
  if (hunter) renderResults(state.results);
  updateGeoControls();
  updateButtons();
}

async function sendObservations(current) {
  for (const [id, observation] of observed) {
    if (session !== current || observation.sent || observation.sending) continue;
    observation.sending = true;
    try {
      await api('shown', { id, latencyMs: observation.latencyMs }, current);
      observation.sent = true;
    } catch {
      // Retry on the next state poll if the connection comes back.
    } finally {
      observation.sending = false;
    }
  }
}

async function poll() {
  if (!session || polling) return;
  const current = session;
  polling = true;
  try {
    const next = await api('state', {}, current);
    if (session !== current) return;
    state = next;
    render();
    void sendObservations(current);
  } catch (error) {
    if (session !== current) return;
    if (error.status === 404 || error.status === 403) {
      endSharing();
      saveSession(null);
      message(error.message);
    } else {
      $('tag').hidden = true;
      offerVisible = false;
      setText('connection', 'Reconnecting…');
    }
  } finally { polling = false; }
}

function simulatedFix() {
  const metres = state?.role === 'runner' ? Number($('sim-distance').value) : 0;
  return { lat: 12.9764 + metres / 111_194.927, lng: 77.5907, accuracy: 3, at: Date.now() };
}

function uploadFix() {
  if (!enabled || !session || sendingFix) return;
  const current = session;
  const fix = current.mode === 'simulation' ? simulatedFix() : latest;
  if (!fix) return;
  const ageMs = Math.max(0, Date.now() - fix.at);
  if (ageMs >= 10_000) return;
  const { lat, lng, accuracy } = fix;
  sendingFix = api('fix', { lat, lng, accuracy, ageMs, mode: current.mode }, current).catch(() => {
    // Stale or offline fixes will age out. Keep sending new fixes on schedule.
  }).finally(() => { sendingFix = undefined; });
}

async function keepAwake() {
  if (!enabled || session?.mode !== 'gps' || !navigator.wakeLock || document.hidden || (wakeLock && !wakeLock.released)) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (enabled) wakeLock = lock;
    else await lock.release();
  } catch {
    setText('geo-note', 'Keep the screen awake during the trial.');
  }
}

function enableSharing() {
  if (session.mode === 'gps' && (!window.isSecureContext || !navigator.geolocation)) {
    throw new Error('Phone GPS needs a trusted HTTPS address. Use Desktop simulation at this address.');
  }
  enabled = true;
  updateGeoControls();
  if (session.mode === 'simulation') {
    setText('geo-note', 'Simulated fixes are active.');
    locationMap.update(simulatedFix(), { simulated: true });
    uploadFix();
    return;
  }
  setText('geo-note', 'Keep this screen open. Walk only and stop before using the phone.');
  locationMap.clear('Waiting for a GPS fix…');
  void keepAwake();
  watch = navigator.geolocation.watchPosition(position => {
    if (!enabled) return;
    const { latitude: lat, longitude: lng, accuracy } = position.coords;
    const firstFix = !latest;
    latest = { lat, lng, accuracy, at: position.timestamp };
    locationMap.update(latest);
    if (firstFix) uploadFix();
  }, error => {
    if (!enabled) return;
    setText('geo-note', error.code === 1 ? 'Allow location in browser settings, then enable GPS again.' : `Waiting for GPS. ${error.message}`);
    if (error.code === 1) endSharing('Allow location access to see your position.');
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 });
}

function endSharing(mapMessage = 'See your position and GPS accuracy.') {
  enabled = false;
  latest = undefined;
  if (watch !== undefined) navigator.geolocation.clearWatch(watch);
  watch = undefined;
  if (wakeLock) void wakeLock.release().catch(() => {});
  wakeLock = undefined;
  locationMap.clear(mapMessage);
  updateGeoControls();
}

function join(actionName, fields) {
  return action(async () => {
    if (!$('consent').checked) {
      $('consent').focus();
      throw new Error('Confirm consent before continuing.');
    }
    saveSession(await api(actionName, { ...fields, consent: true }, null));
    setText('geo-note', '');
    await poll();
  });
}

$('create-form').addEventListener('submit', event => {
  event.preventDefault();
  void join('create', { mode: $('mode').value });
});
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  void join('join', { code: $('join-code').value.trim().toUpperCase() });
});
$('enable').addEventListener('click', () => void action(enableSharing));
$('stop').addEventListener('click', () => void action(async () => {
  endSharing();
  setText('geo-note', 'Location sharing stopped.');
  await sendingFix;
  await api('stop');
  await poll();
}));
$('sim-distance').addEventListener('input', () => {
  setText('sim-distance-value', `${$('sim-distance').value} m`);
  if (enabled && session.mode === 'simulation') locationMap.update(simulatedFix(), { simulated: true });
  uploadFix();
});
$('trial-form').addEventListener('submit', event => {
  event.preventDefault();
  void action(async () => {
    const startedAt = performance.now();
    const { id } = await api('start', {
      trueDistance: Number($('distance').value), radius: Number($('radius').value),
      holdMs: Number($('hold').value), site: $('site').value,
    });
    anchors.set(id, startedAt);
    state.trial = { id, active: true, trueDistance: Number($('distance').value) };
    render();
  });
});
$('tag').addEventListener('click', () => void action(async () => {
  const { attempt } = await api('tag', { id: state.trial.id });
  $('tag').hidden = true;
  setText('trial-note', attempt === 'hit' ? 'TAG confirmed.' : 'TAG missed. The fix, range or offer expired.');
}));
$('close').addEventListener('click', () => void action(async () => {
  if (state.role === 'hunter' && !window.confirm('Close the test and discard its server results? Export first to keep a copy.')) return;
  endSharing();
  await sendingFix;
  await api('close');
  saveSession(null);
  $('consent').checked = false;
}));
$('export').addEventListener('click', () => {
  const keys = ['mode', 'id', 'startedAt', 'site', 'trueDistance', 'radius', 'holdMs', 'goodAtMark', 'goodDuring', 'offeredMs', 'displayed', 'shownMs', 'attempt'];
  const rows = state.results.map(trial => keys.map(key => key === 'mode' ? state.mode : (trial[key] ?? '')).join(','));
  const url = URL.createObjectURL(new Blob([[keys.join(','), ...rows].join('\r\n') + '\r\n'], { type: 'text/csv' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = `mole-gps-${state.code}.csv`;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    $('tag').hidden = true;
    offerVisible = false;
  } else {
    void keepAwake();
    void poll();
  }
});

saveSession(session);
void poll();
setInterval(poll, 2000);
setInterval(uploadFix, 5000);
