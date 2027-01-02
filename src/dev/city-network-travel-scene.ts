/** Original flat-shaded road scenery. The roadway is a perspective illustration,
 * not a simulation of a particular highway. All art is drawn locally, no downloads. */
type Context = CanvasRenderingContext2D;
type Point = [number, number];
function poly(ctx: Context, points: Point[], fill: string) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function ellipse(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function rect(
  ctx: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}
function tree(ctx: Context, x: number, y: number, s: number, seed: number) {
  ellipse(ctx, x, y, s * 0.37, s * 0.1, "#384d2a55");
  ctx.fillStyle = "#765139";
  ctx.fillRect(x - s * 0.055, y - s * 0.83, s * 0.11, s * 0.83);
  const top = seed % 2 === 0 ? "#28714e" : "#3b7852";
  ellipse(ctx, x - s * 0.2, y - s * 0.73, s * 0.28, s * 0.27, "#235c43");
  ellipse(ctx, x + s * 0.19, y - s * 0.77, s * 0.32, s * 0.28, "#2d6b47");
  ellipse(ctx, x, y - s * 0.99, s * 0.33, s * 0.34, top);
  ellipse(ctx, x - s * 0.13, y - s * 1.05, s * 0.19, s * 0.18, "#62a364");
}
function cloud(ctx: Context, x: number, y: number, s: number) {
  ctx.globalAlpha = 0.82;
  ellipse(ctx, x, y, s * 0.72, s * 0.22, "#fff8df");
  ellipse(ctx, x - s * 0.26, y - s * 0.12, s * 0.29, s * 0.28, "#fff8df");
  ellipse(ctx, x + s * 0.13, y - s * 0.2, s * 0.33, s * 0.34, "#fff8df");
  ellipse(ctx, x + s * 0.43, y - s * 0.05, s * 0.33, s * 0.24, "#fff8df");
  ctx.globalAlpha = 1;
}
function car(ctx: Context, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 12) * s * 0.009);
  ctx.scale(s, s);
  ellipse(ctx, 0, 0.11, 0.59, 0.15, "#171c1a66");
  rect(ctx, -0.49, -0.04, 0.17, 0.27, 0.05, "#243332");
  rect(ctx, 0.32, -0.04, 0.17, 0.27, 0.05, "#243332");
  poly(
    ctx,
    [
      [-0.49, -0.54],
      [-0.34, -0.93],
      [0.32, -0.93],
      [0.49, -0.54],
    ],
    "#bd743b",
  );
  rect(ctx, -0.39, -0.94, 0.78, 0.48, 0.12, "#edba61");
  poly(
    ctx,
    [
      [-0.26, -0.85],
      [0.26, -0.85],
      [0.35, -0.58],
      [-0.35, -0.58],
    ],
    "#344b54",
  );
  poly(
    ctx,
    [
      [-0.22, -0.82],
      [0.18, -0.82],
      [0.1, -0.74],
      [-0.27, -0.74],
    ],
    "#88b9bc",
  );
  rect(ctx, -0.54, -0.54, 1.08, 0.64, 0.13, "#e2a64e");
  rect(ctx, -0.49, -0.34, 0.98, 0.25, 0.045, "#cf853b");
  rect(ctx, -0.48, -0.32, 0.23, 0.14, 0.04, "#a63e3d");
  rect(ctx, 0.25, -0.32, 0.23, 0.14, 0.04, "#a63e3d");
  rect(ctx, -0.46, -0.3, 0.19, 0.045, 0.02, "#f8b46c");
  rect(ctx, 0.27, -0.3, 0.19, 0.045, 0.02, "#f8b46c");
  rect(ctx, -0.15, -0.15, 0.3, 0.1, 0.024, "#f6e8b8");
  rect(ctx, -0.49, 0.015, 0.98, 0.075, 0.035, "#4f5951");
  ctx.restore();
}

