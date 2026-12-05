// leak-class: role-scoped (only this device's browser fix)
import { areaBounds, areaMargin, indiaBounds, isInArea } from '../play-area.js';

export const cameraFor = {
  rich: { ratio: 2, pitch: 55, buildingsFrom: 15 },
  standard: { ratio: 1.5, pitch: 46, buildingsFrom: 15 },
  lite: { ratio: 1.25, pitch: 28, buildingsFrom: 17 },
};

export const followZoom = 17.65;

export function cameraBounds(area, canvas) {
  // Keep the whole circle visible in 2D on both portrait and landscape screens.
  const aspect = Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight);
  const paddedRadius = area.radius + areaMargin;
  return areaBounds(area, paddedRadius * Math.max(1, aspect), paddedRadius * Math.max(1, 1 / aspect));
}

export function followsFix(fix, area) {
  return isInArea(area, fix, areaMargin);
}

export function applyCamera(map, canvas, { fix, area, mode, tier, bearing, smooth }) {
  const follow = mode === 'follow' && followsFix(fix, area);
  const pitch = cameraFor[tier].pitch;
  const options = follow ? {
    center: [fix.lng, Math.min(84.98, Math.max(-84.98, fix.lat))],
    zoom: fix.accuracy > 80 ? 16.3 : followZoom,
    pitch,
    bearing,
    padding: { top: Math.round(canvas.clientHeight * 0.29), right: 0, bottom: 0, left: 0 },
  } : {
    ...map.cameraForBounds(area ? areaBounds(area) : indiaBounds, { padding: area ? 36 : 28, bearing: 0 }),
    pitch: 0,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  if (smooth) map.easeTo({ ...options, duration: 300, essential: false });
  else map.jumpTo(options);
}

export function nextBearing(previous, fix, bearing) {
  if (Number.isFinite(fix.heading) && fix.heading >= 0) {
    return rotateToward(bearing, fix.heading);
  }
  if (!previous) return bearing;
  const north = fix.lat - previous.lat;
  const east = (fix.lng - previous.lng) * Math.cos(fix.lat * Math.PI / 180);
  return Math.hypot(north, east) < 0.000027 ? bearing
    : rotateToward(bearing, Math.atan2(east, north) * 180 / Math.PI);
}

function rotateToward(current, requested) {
  const turn = ((requested - current + 540) % 360) - 180;
  return current + Math.min(25, Math.max(-25, turn));
}
