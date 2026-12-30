import raw from '../../config/express-dev.json' with { type: 'json' };

export type EducationSlide = { text: string; subtitle: string; color: string };
export type EducationBillboard = {
  id: string;
  enabled: boolean;
  offsetX: number;
  offsetZ: number;
  rotationDeg: number;
  intervalSeconds: number;
  slides: EducationSlide[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function invalid(field: string): never {
  throw new Error('config/express-dev.json: educationBillboard.' + field + ' inválido.');
}

/** Only the local experimental module imports this configuration. */
export function compileExpressConfig(value: unknown): { educationBillboard: EducationBillboard } {
  if (!isRecord(value) || !isRecord(value.educationBillboard)) return invalid('configuração');
  const b = value.educationBillboard;
  if (typeof b.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.id)) return invalid('id');
  if (typeof b.enabled !== 'boolean') return invalid('enabled');
  if (!finite(b.offsetX)) return invalid('offsetX');
  if (!finite(b.offsetZ)) return invalid('offsetZ');
  if (!finite(b.rotationDeg) || Math.abs(b.rotationDeg) > 360) return invalid('rotationDeg');
  if (!finite(b.intervalSeconds) || b.intervalSeconds < 1 || b.intervalSeconds > 300)
    return invalid('intervalSeconds (1–300)');
  if (!Array.isArray(b.slides) || (b.enabled && !b.slides.length)) return invalid('slides');
  const slides = b.slides.map((slide: unknown, index): EducationSlide => {
    const field = 'slides[' + index + ']';
    if (!isRecord(slide)) return invalid(field);
    if (typeof slide.text !== 'string' || !slide.text.trim()) return invalid(field + '.text');
    if (slide.subtitle !== undefined && typeof slide.subtitle !== 'string')
      return invalid(field + '.subtitle');
    if (
      slide.color !== undefined &&
      (typeof slide.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(slide.color))
    )
      return invalid(field + '.color');
    return {
      text: slide.text.trim(),
      subtitle: slide.subtitle ?? '',
      color: slide.color ?? '#245747',
    };
  });
  return {
    educationBillboard: {
      id: b.id,
      enabled: b.enabled,
      offsetX: b.offsetX,
      offsetZ: b.offsetZ,
      rotationDeg: b.rotationDeg,
      intervalSeconds: b.intervalSeconds,
      slides,
    },
  };
}

export const expressConfig = compileExpressConfig(raw);

export function educationSlideIndex(seconds: number, settings: EducationBillboard): number {
  if (!settings.enabled || !settings.slides.length) return -1;
  return Math.floor(Math.max(0, seconds) / settings.intervalSeconds) % settings.slides.length;
}