export function drawRoadTrip(
  ctx: Context,
  width: number,
  height: number,
  t: number,
  arrival: number,
  destination: string,
) {
  const w = width,
    h = height;
  if (w < 2 || h < 2) return;
  const horizon = h * 0.46,
    bottom = h - horizon,
    unit = Math.min(w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#79b3bf");
  sky.addColorStop(0.65, "#c4dfd2");
  sky.addColorStop(1, "#f5dfaa");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ellipse(ctx, w * 0.75, h * 0.22, unit * 0.075, unit * 0.075, "#f8e3aa");
  for (let i = 0; i < 5; i++) {
    const px =
      ((((i * 0.27 * w + w * 0.16 - t * 2.5) % (w * 1.4)) + w * 1.4) %
        (w * 1.4)) -
      w * 0.1;
    cloud(
      ctx,
      px,
      h * (0.13 + (i % 3) * 0.08),
      unit * (0.055 + (i % 2) * 0.04),
    );
  }
  // Rolling layers and warm ground recall a rural Mato Grosso landscape.
  for (let k = 0; k < 3; k++) {
    const points: Point[] = [[0, horizon + 20]];
    for (let i = 0; i <= 48; i++) {
      const p = i / 48;
      const v =
        Math.sin(p * 9 + k * 2 + t * 0.09) * 0.024 +
        Math.sin(p * 19 + k) * 0.012;
      points.push([p * w, horizon - h * (0.09 - k * 0.028 + v)]);
    }
    points.push([w, horizon + 30], [0, horizon + 30]);
    poly(ctx, points, ["#87ae94", "#679975", "#527e59"][k]);
  }
  ctx.fillStyle = "#98b46b";
  ctx.fillRect(0, horizon, w, bottom);
  const roadCenter = (q: number) =>
    w * 0.5 + Math.sin(t * 0.64 + (1 - q) * 1.7) * w * 0.075 * (1 - q);
  const roadHalf = (q: number) => w * (0.014 + q * 0.4);
  const project = (q: number, side: number, offset: number = 0): Point => [
    roadCenter(q) + side * (roadHalf(q) + offset * q * w),
    horizon + q * bottom,
  ];
  const strip = (extra: number, color: string) => {
    const pts: Point[] = [];
    for (let i = 0; i <= 36; i++) {
      const q = i / 36;
      pts.push(project(q, -1, extra));
    }
    for (let i = 36; i >= 0; i--) {
      const q = i / 36;
      pts.push(project(q, 1, extra));
    }
    poly(ctx, pts, color);
  };
  // Fields, rows, roadside shoulders and dark asphalt.
  for (let i = 0; i < 9; i++) {
    const q = (((i / 9 + t * 0.2) % 1) + 1) % 1;
    const v = q * q * q;
    for (const side of [-1, 1]) {
      const a = project(v, side, 0.018),
        b = project(Math.min(1, v + 0.025 + 0.06 * v), side, 0.02);
      poly(
        ctx,
        [
          a,
          [side < 0 ? 0 : w, a[1] + v * bottom * 0.13],
          [side < 0 ? 0 : w, b[1] + v * bottom * 0.13],
          b,
        ],
        i % 2 ? "#86a965" : "#b2c57b",
      );
    }
  }
  strip(0.055, "#bd8659");
  strip(0.025, "#d5ad75");
  strip(0, "#414e51");
  // Road edges and an animated double-direction centerline.
  function lineAt(
    offset: number,
    color: string,
    halfWidth: number,
    q0 = 0,
    q1 = 1,
  ) {
    const pts: Point[] = [];
    const count = 30;
    for (let i = 0; i <= count; i++) {
      const q = q0 + ((q1 - q0) * i) / count;
      pts.push([
        roadCenter(q) + roadHalf(q) * offset - halfWidth * q * w,
        horizon + q * bottom,
      ]);
    }
    for (let i = count; i >= 0; i--) {
      const q = q0 + ((q1 - q0) * i) / count;
      pts.push([
        roadCenter(q) + roadHalf(q) * offset + halfWidth * q * w,
        horizon + q * bottom,
      ]);
    }
    poly(ctx, pts, color);
  }
  lineAt(-0.94, "#f1e6c1", 0.0022);
  lineAt(0.94, "#f1e6c1", 0.0022);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12 + t * 0.3) % 1,
      b = Math.min(1, a + 0.038);
    lineAt(0, "#f3d477", 0.004, a * a * a, b * b * b);
  }
  // Small skyline begins to emerge in the last stretch.
  if (arrival > 0) {
    ctx.globalAlpha = arrival;
    for (let i = 0; i < 9; i++) {
      const bx = w * 0.5 + (i - 4) * unit * 0.037,
        bw = unit * 0.037,
        bh = unit * (0.026 + (i % 3) * 0.017);
      ctx.fillStyle = ["#d3c7a3", "#e7d8bb", "#a9b9a5"][i % 3];
      ctx.fillRect(bx - bw / 2, horizon - bh, bw, bh);
      poly(
        ctx,
        [
          [bx - bw * 0.6, horizon - bh],
          [bx, horizon - bh - bw * 0.4],
          [bx + bw * 0.6, horizon - bh],
        ],
        "#945f49",
      );
    }
    ctx.globalAlpha = 1;
  }
  // Trees and delineator posts travel from horizon to viewer, far to near.
  const scenery = Array.from({ length: 18 }, (_, i) => ({
    i,
    q: ((i / 18 + t * 0.18) % 1) ** 2.6,
  })).sort((a, b) => a.q - b.q);
  for (const { i, q } of scenery) {
    for (const side of [-1, 1]) {
      const [x, y] = project(q, side, 0.12 + (i % 3) * 0.024);
      const s = unit * (0.02 + q * 0.25);
      if (i % 2 === 0) tree(ctx, x, y, s, i + (side > 0 ? 1 : 0));
      else {
        const [px, py] = project(q, side, 0.018);
        const ph = unit * (0.006 + q * 0.052),
          pw = Math.max(1, ph * 0.13);
        ctx.fillStyle = "#f6efdd";
        ctx.fillRect(px - pw / 2, py - ph, pw, ph);
        ctx.fillStyle = "#774838";
        ctx.fillRect(px - pw / 2, py - ph, pw, ph * 0.3);
      }
    }
  }
  // Roadside destination sign grows into view shortly before the postcard.
  if (t > 2.4) {
    const q = Math.min(0.73, 0.12 + (t - 2.4) * 0.36);
    const [px, py] = project(q, 1, 0.03);
    const signW = Math.min(w * 0.39, unit * (0.11 + q * 0.22)),
      signH = signW * 0.42;
    const sx = Math.min(w - signW - 8, px - signW * 0.37),
      sy = py - signH - unit * (0.025 + q * 0.07);
    ctx.fillStyle = "#796e59";
    ctx.fillRect(
      sx + signW * 0.15,
      sy + signH,
      Math.max(2, signW * 0.025),
      py - sy - signH,
    );
    ctx.fillRect(
      sx + signW * 0.82,
      sy + signH,
      Math.max(2, signW * 0.025),
      py - sy - signH,
    );
    rect(ctx, sx, sy, signW, signH, signH * 0.11, "#f7edcd");
    rect(ctx, sx + 2, sy + 2, signW - 4, signH - 4, signH * 0.09, "#35694c");
    ctx.fillStyle = "#fff4d6";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 " + Math.max(8, signH * 0.28) + "px Arial, sans-serif";
    ctx.fillText(destination, sx + signW / 2, sy + signH * 0.38, signW * 0.87);
    ctx.font = "700 " + Math.max(8, signH * 0.29) + "px Arial, sans-serif";
    ctx.fillText("↑", sx + signW / 2, sy + signH * 0.75);
  }
  const carQ = 0.68,
    carX = roadCenter(carQ) + roadHalf(carQ) * 0.42;
  car(ctx, carX, horizon + carQ * bottom, unit * (w < 600 ? 0.235 : 0.19), t);
}
