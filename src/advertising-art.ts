import type { CompanyInput } from './city-config';

type Brand = Pick<CompanyInput, 'name' | 'color' | 'logo' | 'adBrand'>;
type Rect = { x: number; y: number; w: number; h: number };
type Mark = NonNullable<NonNullable<Brand['adBrand']>['mark']>;

export function adImagePath(company: Brand) {
  // The catalog logo is never modified; a campaign can have its own artwork.
  return company.adBrand
    ? company.adBrand.mark
      ? company.adBrand.mark.src || company.logo
      : undefined
    : company.logo;
}

export function whiteContrast(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return 0;
  const channels = [1, 3, 5].map((i) => {
    const s = parseInt(color.slice(i, i + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2] + 0.05);
}

export function adTextColor(company: Brand) {
  const color = company.adBrand?.color || company.color;
  // Large, distant 3D objects benefit from a stronger threshold than the
  // ordinary WCAG large-text minimum.
  return whiteContrast(color) >= 5 ? color : '#24332d';
}

export function containArtwork(width: number, height: number, area: Rect): Rect {
  const scale = Math.min(area.w / width, area.h / height);
  const w = width * scale;
  const h = height * scale;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

const fontFamily = (font: Brand['adBrand']) =>
  font?.font === 'serif' ? 'Georgia, Times New Roman, serif' : 'Arial, Helvetica, sans-serif';
function setFont(ctx: CanvasRenderingContext2D, size: number, brand: Brand['adBrand']) {
  ctx.font =
    (brand?.font === 'italic' ? 'italic ' : '') + 'bold ' + size + 'px ' + fontFamily(brand);
}

function usableCrop(img: HTMLImageElement, mark?: Mark) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const crop = mark?.crop;
  // A wrong crop never creates a blank ad: fall back to the full image.
  if (crop && crop[0] + crop[2] <= width && crop[1] + crop[3] <= height) return crop;
  return [0, 0, width, height] as const;
}

/** Draw on the white billboard or fabric. Both formats get their own layout. */
export function drawCompanyAd(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  company: Brand,
  image?: HTMLImageElement,
) {
  const banner = width / height > 3.5;
  const padX = width * 0.035;
  const padY = height * (banner ? 0.09 : 0.07);
  const area = { x: padX, y: padY, w: width - 2 * padX, h: height - 2 * padY };
  const brand = company.adBrand;
  const crop = image ? usableCrop(image, brand?.mark) : undefined;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // An already-horizontal logotype (e.g. Decor Colors) is better preserved.
  // Square or tall logos always get the company name alongside the mark.
  if (!brand && image && crop && crop[2] / crop[3] >= 2.5) {
    const logoArea = banner ? { ...area, y: height * 0.045, h: height * 0.91 } : area;
    const fit = containArtwork(crop[2], crop[3], logoArea);
    ctx.drawImage(image, crop[0], crop[1], crop[2], crop[3], fit.x, fit.y, fit.w, fit.h);
    ctx.restore();
    return;
  }

  const name = brand?.wordmark || company.name;
  const showMark = !!image && !!crop;
  const diameter = showMark ? Math.min(area.h * 0.88, area.w * (banner ? 0.2 : 0.25)) : 0;
  const gap = showMark ? Math.max(12, height * 0.07) : 0;
  const maxTextWidth = area.w - diameter - gap - 8;
  setFont(ctx, 100, brand);
  const probe = ctx.measureText(name);
  let size = Math.min(
    height * (banner ? 0.75 : 0.63),
    (100 * maxTextWidth) / Math.max(1, probe.width),
  );
  // Include italic overhang and platform font differences, without stretching glyphs.
  setFont(ctx, size, brand);
  let metrics = ctx.measureText(name);
  while (metrics.width > maxTextWidth && size > 1) {
    setFont(ctx, --size, brand);
    metrics = ctx.measureText(name);
  }
  const rowWidth = diameter + gap + metrics.width;
  const left = (width - rowWidth) / 2;
  if (image && crop && showMark) {
    const markBox = { x: left, y: (height - diameter) / 2, w: diameter, h: diameter };
    const fit = containArtwork(crop[2], crop[3], markBox);
    if (brand?.mark?.circle) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(left + diameter / 2, height / 2, diameter / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, crop[0], crop[1], crop[2], crop[3], fit.x, fit.y, fit.w, fit.h);
      ctx.restore();
    } else ctx.drawImage(image, crop[0], crop[1], crop[2], crop[3], fit.x, fit.y, fit.w, fit.h);
  }
  ctx.fillStyle = adTextColor(company);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const ascent = metrics.actualBoundingBoxAscent || size * 0.73;
  const descent = metrics.actualBoundingBoxDescent || 0;
  ctx.fillText(name, left + diameter + gap, height / 2 + (ascent - descent) / 2);
  ctx.restore();
}
