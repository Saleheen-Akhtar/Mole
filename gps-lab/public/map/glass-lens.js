const svgNS = 'http://www.w3.org/2000/svg';

export function mountGlassLens() {
  if (document.getElementById('glass-lens')) return;
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'glass-lens');
  const defs = document.createElementNS(svgNS, 'defs');
  const filter = document.createElementNS(svgNS, 'filter');
  filter.setAttribute('id', 'glass-lens');
  const texture = document.createElementNS(svgNS, 'feTurbulence');
  texture.setAttribute('type', 'fractalNoise');
  texture.setAttribute('baseFrequency', '.012 .035');
  texture.setAttribute('numOctaves', '1');
  texture.setAttribute('result', 'lens');
  const displacement = document.createElementNS(svgNS, 'feDisplacementMap');
  displacement.setAttribute('in', 'SourceGraphic');
  displacement.setAttribute('in2', 'lens');
  displacement.setAttribute('scale', '3');
  displacement.setAttribute('xChannelSelector', 'R');
  displacement.setAttribute('yChannelSelector', 'G');
  filter.append(texture, displacement);
  defs.append(filter);
  svg.append(defs);
  document.body.append(svg);
}
