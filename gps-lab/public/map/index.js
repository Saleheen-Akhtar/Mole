// leak-class: role-scoped (only this device's browser fix)
import { loadMapEngine } from './engine.js';
import { boardStyle, bundledSite } from './style.js';
import { registerMapLabels } from './labels.js';
import { applyCamera, cameraBounds, cameraFor, followsFix, nextBearing } from './camera.js';
import { drawArea, gridStep, installAreaLayer } from './area-layer.js';
import { isInArea } from '../play-area.js';
import { drawOwnPosition, filteredFix, fixStatus, installOwnLayers } from './own-position.js';
import { createQualityControls, watchFrameTime } from './quality.js';

export function createLocationMap(ui) {
  let map, marker, fix, area, survey, staleTimer, stopProbe;
  let pending, simulated, sunlight, unavailable;
  let generation = 0;
  let mode = 'follow';
  let bearing = 0;
  const quality = createQualityControls(ui.quality, ui.sunlight, ui.qualityNotice, applyQuality);
  quality.publish();

  function moveCamera(smooth = false) {
    if (!map || mode === 'free') return;
    applyCamera(map, ui.canvas, {
      fix, area, mode, tier: quality.current(), bearing,
      smooth: smooth && !quality.reducedMotion(),
    });
  }

  const isFlat = () => mode === 'free' ? map?.getPitch() < 1 : mode === 'overview' || !followsFix(fix, area);
  function updateCameraControls() {
    ui.controls.dataset.context = area ? 'local' : 'country';
    const recenterLabel = followsFix(fix, area) ? 'Recenter on your location' : 'Recenter map';
    ui.recenter.setAttribute('aria-label', recenterLabel);
    ui.recenter.title = recenterLabel;
    ui.recenter.setAttribute('aria-pressed', String(mode === 'follow'));
    ui.overview.setAttribute('aria-pressed', String(isFlat()));
    ui.overview.hidden = !followsFix(fix, area);
    ui.overview.textContent = isFlat() ? '3D' : '2D';
  }

  function setMode(next) {
    mode = next;
    updateCameraControls();
    moveCamera(true);
  }

  function applyQuality() {
    if (!map) return;
    const preset = cameraFor[quality.current()];
    map.setPixelRatio(Math.min(devicePixelRatio || 1, preset.ratio));
    map.setMaxPitch(quality.current() === 'lite' ? 30 : 60);
    if (sunlight !== quality.sunlight()) {
      sunlight = quality.sunlight();
      if (area) map.setStyle(boardStyle(sunlight, area, survey), { diff: false });
    } else if (map.getLayer('buildings')) {
      map.setLayerZoomRange('buildings', preset.buildingsFrom, 24);
      map.setLayerZoomRange('building-footprints', 14, preset.buildingsFrom);
    }
    moveCamera();
  }

  function syncPosition() {
    if (!map) return;
    ui.empty.hidden = Boolean(fix);
    ui.status.hidden = !fix;
    const status = fix && fixStatus(fix, simulated);
    if (status) {
      ui.status.dataset.tone = status.tone;
      if (ui.status.textContent !== status.copy) ui.status.textContent = status.copy;
    }
    drawOwnPosition(map, marker, fix, status?.tone);
    if (fix && !marker.getElement().isConnected) marker.addTo(map);

    const copy = !area ? 'Waiting for Hunter GPS'
      : status?.tone === 'live' && !isInArea(area, fix) ? 'Outside the play area'
        : `Play area locked · ${area.radius} m radius`;
    if (ui.areaStatus.textContent !== copy) ui.areaStatus.textContent = copy;
    const scale = !area ? '' : survey ? 'Survey map' : bundledSite(area) ? 'Illustrative heights' : `Grid only · ${gridStep(area)} m`;
    if (ui.scale.textContent !== scale) ui.scale.textContent = scale;
    updateCameraControls();
  }

  function handleStyle() {
    ui.dataStatus.hidden = true;
    if (area) installAreaLayer(map, area, !survey && !bundledSite(area));
    installOwnLayers(map);
    applyQuality();
    syncPosition();
  }

  function setBounds() {
    map.setMaxZoom(area ? 20 : 8);
    map.setMaxBounds(area ? cameraBounds(area, ui.canvas) : null);
  }

  function createMap(engine) {
    if (!engine) throw new Error('MapLibre did not load');
    ui.canvas.hidden = false;
    const preset = cameraFor[quality.current()];
    sunlight = quality.sunlight();
    map = new engine.Map({
      container: ui.canvas, style: boardStyle(sunlight, area, survey), center: [82, 22], zoom: 4,
      renderWorldCopies: false, maxZoom: 20, maxPitch: 60,
      pixelRatio: Math.min(devicePixelRatio || 1, preset.ratio), attributionControl: false,
      canvasContextAttributes: { antialias: quality.current() === 'rich' },
      scrollZoom: false, cooperativeGestures: false,
    });
    const dot = document.createElement('span');
    dot.className = 'current-position';
    dot.setAttribute('aria-hidden', 'true');
    marker = new engine.Marker({ element: dot, pitchAlignment: 'viewport' });
    setBounds();
    registerMapLabels(map);
    map.on('style.load', handleStyle);
    map.on('dragstart', () => setMode('free'));
    map.on('zoomstart', event => { if (event.originalEvent) setMode('free'); });
    map.on('pitchstart', event => { if (event.originalEvent) setMode('free'); });
    map.on('pitchend', updateCameraControls);
    map.on('rotatestart', event => { if (event.originalEvent) setMode('free'); });
    map.on('resize', () => {
      setBounds();
      moveCamera();
    });
    map.on('error', event => {
      ui.dataStatus.hidden = false;
      if (event.sourceId === 'survey' && map.getLayer('map-grid-lines')) {
        map.setLayoutProperty('map-grid-lines', 'visibility', 'visible');
      }
      console.error('MOLE map could not draw a layer', event.error);
    });
    ui.controls.hidden = ui.footer.hidden = false;
    applyQuality();
    syncPosition();
    stopProbe = watchFrameTime(map, quality.downgrade);
  }

  function setArea(next) {
    const switchStyle = Boolean(area) !== Boolean(next) || bundledSite(area) !== bundledSite(next);
    const changed = area?.lat !== next?.lat || area?.lng !== next?.lng || area?.radius !== next?.radius;
    area = next;
    if (!map) {
      open();
      return;
    }
    if (!changed) return;
    if (switchStyle) map.setStyle(boardStyle(sunlight, area, survey), { diff: false });
    else if (area) drawArea(map, area);
    setBounds();
    setMode('follow');
    syncPosition();
  }

  function setSurvey(next) {
    survey = next;
    if (survey) {
      map?.getSource('survey')?.setData(survey);
      if (map?.getLayer('map-grid-lines')) map.setLayoutProperty('map-grid-lines', 'visibility', 'none');
      syncPosition();
    }
  }

  function open() {
    if (pending || unavailable) return;
    const ticket = generation;
    pending = loadMapEngine().then(engine => {
      if (ticket === generation) createMap(engine);
    }).catch(() => {
      if (ticket !== generation) return;
      map?.remove();
      map = undefined;
      unavailable = true;
      ui.canvas.hidden = ui.controls.hidden = ui.footer.hidden = true;
      ui.empty.hidden = false;
      ui.hint.textContent = '3D map unavailable on this device. GPS trials are still available.';
    }).finally(() => { if (ticket === generation) pending = undefined; });
  }

  function update(raw, options = {}) {
    simulated = Boolean(options.simulated);
    bearing = nextBearing(fix, raw, bearing);
    fix = filteredFix(fix, raw, simulated);
    if (!map) open();
    else {
      syncPosition();
      if (mode === 'follow') moveCamera(true);
    }
    clearTimeout(staleTimer);
    if (!simulated) staleTimer = setTimeout(syncPosition, Math.max(0, fix.at + 15_000 - Date.now()));
  }

  function clear(copy) {
    clearTimeout(staleTimer);
    fix = undefined;
    mode = 'follow';
    bearing = 0;
    ui.status.hidden = true;
    ui.empty.hidden = false;
    ui.hint.textContent = copy;
    syncPosition();
    updateCameraControls();
    moveCamera();
  }

  function reset() {
    generation += 1;
    stopProbe?.();
    stopProbe = undefined;
    map?.remove();
    map = marker = area = survey = pending = undefined;
    unavailable = false;
    ui.canvas.hidden = ui.controls.hidden = ui.footer.hidden = ui.dataStatus.hidden = true;
    clear('See your position and GPS accuracy.');
  }

  ui.recenter.addEventListener('click', () => setMode('follow'));
  ui.overview.addEventListener('click', () => setMode(isFlat() ? 'follow' : 'overview'));
  function zoom(amount) {
    if (!map) return;
    setMode('free');
    map.zoomTo(map.getZoom() + amount, { duration: quality.reducedMotion() ? 0 : 180 });
  }
  ui.zoomIn.addEventListener('click', () => zoom(1));
  ui.zoomOut.addEventListener('click', () => zoom(-1));
  return { setArea, setSurvey, update, clear, reset };
}
