import raw from '../../config/city-network-dev.json' with { type: 'json' };
import mapRaw from './data/mato-grosso-2025.json' with { type: 'json' };

export type Municipality = { id: string; name: string; d: string; point: [number, number] };
export type CityDestination = {
  municipalityId: string;
  enabled: boolean;
  url: string;
  preview?: string;
};
export type NetworkConfig = {
  currentCityId: string;
  exitStyle?: string;
  destinations: CityDestination[];
};
export const cityMap = mapRaw as {
  source: string;
  width: number;
  height: number;
  outline: string;
  municipalities: Municipality[];
};
export const municipalities = new Map(cityMap.municipalities.map((m) => [m.id, m]));
export function compileNetworkConfig(config: NetworkConfig) {
  if (!municipalities.has(config.currentCityId)) throw Error('Cidade de origem inválida');
  const destinations = new Map<string, CityDestination>();
  for (const d of config.destinations) {
    if (!municipalities.has(d.municipalityId) || destinations.has(d.municipalityId))
      throw Error('Município inválido ou duplicado: ' + d.municipalityId);
    const address = new URL(d.url);
    if (address.protocol !== 'https:' || address.username || address.password)
      throw Error('Use uma URL HTTPS válida para a cidade.');
    if (d.preview && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(jpg|jpeg|png|webp)$/i.test(d.preview))
      throw Error('Prévia deve ser um arquivo de imagem local de public/.');
    destinations.set(d.municipalityId, d);
  }
  if (!destinations.get(config.currentCityId)?.enabled) throw Error('Ative a cidade de origem.');
  return { currentCityId: config.currentCityId, destinations };
}
export const network = compileNetworkConfig(raw);
export const isAvailable = (id: string) => network.destinations.get(id)?.enabled === true;
export const normalizeCityName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export const featuredCities = new Set([
  'Alta Floresta',
  'Sinop',
  'Sorriso',
  'Lucas do Rio Verde',
  'Cuiabá',
  'Cáceres',
  'Rondonópolis',
  'Barra do Garças',
]);
export type MapView = { x: number; y: number; width: number; height: number; zoom: number };
export const homeView: MapView = {
  x: 0,
  y: 0,
  width: cityMap.width,
  height: cityMap.height,
  zoom: 1,
};
export function clampView(x: number, y: number, zoom: number): MapView {
  zoom = Math.max(1, Math.min(4, zoom));
  const width = cityMap.width / zoom,
    height = cityMap.height / zoom;
  return {
    x: Math.max(0, Math.min(cityMap.width - width, x)),
    y: Math.max(0, Math.min(cityMap.height - height, y)),
    width,
    height,
    zoom,
  };
}
export function zoomView(view: MapView, zoom: number, center?: [number, number]): MapView {
  const [x, y] = center ?? [view.x + view.width / 2, view.y + view.height / 2];
  const scale = Math.max(1, Math.min(4, zoom));
  return clampView(x - cityMap.width / scale / 2, y - cityMap.height / scale / 2, scale);
}
/** Schematic trip (not a real road route). Current-city preview approaches the destination from a short offset. */
export function tripPath(origin: [number, number], dest: [number, number]) {
  let [x1, y1] = origin;
  const [x2, y2] = dest;
  if (Math.hypot(x2 - x1, y2 - y1) < 1) {
    x1 = Math.max(25, x2 - 105);
    y1 = Math.min(cityMap.height - 30, y2 + 65);
  }
  return `M${x1},${y1} Q${(x1 + x2) / 2 - 30},${(y1 + y2) / 2 - 30} ${x2},${y2}`;
}

export type MunicipalityLabel = {
  municipality: Municipality;
  x: number;
  y: number;
  fontSize: number;
  strokeWidth: number;
  anchor: 'start' | 'end' | 'middle';
  prominent: boolean;
};
/** Fit map text in screen pixels (including zoom and SVG letterboxing), and
 * progressively introduce more labels as space becomes available. */
