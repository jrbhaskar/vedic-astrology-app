import type { HandLineObservations, Point3D } from './samudrika';

export type LineConfidenceLevel = 'STRONG' | 'MODERATE' | 'FAINT';

export interface DetectedPalmLine {
  key: keyof HandLineObservations;
  name: string;
  sanskrit: string;
  color: string;
  points: { x: number; y: number }[]; // normalized image coords (0..1)
  confidence: number; // 0..100 honest relative contrast score
  level: LineConfidenceLevel;
  autoValue: string;
  summary: string;
}

export interface PalmLineDetectionResult {
  lines: DetectedPalmLine[];
  suggestedObservations: HandLineObservations;
  overallClarity: number; // 0..100
  creaseMapDataUrl: string; // grayscale normalized crease map preview for transparency
  note: string;
}

const GRID = 200;

interface Vec2 {
  x: number;
  y: number;
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Smooth 3x3 Gaussian blur on GRID x GRID array */
function gaussianBlur3x3(src: Float32Array, size: number): Float32Array {
  const dst = new Float32Array(src.length);
  for (let y = 0; y < size; y++) {
    const y0 = Math.max(0, y - 1);
    const y2 = Math.min(size - 1, y + 1);
    for (let x = 0; x < size; x++) {
      const x0 = Math.max(0, x - 1);
      const x2 = Math.min(size - 1, x + 1);
      const sum =
        src[y0 * size + x0] + 2 * src[y0 * size + x] + src[y0 * size + x2] +
        2 * src[y * size + x0] + 4 * src[y * size + x] + 2 * src[y * size + x2] +
        src[y2 * size + x0] + 2 * src[y2 * size + x] + src[y2 * size + x2];
      dst[y * size + x] = sum / 16;
    }
  }
  return dst;
}

/** Fast local box mean using integral image */
function localMean(src: Float32Array, size: number, radius: number): Float32Array {
  const stride = size + 1;
  const ii = new Float64Array(stride * stride);
  for (let y = 0; y < size; y++) {
    let rowSum = 0;
    for (let x = 0; x < size; x++) {
      rowSum += src[y * size + x];
      ii[(y + 1) * stride + (x + 1)] = ii[y * stride + (x + 1)] + rowSum;
    }
  }
  const out = new Float32Array(src.length);
  for (let y = 0; y < size; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(size - 1, y + radius);
    for (let x = 0; x < size; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(size - 1, x + radius);
      const area = (y2 - y1 + 1) * (x2 - x1 + 1);
      const sum =
        ii[(y2 + 1) * stride + (x2 + 1)] -
        ii[y1 * stride + (x2 + 1)] -
        ii[(y2 + 1) * stride + x1] +
        ii[y1 * stride + x1];
      out[y * size + x] = sum / area;
    }
  }
  return out;
}

/** Compute oriented dark-valley score (positive where pixel is darker than neighbors on both sides) */
function computeCreaseMap(gray: Float32Array, size: number): { crease: Float32Array; p50: number; p92: number } {
  const smooth = gaussianBlur3x3(gray, size);
  const bg = localMean(smooth, size, 10);
  const raw = new Float32Array(size * size);

  const offsets: [number, number][] = [
    [0, 3], // horizontal crease (sample above/below)
    [3, 0], // vertical crease (sample left/right)
    [2, 2], // -45° crease
    [2, -2], // +45° crease
  ];

  const positiveVals: number[] = [];

  for (let y = 4; y < size - 4; y++) {
    for (let x = 4; x < size - 4; x++) {
      const idx = y * size + x;
      const center = smooth[idx];
      // Multi-scale local black-hat difference (darker than local skin = positive)
      const blackHat = Math.max(0, bg[idx] - center);

      // Strongest thin-valley score across 4 orientations
      let maxValley = 0;
      for (const [dx, dy] of offsets) {
        const a = smooth[(y - dy) * size + (x - dx)];
        const b = smooth[(y + dy) * size + (x + dx)];
        // Valley requires BOTH sides lighter than center (suppresses broad shadow edges!)
        const v = Math.min(a - center, b - center);
        if (v > maxValley) maxValley = v;
      }

      // Suppress outer frame margins where hand contour shadows dominate
      const u = x / size;
      const v = y / size;
      const edgeMask =
        u < 0.04 || u > 0.96 || v < 0.05 || v > 0.95 ? 0.15 : 1.0;

      const score = edgeMask * (0.55 * blackHat + 1.15 * Math.max(0, maxValley));
      raw[idx] = score;
      if (score > 0.5) positiveVals.push(score);
    }
  }

  positiveVals.sort((a, b) => a - b);
  const p50 = positiveVals.length ? positiveVals[Math.floor(positiveVals.length * 0.5)] : 2.0;
  const p92 = positiveVals.length ? positiveVals[Math.floor(positiveVals.length * 0.92)] : 10.0;

  // Slightly blur the crease map so DP finds stable continuous lines even across tiny skin breaks
  return { crease: gaussianBlur3x3(raw, size), p50, p92 };
}

/** Dynamic programming across columns (left->right) inside vertical band [vMin..vMax] */
function traceHorizontalDP(
  scoreMap: Float32Array,
  size: number,
  xStart: number,
  xEnd: number,
  yMinFn: (x: number) => number,
  yMaxFn: (x: number) => number,
  slopePenalty = 1.6,
  priorCenterFn?: (x: number) => number,
  priorWeight = 0.04,
): { path: { x: number; y: number }[]; meanScore: number } {
  const cols = xEnd - xStart + 1;
  const dp = new Float32Array(cols * size);
  const prev = new Int16Array(cols * size);
  dp.fill(-1e9);
  prev.fill(-1);

  for (let c = 0; c < cols; c++) {
    const x = xStart + c;
    const yLo = Math.max(4, Math.floor(yMinFn(x)));
    const yHi = Math.min(size - 5, Math.ceil(yMaxFn(x)));

    for (let y = yLo; y <= yHi; y++) {
      const prior = priorCenterFn ? -priorWeight * Math.abs(y - priorCenterFn(x)) : 0;
      const val = scoreMap[y * size + x] + prior;
      if (c === 0) {
        dp[c * size + y] = val;
        continue;
      }
      let bestPrev = -1e9;
      let bestY = y;
      for (let dy = -3; dy <= 3; dy++) {
        const py = y + dy;
        if (py < 4 || py >= size - 4) continue;
        const cand = dp[(c - 1) * size + py] - slopePenalty * (dy * dy);
        if (cand > bestPrev) {
          bestPrev = cand;
          bestY = py;
        }
      }
      if (bestPrev > -1e8) {
        dp[c * size + y] = bestPrev + val;
        prev[c * size + y] = bestY;
      }
    }
  }

  // Pick best end pixel
  let endY = Math.floor((yMinFn(xEnd) + yMaxFn(xEnd)) / 2);
  let bestEnd = -1e9;
  for (let y = Math.max(4, Math.floor(yMinFn(xEnd))); y <= Math.min(size - 5, Math.ceil(yMaxFn(xEnd))); y++) {
    const v = dp[(cols - 1) * size + y];
    if (v > bestEnd) {
      bestEnd = v;
      endY = y;
    }
  }

  const rawPath: { x: number; y: number }[] = [];
  let cy = endY;
  let scoreSum = 0;
  for (let c = cols - 1; c >= 0; c--) {
    const x = xStart + c;
    rawPath.push({ x, y: cy });
    scoreSum += scoreMap[cy * size + x];
    const p = prev[c * size + cy];
    if (p >= 0) cy = p;
  }
  rawPath.reverse();
  return { path: smoothPolyline(rawPath), meanScore: scoreSum / Math.max(1, rawPath.length) };
}

/** Dynamic programming across rows (top->bottom) inside horizontal band [xMin..xMax] */
function traceVerticalDP(
  scoreMap: Float32Array,
  size: number,
  yStart: number,
  yEnd: number,
  xMinFn: (y: number) => number,
  xMaxFn: (y: number) => number,
  slopePenalty = 1.6,
  priorCenterFn?: (y: number) => number,
  priorWeight = 0.05,
): { path: { x: number; y: number }[]; meanScore: number } {
  const rows = yEnd - yStart + 1;
  const dp = new Float32Array(rows * size);
  const prev = new Int16Array(rows * size);
  dp.fill(-1e9);
  prev.fill(-1);

  for (let r = 0; r < rows; r++) {
    const y = yStart + r;
    const xLo = Math.max(4, Math.floor(xMinFn(y)));
    const xHi = Math.min(size - 5, Math.ceil(xMaxFn(y)));

    for (let x = xLo; x <= xHi; x++) {
      const prior = priorCenterFn ? -priorWeight * Math.abs(x - priorCenterFn(y)) : 0;
      const val = scoreMap[y * size + x] + prior;
      if (r === 0) {
        dp[r * size + x] = val;
        continue;
      }
      let bestPrev = -1e9;
      let bestX = x;
      for (let dx = -3; dx <= 3; dx++) {
        const px = x + dx;
        if (px < 4 || px >= size - 4) continue;
        const cand = dp[(r - 1) * size + px] - slopePenalty * (dx * dx);
        if (cand > bestPrev) {
          bestPrev = cand;
          bestX = px;
        }
      }
      if (bestPrev > -1e8) {
        dp[r * size + x] = bestPrev + val;
        prev[r * size + x] = bestX;
      }
    }
  }

  let endX = Math.floor((xMinFn(yEnd) + xMaxFn(yEnd)) / 2);
  let bestEnd = -1e9;
  for (let x = Math.max(4, Math.floor(xMinFn(yEnd))); x <= Math.min(size - 5, Math.ceil(xMaxFn(yEnd))); x++) {
    const v = dp[(rows - 1) * size + x];
    if (v > bestEnd) {
      bestEnd = v;
      endX = x;
    }
  }

  const rawPath: { x: number; y: number }[] = [];
  let cx = endX;
  let scoreSum = 0;
  for (let r = rows - 1; r >= 0; r--) {
    const y = yStart + r;
    rawPath.push({ x: cx, y });
    scoreSum += scoreMap[y * size + cx];
    const p = prev[r * size + cx];
    if (p >= 0) cx = p;
  }
  rawPath.reverse();
  return { path: smoothPolyline(rawPath), meanScore: scoreSum / Math.max(1, rawPath.length) };
}

function smoothPolyline(pts: { x: number; y: number }[], window = 4): { x: number; y: number }[] {
  if (pts.length <= window * 2) return pts;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const lo = Math.max(0, i - window);
    const hi = Math.min(pts.length - 1, i + window);
    let sx = 0;
    let sy = 0;
    const n = hi - lo + 1;
    for (let j = lo; j <= hi; j++) {
      sx += pts[j].x;
      sy += pts[j].y;
    }
    out.push({ x: sx / n, y: sy / n });
  }
  return out;
}

