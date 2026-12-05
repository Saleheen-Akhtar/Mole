const staleAfterMs = 15_000;
const streetTiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export function createLocationMap({ canvas, empty, hint, status, tileStatus, controls, credit, recenter, zoomIn, zoomOut }) {
  let map;
  let dot;
  let accuracyCircle;
  let position;
  let staleTimer;
  let following = true;

  function setFollowing(value) {
    following = value;
    recenter.setAttribute('aria-pressed', String(value));
  }

  function updateZoomButtons() {
    zoomIn.disabled = map.getZoom() >= map.getMaxZoom();
    zoomOut.disabled = map.getZoom() <= map.getMinZoom();
  }

  function open(fix) {
    const leaflet = window.L;
    if (!leaflet) {
      hint.textContent = 'The map failed to load. Refresh to try again.';
      return;
    }

    canvas.hidden = false;
    empty.hidden = true;
    controls.hidden = false;
    credit.hidden = false;
    map = leaflet.map(canvas, {
      attributionControl: false,
      zoomControl: false,
      scrollWheelZoom: false,
      minZoom: 2,
      maxZoom: 19,
      worldCopyJump: true,
    });
    const bounds = leaflet.latLng(position).toBounds(Math.max(20, fix.accuracy * 2));
    map.fitBounds(bounds, { maxZoom: 18, padding: [48, 48], animate: false });
    map.on('dragstart boxzoomstart', () => setFollowing(false));
    map.on('zoomend', updateZoomButtons);
    updateZoomButtons();

    let errors = 0;
    const tiles = leaflet.tileLayer(streetTiles, { maxZoom: 19 });
    tiles.on('loading', () => { errors = 0; });
    tiles.on('tileerror', () => { errors += 1; });
    tiles.on('load', () => { tileStatus.hidden = errors === 0; });
    tiles.addTo(map);

    accuracyCircle = leaflet.circle(position, {
      radius: fix.accuracy,
      color: '#1684ff',
      weight: 1,
      opacity: 0.55,
      fillOpacity: 0.16,
      interactive: false,
    }).addTo(map);
    dot = leaflet.marker(position, {
      icon: leaflet.divIcon({ className: 'current-position', iconSize: [20, 20] }),
      interactive: false,
      keyboard: false,
    }).addTo(map);
  }

  function update(fix, { simulated = false } = {}) {
    position = [fix.lat, fix.lng];
    if (!map) open(fix);
    if (!map) return;

    accuracyCircle.setLatLng(position).setRadius(fix.accuracy);
    dot.setLatLng(position);
    if (following && map.getCenter().distanceTo(position) > 1.5) {
      map.panTo(position, { animate: false });
    }

    canvas.classList.remove('map-stale');
    status.hidden = false;
    const copy = simulated ? 'Simulation' : `Live · ±${Math.round(fix.accuracy)} m`;
    if (status.textContent !== copy) status.textContent = copy;
    clearTimeout(staleTimer);
    if (!simulated) {
      staleTimer = setTimeout(() => {
        canvas.classList.add('map-stale');
        status.textContent = 'Last known location';
      }, Math.max(0, staleAfterMs - (Date.now() - fix.at)));
    }
  }

  function clear(copy) {
    clearTimeout(staleTimer);
    map?.remove();
    map = dot = accuracyCircle = position = undefined;
    canvas.classList.remove('map-stale');
    canvas.hidden = controls.hidden = credit.hidden = status.hidden = tileStatus.hidden = true;
    empty.hidden = false;
    hint.textContent = copy;
    setFollowing(true);
  }

  recenter.addEventListener('click', () => {
    if (!map) return;
    setFollowing(true);
    map.panTo(position, { animate: false });
  });
  zoomIn.addEventListener('click', () => map?.zoomIn());
  zoomOut.addEventListener('click', () => map?.zoomOut());

  return { update, clear };
}