export function layoutMunicipalityLabels(
  view: MapView,
  pixelWidth: number,
  pixelHeight: number,
  selected: string,
  hovered: string | null,
): MunicipalityLabel[] {
  const scale = Math.min(pixelWidth / view.width, pixelHeight / view.height);
  if (!Number.isFinite(scale) || scale <= 0) return [];
  const compact = pixelWidth < 600;
  const width = view.width * scale,
    height = view.height * scale;
  const visible = cityMap.municipalities.filter((m) => {
    const [x, y] = m.point;
    return x >= view.x && x <= view.x + view.width && y >= view.y && y <= view.y + view.height;
  });
  const priority = (m: Municipality) =>
    m.id === selected
      ? 0
      : isAvailable(m.id)
        ? 1
        : m.id === hovered
          ? 2
          : featuredCities.has(m.name)
            ? 3
            : 4;
  visible.sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name, 'pt-BR'));
  const padX = (pixelWidth - width) / 2,
    padY = (pixelHeight - height) / 2;
  // The map controls and compass sit over the SVG, so reserve their screen rectangles.
  const occupied: Array<{ x: number; y: number; w: number; h: number }> = [
    { x: pixelWidth - 52 - padX, y: 10 - padY, w: 52, h: 140 },
    { x: 0 - padX, y: 0 - padY, w: compact ? 62 : 90, h: compact ? 68 : 95 },
  ];
  // Only the origin carries a pin. Reserve its real screen footprint so
  // nearby destination labels can never overlap the marker.
  const origin = municipalities.get(network.currentCityId)!;
  if (visible.some((m) => m.id === origin.id)) {
    const pinX = (origin.point[0] - view.x) * scale;
    const pinY = (origin.point[1] - view.y) * scale;
    occupied.push({ x: pinX - 12, y: pinY - 33, w: 24, h: 37 });
  }
  const labels: MunicipalityLabel[] = [];
  for (const m of visible) {
    if (priority(m) === 4 && view.zoom < 1.6) continue;
    if (labels.length >= (compact ? 20 : 45)) break;
    const prominent = m.id === selected || isAvailable(m.id) || m.id === hovered;
    const px = prominent ? (compact ? 14 : 16) : compact ? 12 : 13;
    const x = (m.point[0] - view.x) * scale,
      y = (m.point[1] - view.y) * scale;
    const estimatedWidth = Math.max(px * 2.2, m.name.length * px * 0.61);
    const lineHeight = px + 4;
    const hasPin = m.id === network.currentCityId;
    const offset = hasPin ? 17 : 6;
    const candidates: Array<[number, number, MunicipalityLabel['anchor']]> = [
      [x + offset, y - 3, 'start'],
      [x - offset - estimatedWidth, y - 3, 'end'],
      [x - estimatedWidth / 2, y + (hasPin ? 20 : 14), 'middle'],
      [x - estimatedWidth / 2, y - (hasPin ? 38 : 15), 'middle'],
    ];
    // Active destinations must stay identifiable on compact maps, even if
    // another city's marker occupies all of the closest label positions.
    if (isAvailable(m.id)) {
      candidates.push(
        [x - estimatedWidth / 2, y - 42, 'middle'],
        [x - estimatedWidth / 2, y + 42, 'middle'],
        [x + offset, y - 24, 'start'],
        [x - offset - estimatedWidth, y - 24, 'end'],
      );
    }
    for (const [left, baseline, anchor] of candidates) {
      const rect = { x: left - 2, y: baseline - px - 2, w: estimatedWidth + 4, h: lineHeight };
      if (
        rect.x < 1 ||
        rect.y < 1 ||
        rect.x + rect.w > width - 1 ||
        rect.y + rect.h > height - 1 ||
        occupied.some(
          (o) =>
            rect.x < o.x + o.w + 2 &&
            rect.x + rect.w + 2 > o.x &&
            rect.y < o.y + o.h + 2 &&
            rect.y + rect.h + 2 > o.y,
        )
      )
        continue;
      occupied.push(rect);
      labels.push({
        municipality: m,
        x:
          view.x +
          (left +
            (anchor === 'end' ? estimatedWidth : anchor === 'middle' ? estimatedWidth / 2 : 0)) /
            scale,
        y: view.y + baseline / scale,
        fontSize: px / scale,
        strokeWidth: (prominent ? 3 : 2.6) / scale,
        anchor,
        prominent,
      });
      break;
    }
  }
  return labels;
}