/** Suppress pixels near an already-detected line so subsequent lines don't collapse onto it */
function suppressAroundPath(scoreMap: Float32Array, size: number, path: { x: number; y: number }[], radius = 9, factor = 0.08) {
  for (const pt of path) {
    const cx = Math.round(pt.x);
    const cy = Math.round(pt.y);
    for (let dy = -radius; dy <= radius; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= size) continue;
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= size) continue;
        if (dx * dx + dy * dy <= radius * radius) {
          scoreMap[y * size + x] *= factor;
        }
      }
    }
  }
}

function scoreToConfidence(meanScore: number, p50: number, p92: number): { confidence: number; level: LineConfidenceLevel } {
  const denom = Math.max(1.5, p92 - p50 * 0.4);
  const raw = ((meanScore - p50 * 0.55) / denom) * 85 + 22;
  const confidence = Math.round(Math.max(15, Math.min(92, raw)));
  const level: LineConfidenceLevel = confidence >= 64 ? 'STRONG' : confidence >= 42 ? 'MODERATE' : 'FAINT';
  return { confidence, level };
}

/** Render a transparent grayscale crease preview canvas URL so users can inspect what was detected */
function renderCreaseMapDataUrl(crease: Float32Array, size: number, p92: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imgData = ctx.createImageData(size, size);
  const scale = 255 / Math.max(4, p92 * 1.4);
  for (let i = 0; i < crease.length; i++) {
    const v = Math.max(0, Math.min(255, Math.round(crease[i] * scale)));
    imgData.data[i * 4] = Math.min(255, Math.round(v * 0.4 + 20));
    imgData.data[i * 4 + 1] = Math.min(255, Math.round(v * 0.9 + 18));
    imgData.data[i * 4 + 2] = Math.min(255, Math.round(v * 0.7 + 25));
    imgData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Automatically detect the four major palm lines (Heart, Head, Life, Fate) in-browser
 * using MediaPipe's palm coordinate frame + multi-scale dark-crease valley filtering +
 * smoothness-regularized dynamic programming.
 */
export function detectPalmLines(
  img: HTMLImageElement,
  landmarks: Point3D[],
): PalmLineDetectionResult {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  // Draw original image onto offscreen canvas to read pixels
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = iw;
  srcCanvas.height = ih;
  const sCtx = srcCanvas.getContext('2d');
  if (!sCtx) {
    throw new Error('Could not initialize offscreen canvas for palm line tracing.');
  }
  sCtx.drawImage(img, 0, 0, iw, ih);
  const srcPixels = sCtx.getImageData(0, 0, iw, ih).data;

  // Build normalized orthonormal palm basis (works for left or right hand, any rotation!)
  // u = 0 is radial (index/thumb side), u = 1 is ulnar (pinky side)
  // v = 0 is knuckle line (top of palm), v = 1 is wrist (bottom of palm)
  const pWrist: Vec2 = { x: landmarks[0].x * iw, y: landmarks[0].y * ih };
  const pIndex: Vec2 = { x: landmarks[5].x * iw, y: landmarks[5].y * ih };
  const pPinky: Vec2 = { x: landmarks[17].x * iw, y: landmarks[17].y * ih };
  const midKnuckle: Vec2 = { x: (pIndex.x + pPinky.x) * 0.5, y: (pIndex.y + pPinky.y) * 0.5 };

  const palmH = Math.max(10, dist(midKnuckle, pWrist));
  const palmW = Math.max(10, dist(pIndex, pPinky));

  // yAxis points from knuckle line -> wrist
  const yAxis: Vec2 = { x: (pWrist.x - midKnuckle.x) / palmH, y: (pWrist.y - midKnuckle.y) / palmH };
  // Construct xAxis perpendicular to yAxis pointing from index -> pinky
  let xAxis: Vec2 = { x: -yAxis.y, y: yAxis.x };
  const rawAcross: Vec2 = { x: pPinky.x - pIndex.x, y: pPinky.y - pIndex.y };
  if (xAxis.x * rawAcross.x + xAxis.y * rawAcross.y < 0) {
    xAxis = { x: -xAxis.x, y: -xAxis.y };
  }

  // Span slightly wider than knuckle span so edge lines are captured cleanly
  const halfSpanX = palmW * 0.62;
  const startY = -palmH * 0.04;
  const endY = palmH * 1.02;

  const uvToImg = (u: number, v: number): Vec2 => {
    const lx = (u - 0.5) * 2 * halfSpanX;
    const ly = startY + v * (endY - startY);
    return {
      x: midKnuckle.x + xAxis.x * lx + yAxis.x * ly,
      y: midKnuckle.y + xAxis.y * lx + yAxis.y * ly,
    };
  };

  // Sample palm patch into GRID x GRID grayscale array using bilinear interpolation
  const gray = new Float32Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy++) {
    const v = gy / (GRID - 1);
    for (let gx = 0; gx < GRID; gx++) {
      const u = gx / (GRID - 1);
      const pt = uvToImg(u, v);
      const ix = Math.max(0, Math.min(iw - 1, Math.round(pt.x)));
      const iy = Math.max(0, Math.min(ih - 1, Math.round(pt.y)));
      const off = (iy * iw + ix) * 4;
      gray[gy * GRID + gx] = 0.299 * srcPixels[off] + 0.587 * srcPixels[off + 1] + 0.114 * srcPixels[off + 2];
    }
  }

  const { crease, p50, p92 } = computeCreaseMap(gray, GRID);
  const creaseMapDataUrl = renderCreaseMapDataUrl(crease, GRID, p92);

  // Clone map for sequential line extraction (prevents double-claiming same dark crease)
  const workMap = new Float32Array(crease);

  // 1. HEART LINE (Hriday Rekha): sweeps across upper palm from ulnar edge -> index/middle
  const heartRes = traceHorizontalDP(
    workMap,
    GRID,
    Math.round(GRID * 0.14),
    Math.round(GRID * 0.94),
    (x) => {
      const t = (x / GRID - 0.14) / 0.8; // 0 radial -> 1 ulnar
      return GRID * (0.10 + 0.11 * t);
    },
    (x) => {
      const t = (x / GRID - 0.14) / 0.8;
      return GRID * (0.31 + 0.13 * t);
    },
    2.2,
    (x) => {
      const t = (x / GRID - 0.14) / 0.8;
      return GRID * (0.19 + 0.13 * t);
    },
    0.07,
  );
  const heartConf = scoreToConfidence(heartRes.meanScore, p50, p92);
  suppressAroundPath(workMap, GRID, heartRes.path, 10, 0.05);

  // 2. HEAD LINE (Mastishka Rekha): sweeps across mid palm from radial edge -> ulnar side
  const headRes = traceHorizontalDP(
    workMap,
    GRID,
    Math.round(GRID * 0.08),
    Math.round(GRID * 0.88),
    (x) => {
      const t = (x / GRID - 0.08) / 0.8;
      return GRID * (0.27 + 0.11 * t);
    },
    (x) => {
      const t = (x / GRID - 0.08) / 0.8;
      return GRID * (0.48 + 0.24 * t);
    },
    1.8,
    (x) => {
      const t = (x / GRID - 0.08) / 0.8;
      return GRID * (0.37 + 0.16 * t);
    },
    0.05,
  );
  const headConf = scoreToConfidence(headRes.meanScore, p50, p92);
  // Suppress Head Line except near its radial entry where Life Line often joins
  suppressAroundPath(workMap, GRID, headRes.path.slice(18), 9, 0.08);

  // 3. LIFE LINE (Jeevan Rekha): curved arc wrapping the Venus/thumb mound down toward wrist center
  const lifeRes = traceVerticalDP(
    workMap,
    GRID,
    Math.round(GRID * 0.30),
    Math.round(GRID * 0.91),
    (y) => {
      const t = (y / GRID - 0.30) / 0.61;
      return GRID * (0.08 + 0.18 * t);
    },
    (y) => {
      const t = (y / GRID - 0.30) / 0.61;
      return GRID * (0.36 + 0.20 * Math.sqrt(Math.max(0, t)));
    },
    1.9,
    (y) => {
      const t = (y / GRID - 0.30) / 0.61;
      return GRID * (0.17 + 0.25 * Math.pow(t, 0.8));
    },
    0.07,
  );
  const lifeConf = scoreToConfidence(lifeRes.meanScore, p50, p92);
  suppressAroundPath(workMap, GRID, lifeRes.path, 8, 0.12);

  // 4. FATE LINE (Bhagya Rekha): vertical line climbing center palm toward Saturn mount
  const fateRes = traceVerticalDP(
    workMap,
    GRID,
    Math.round(GRID * 0.24),
    Math.round(GRID * 0.90),
    () => Math.round(GRID * 0.34),
    () => Math.round(GRID * 0.68),
    2.4,
    (y) => {
      const t = (y / GRID - 0.24) / 0.66;
      return GRID * (0.48 + 0.04 * t);
    },
    0.08,
  );
  const fateConf = scoreToConfidence(fateRes.meanScore, p50, p92);

  // Helper: map GRID path back to normalized image coords (0..1)
  const mapToNorm = (pts: { x: number; y: number }[]) => {
    // Subsample gently for crisp smooth canvas stroke
    const step = Math.max(1, Math.floor(pts.length / 26));
    const sampled = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    return sampled.map((p) => {
      const imgPt = uvToImg(p.x / (GRID - 1), p.y / (GRID - 1));
      return {
        x: Math.max(0, Math.min(1, imgPt.x / iw)),
        y: Math.max(0, Math.min(1, imgPt.y / ih)),
      };
    });
  };

  // Auto-classify geometric traits into checklist option values
  const hStart = heartRes.path[0]; // radial end
  const hEnd = heartRes.path[heartRes.path.length - 1]; // ulnar end
  const hRise = (hEnd.y - hStart.y) / GRID;
  const heartAuto =
    heartConf.level === 'FAINT'
      ? 'SHORT_HIGH'
      : hRise > 0.085
        ? 'CURVED_LONG'
        : 'STRAIGHT_MID';

  const hdStart = headRes.path[0];
  const hdEnd = headRes.path[headRes.path.length - 1];
  const hdDrop = (hdEnd.y - hdStart.y) / GRID;
  const lifeStart = lifeRes.path[0];
  const startGap = Math.hypot(hdStart.x - lifeStart.x, hdStart.y - lifeStart.y) / GRID;
  const headAuto =
    hdDrop > 0.14
      ? 'SLOPING_MOON'
      : startGap > 0.11
        ? 'SEPARATED_START'
        : startGap < 0.055
          ? 'JOINED_START'
          : 'LONG_STRAIGHT';

  const maxLifeU = Math.max(...lifeRes.path.map((p) => p.x)) / GRID;
  const lifeAuto =
    lifeConf.level === 'FAINT'
      ? 'BRANCHED_FAINT'
      : maxLifeU >= 0.44
        ? 'WIDE_ARC'
        : 'CLOSE_ARC';

  const fateStartU = fateRes.path[fateRes.path.length - 1].x / GRID;
  const fateAuto =
    fateConf.level === 'FAINT'
      ? 'FAINT_ABSENT'
      : fateStartU > 0.56
        ? 'MOON_SIDE'
        : 'WRIST_CLEAR';

  const lines: DetectedPalmLine[] = [
    {
      key: 'heartLine',
      name: 'Heart Line',
      sanskrit: 'Hriday Rekha',
      color: '#f43f5e',
      points: mapToNorm(heartRes.path),
      confidence: heartConf.confidence,
      level: heartConf.level,
      autoValue: heartAuto,
      summary:
        heartConf.level === 'FAINT'
          ? 'Weak ridge contrast — please confirm visually.'
          : hRise > 0.085
            ? 'Upward curving sweep detected toward index/Jupiter area.'
            : 'Steady horizontal path detected across upper palm.',
    },
    {
      key: 'headLine',
      name: 'Head Line',
      sanskrit: 'Mastishka Rekha',
      color: '#f59e0b',
      points: mapToNorm(headRes.path),
      confidence: headConf.confidence,
      level: headConf.level,
      autoValue: headAuto,
      summary:
        headConf.level === 'FAINT'
          ? 'Weak ridge contrast — check glare or shadow.'
          : hdDrop > 0.14
            ? `Sloping path detected (${Math.round(hdDrop * 100)}% downward arc).`
            : `Moderately straight path (${Math.round(hdDrop * 100)}% slope).`,
    },
    {
      key: 'lifeLine',
      name: 'Life Line',
      sanskrit: 'Jeevan Rekha',
      color: '#10b981',
      points: mapToNorm(lifeRes.path),
      confidence: lifeConf.confidence,
      level: lifeConf.level,
      autoValue: lifeAuto,
      summary:
        lifeConf.level === 'FAINT'
          ? 'Partial arc detected — vitality/routine indicator only, never lifespan.'
          : maxLifeU >= 0.44
            ? 'Wide curved arc wrapping the thumb mound (vitality indicator).'
            : 'Compact arc closer to the thumb mound (steady pacing).',
    },
    {
      key: 'fateLine',
      name: 'Fate Line',
      sanskrit: 'Bhagya Rekha',
      color: '#38bdf8',
      points: mapToNorm(fateRes.path),
      confidence: fateConf.confidence,
      level: fateConf.level,
      autoValue: fateAuto,
      summary:
        fateConf.level === 'FAINT'
          ? 'Faint or absent vertical crease (very common & neutral).'
          : fateStartU > 0.56
            ? 'Vertical path curving upward from Moon/outer lower palm.'
            : 'Vertical path climbing through central palm toward middle finger.',
    },
  ];

  const overallClarity = Math.round(
    lines.reduce((acc, l) => acc + l.confidence, 0) / lines.length,
  );

  return {
    lines,
    suggestedObservations: {
      heartLine: heartAuto,
      headLine: headAuto,
      lifeLine: lifeAuto,
      fateLine: fateAuto,
    },
    overallClarity,
    creaseMapDataUrl,
    note:
      overallClarity >= 60
        ? 'Major creases traced cleanly over your palm. Adjust any dropdown if a shadow or secondary fold looks shifted.'
        : 'Crease contrast is modest — lines marked Faint are drawn dashed as best estimates. Soft side daylight gives the clearest tracing.',
  };
}
