export const maxSurveyBytes = 256 * 1024;

const geometries = {
  road: ['LineString', 'MultiLineString'],
  path: ['LineString', 'MultiLineString'],
  building: ['Polygon', 'MultiPolygon'],
  park: ['Polygon', 'MultiPolygon'],
  water: ['Polygon', 'MultiPolygon'],
  shop: ['Point'],
  landmark: ['Point'],
};

export function readSurvey(input) {
  if (input?.type !== 'FeatureCollection' || !Array.isArray(input.features) || !input.features.length) {
    throw new Error('A survey must be a GeoJSON FeatureCollection with at least one feature.');
  }
  if (input.features.length > 1000) throw new Error('A survey can contain up to 1,000 features.');
  let points = 0;

  function position(value) {
    if (!Array.isArray(value) || value.length < 2) throw new Error('Use longitude and latitude coordinates.');
    const [lng, lat] = value;
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 85) {
      throw new Error('Use valid longitude and latitude coordinates.');
    }
    if (++points > 12_000) throw new Error('Use a simpler survey with at most 12,000 coordinates.');
    return [lng, lat];
  }

  function parts(value, minimum, read) {
    if (!Array.isArray(value) || value.length < minimum) throw new Error('The geometry has too few coordinates.');
    return value.map(read);
  }

  const line = value => parts(value, 2, position);
  function ring(value) {
    const points = parts(value, 4, position);
    const first = points[0];
    const last = points.at(-1);
    if (first[0] !== last[0] || first[1] !== last[1]) throw new Error('Close each polygon ring.');
    return points;
  }
  const polygon = value => parts(value, 1, ring);
  const readers = {
    Point: position, LineString: line, MultiLineString: value => parts(value, 1, line),
    Polygon: polygon, MultiPolygon: value => parts(value, 1, polygon),
  };

  const features = input.features.map((feature, index) => {
    try {
      const { type, geometry, properties } = feature ?? {};
      const kind = properties?.kind;
      if (type !== 'Feature' || typeof kind !== 'string' || !Object.hasOwn(geometries, kind) || !geometries[kind].includes(geometry?.type)) {
        throw new Error('Use a supported kind and geometry. See the survey format in the GPS lab README.');
      }
      const clean = { kind };
      if (typeof properties.name === 'string') clean.name = properties.name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
      if (kind === 'road' && properties.class === 'major') clean.class = 'major';
      if (kind === 'road' && properties.bridge === true) clean.bridge = true;
      if (kind === 'building') {
        if (Number.isFinite(properties.height) && properties.height > 0 && properties.height <= 1000) {
          clean.height = properties.height;
        }
        if (typeof properties.color === 'string' && /^#[a-f\d]{6}$/i.test(properties.color)) clean.color = properties.color;
      }
      return { type, properties: clean, geometry: { type: geometry.type, coordinates: readers[geometry.type](geometry.coordinates) } };
    } catch (error) {
      throw new Error(`Feature ${index + 1}. ${error.message}`);
    }
  });
  return { type: 'FeatureCollection', features };
}
