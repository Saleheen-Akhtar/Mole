import { mountGlassLens } from './glass-lens.js';

const tiers = ['lite', 'standard', 'rich'];

export function createQualityControls(select, sunlightInput, notice, onChange) {
  const preferences = {
    motion: matchMedia('(prefers-reduced-motion: reduce)'),
    transparency: matchMedia('(prefers-reduced-transparency: reduce)'),
    contrast: matchMedia('(prefers-contrast: more)'),
  };
  const chromium = navigator.userAgentData?.brands?.some(item => /Chromium/.test(item.brand))
    ?? (/Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent) && !/iP(?:hone|ad|od)/.test(navigator.userAgent));
  const blurAvailable = CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
  const root = document.documentElement;
  let chosen = tiers.includes(select.value) ? select.value : 'standard';

  function publish() {
    const sunlight = sunlightInput.checked || preferences.contrast.matches;
    const solid = sunlight || preferences.transparency.matches || !blurAvailable || chosen === 'lite';
    const glass = solid ? 0 : chosen === 'rich' && chromium ? 2 : 1;
    root.dataset.quality = chosen;
    root.dataset.glass = String(glass);
    root.dataset.theme = sunlight ? 'sunlight' : 'day';
    if (glass === 2) mountGlassLens();
    onChange();
  }

  select.addEventListener('change', () => {
    chosen = select.value;
    notice.hidden = true;
    publish();
  });
  sunlightInput.addEventListener('change', publish);
  for (const pref of Object.values(preferences)) pref.addEventListener('change', publish);

  return {
    current: () => chosen,
    reducedMotion: () => preferences.motion.matches,
    sunlight: () => root.dataset.theme === 'sunlight',
    publish,
    downgrade() {
      const next = tiers[tiers.indexOf(chosen) - 1];
      if (!next) return;
      chosen = select.value = next;
      notice.textContent = `Switched to ${next === 'lite' ? 'Lite' : 'Standard'} for smoother motion.`;
      notice.hidden = false;
      publish();
    },
  };
}

export function watchFrameTime(map, onSlow) {
  let frame;
  let timer;
  function probe() {
    const deltas = [];
    let started;
    let previous;
    function sample(now) {
      started ??= now;
      if (previous && !document.hidden) deltas.push(now - previous);
      previous = now;
      if (now - started < 10_000 && !document.hidden) {
        map.triggerRepaint();
        frame = requestAnimationFrame(sample);
      } else {
        deltas.sort((a, b) => a - b);
        if (deltas.length >= 30 && deltas[Math.ceil(deltas.length * 0.95) - 1] > 33 && !document.hidden) onSlow();
        timer = setTimeout(probe, 50_000);
      }
    }
    frame = requestAnimationFrame(sample);
  }
  timer = setTimeout(probe, 1500);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}
