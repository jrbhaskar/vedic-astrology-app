import type { AnalysisResponse } from './types';

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type ElementType = 'EARTH' | 'AIR' | 'FIRE' | 'WATER';

export interface ImageQualityReport {
  width: number;
  height: number;
  avgLuminance: number;
  sharpnessScore: number;
  status: 'GOOD' | 'CAUTION' | 'POOR';
  issues: string[];
}

export interface FingerMetric {
  finger: string;
  planet: 'Jupiter' | 'Saturn' | 'Sun' | 'Mercury';
  ratioToSaturn: number;
  ratioToPalmHeight: number;
  status: 'Prominent' | 'Balanced' | 'Compact';
  note: string;
}

export interface HandGeometryMetrics {
  handedness: string;
  palmAspectRatio: number; // height / width
  middleFingerToPalmRatio: number;
  element: ElementType;
  elementLabel: string;
  elementMeaning: string;
  fingers: FingerMetric[];
  dominantFingerPlanet: 'Jupiter' | 'Saturn' | 'Sun' | 'Mercury';
  thumbToIndexBaseRatio: number;
  ratio2D4D: number;
  poseNote: string;
  poseOk: boolean;
}

export interface HandLineObservations {
  heartLine: string;
  headLine: string;
  lifeLine: string;
  fateLine: string;
}

export interface FaceGeometryMetrics {
  widthToHeightRatio: number;
  jawToCheekRatio: number;
  foreheadToCheekRatio: number;
  faceShape: string;
  element: ElementType;
  elementMeaning: string;
  thirdsPct: { upperProxy: number; middle: number; lower: number };
  dominantThird: 'UPPER' | 'MIDDLE' | 'LOWER' | 'BALANCED';
  dominantThirdMeaning: string;
  eyeSpacingRatio: number;
  symmetryPct: number;
  yawSkewPct: number;
  poseOk: boolean;
  poseNote: string;
}

export interface CrossCheckItem {
  label: string;
  samudrikaValue: string;
  chartValue: string;
  alignment: 'AGREES' | 'COMPLEMENTARY' | 'CONTRAST';
  note: string;
}

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const SIGN_ELEMENTS: Record<string, ElementType> = {
  Aries: 'FIRE',
  Leo: 'FIRE',
  Sagittarius: 'FIRE',
  Taurus: 'EARTH',
  Virgo: 'EARTH',
  Capricorn: 'EARTH',
  Gemini: 'AIR',
  Libra: 'AIR',
  Aquarius: 'AIR',
  Cancer: 'WATER',
  Scorpio: 'WATER',
  Pisces: 'WATER',
};

const PLANET_FINGER_NOTES: Record<'Jupiter' | 'Saturn' | 'Sun' | 'Mercury', string> = {
  Jupiter: 'Traditional link to leadership, guidance, confidence, and higher principles (Tarjani / Index).',
  Saturn: 'Traditional link to discipline, structure, patience, and sense of responsibility (Madhyama / Middle).',
  Sun: 'Traditional link to creative expression, recognition, and personal warmth (Anamika / Ring).',
  Mercury: 'Traditional link to communication, commerce, analysis, and adaptability (Kanishtha / Pinky).',
};

export const HAND_LINE_OPTIONS: {
  key: keyof HandLineObservations;
  title: string;
  options: { value: string; label: string; meaning: string }[];
}[] = [
  {
    key: 'heartLine',
    title: 'Hriday Rekha (Heart Line)',
    options: [
      { value: 'UNSET', label: 'Not marked yet', meaning: '' },
      { value: 'CURVED_LONG', label: 'Curved & long (reaches index area)', meaning: 'Traditionally associated with expressive warmth and idealistic expectations in relationships.' },
      { value: 'STRAIGHT_MID', label: 'Relatively straight (ends under middle finger)', meaning: 'Traditionally associated with measured emotional expression and practical boundaries.' },
      { value: 'SHORT_HIGH', label: 'Short or faint', meaning: 'Traditionally reflects selective emotional sharing; verify under clear side lighting before reading.' },
    ],
  },
  {
    key: 'headLine',
    title: 'Mastishka Rekha (Head Line)',
    options: [
      { value: 'UNSET', label: 'Not marked yet', meaning: '' },
      { value: 'LONG_STRAIGHT', label: 'Long & straight across palm', meaning: 'Traditionally linked with analytical, structured, step-by-step problem solving.' },
      { value: 'SLOPING_MOON', label: 'Sloping gently toward wrist/Moon side', meaning: 'Traditionally linked with imagination, holistic synthesis, and creative adaptability.' },
      { value: 'SEPARATED_START', label: 'Starts clearly separated from Life Line', meaning: 'Traditionally reflects independent thinking and readiness to act on personal judgment.' },
      { value: 'JOINED_START', label: 'Joined with Life Line at start', meaning: 'Traditionally reflects cautious evaluation before major commitments.' },
    ],
  },
  {
    key: 'lifeLine',
    title: 'Jeevan Rekha (Life Line — Vitality, NOT lifespan)',
    options: [
      { value: 'UNSET', label: 'Not marked yet', meaning: '' },
      { value: 'WIDE_ARC', label: 'Wide, sweeping arc toward center', meaning: 'Traditionally associated with energetic reserves, mobility, and openness to life experiences.' },
      { value: 'CLOSE_ARC', label: 'Compact arc closer to thumb', meaning: 'Traditionally associated with steady routines, home orientation, and pacing energy carefully.' },
      { value: 'BRANCHED_FAINT', label: 'Chained, branched, or faint segments', meaning: 'Often reflects phases of transition, shifting routines, or photo lighting limits — never a fixed lifespan indicator.' },
    ],
  },
  {
    key: 'fateLine',
    title: 'Bhagya Rekha (Fate / Career Line)',
    options: [
      { value: 'UNSET', label: 'Not marked yet', meaning: '' },
      { value: 'WRIST_CLEAR', label: 'Clear vertical line from near wrist', meaning: 'Traditionally reflects early clarity of duty, vocation, or steady long-term direction.' },
      { value: 'MOON_SIDE', label: 'Curves up from outer lower palm (Moon)', meaning: 'Traditionally linked with public-facing work, travel, or opportunities via collaboration.' },
      { value: 'MID_START', label: 'Begins around middle of palm', meaning: 'Traditionally suggests career focus crystallizing more strongly in adulthood.' },
      { value: 'FAINT_ABSENT', label: 'Faint or absent', meaning: 'Common and neutral: traditionally interpreted as flexible, self-directed life choices.' },
    ],
  },
];

export const HAND_ELEMENT_META: Record<ElementType, { label: string; meaning: string }> = {
  EARTH: {
    label: 'Earth Hand (Prithvi)',
    meaning: 'Square palm with compact fingers — traditionally linked with practicality, steady craftsmanship, grounded habits, and tangible results.',
  },
  AIR: {
    label: 'Air Hand (Vayu)',
    meaning: 'Square palm with longer fingers — traditionally linked with intellectual curiosity, communication, systems thinking, and adaptability.',
  },
  FIRE: {
    label: 'Fire Hand (Agni)',
    meaning: 'Rectangular palm with compact fingers — traditionally linked with initiative, enthusiasm, decisive action, and energetic leadership.',
  },
  WATER: {
    label: 'Water Hand (Jala)',
    meaning: 'Rectangular palm with longer fingers — traditionally linked with intuition, empathy, artistic sensitivity, and receptive perception.',
  },
};

export const FACE_ELEMENT_META: Record<string, { element: ElementType; meaning: string }> = {
  Oval: {
    element: 'AIR',
    meaning: 'Balanced proportions — traditionally linked with adaptability, diplomacy, and versatile social ease.',
  },
  Square: {
    element: 'EARTH',
    meaning: 'Strong horizontal balance — traditionally linked with steadiness, reliability, and structured persistence.',
  },
  Round: {
    element: 'WATER',
    meaning: 'Soft width-to-height harmony — traditionally linked with warmth, empathy, and collaborative temperament.',
  },
  Rectangular: {
    element: 'AIR',
    meaning: 'Elongated structured profile — traditionally linked with planning, disciplined analysis, and long-horizon thinking.',
  },
  Heart: {
    element: 'FIRE',
    meaning: 'Broader upper frame tapering cleanly — traditionally linked with expressiveness, initiative, and creative drive.',
  },
  Diamond: {
    element: 'FIRE',
    meaning: 'Defined cheekbone emphasis — traditionally linked with focus, independence, and strong situational awareness.',
  },
};

function dist2D(a: Point3D, b: Point3D, w: number, h: number): number {
  const dx = (a.x - b.x) * w;
  const dy = (a.y - b.y) * h;
  return Math.hypot(dx, dy);
}

export function assessImageQuality(img: HTMLImageElement): ImageQualityReport {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const issues: string[] = [];

  if (Math.min(width, height) < 320) {
    issues.push('Low resolution (< 320px shortest side). Closer, higher-resolution photos improve landmark stability.');
  }

  // Downscale for fast luminance & Laplacian variance sharpness estimate
  const sampleW = 160;
  const sampleH = Math.max(80, Math.round((height / Math.max(1, width)) * sampleW));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return { width, height, avgLuminance: 128, sharpnessScore: 50, status: 'CAUTION', issues };
  }

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const gray = new Float32Array(sampleW * sampleH);
  let lumSum = 0;

  for (let i = 0; i < gray.length; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = y;
    lumSum += y;
  }

  const avgLuminance = lumSum / gray.length;
  if (avgLuminance < 55) {
    issues.push('Image looks too dark. Retake near soft daylight for clearer geometry.');
  } else if (avgLuminance > 225) {
    issues.push('Image looks overexposed / washed out. Reduce direct flash or glare.');
  }

  // Simple 4-neighbor Laplacian variance for sharpness
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap = -4 * gray[idx] + gray[idx - 1] + gray[idx + 1] + gray[idx - sampleW] + gray[idx + sampleW];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const meanLap = lapSum / Math.max(1, count);
  const variance = lapSqSum / Math.max(1, count) - meanLap * meanLap;
  const sharpnessScore = Math.round(Math.min(100, Math.sqrt(Math.max(0, variance)) * 2.2));

  if (sharpnessScore < 16) {
    issues.push('Image may be slightly blurry or low-contrast. Keep camera steady and flat.');
  }

  const status = issues.length === 0 ? 'GOOD' : issues.length >= 2 || avgLuminance < 40 || sharpnessScore < 10 ? 'POOR' : 'CAUTION';
  return {
    width,
    height,
    avgLuminance: Math.round(avgLuminance),
    sharpnessScore,
    status,
    issues,
  };
}

export function analyzeHandLandmarks(
  landmarks: Point3D[],
  imgWidth: number,
  imgHeight: number,
  handedness = 'Unknown',
): HandGeometryMetrics {
  const palmWidth = Math.max(1, dist2D(landmarks[5], landmarks[17], imgWidth, imgHeight));
  const palmHeight = Math.max(1, dist2D(landmarks[0], landmarks[9], imgWidth, imgHeight));
  const palmAspectRatio = palmHeight / palmWidth;

  const indexLen = dist2D(landmarks[5], landmarks[8], imgWidth, imgHeight);
  const middleLen = dist2D(landmarks[9], landmarks[12], imgWidth, imgHeight);
  const ringLen = dist2D(landmarks[13], landmarks[16], imgWidth, imgHeight);
  const pinkyLen = dist2D(landmarks[17], landmarks[20], imgWidth, imgHeight);
  const thumbReach = dist2D(landmarks[1], landmarks[4], imgWidth, imgHeight);
  const indexBase = Math.max(1, dist2D(landmarks[5], landmarks[6], imgWidth, imgHeight));

  const middleFingerToPalmRatio = middleLen / palmHeight;
  const isRectPalm = palmAspectRatio >= 1.12;
  const isLongFingers = middleFingerToPalmRatio >= 0.80;

  let element: ElementType;
  if (!isRectPalm && !isLongFingers) element = 'EARTH';
  else if (!isRectPalm && isLongFingers) element = 'AIR';
  else if (isRectPalm && !isLongFingers) element = 'FIRE';
  else element = 'WATER';

  const makeFinger = (
    finger: string,
    planet: 'Jupiter' | 'Saturn' | 'Sun' | 'Mercury',
    len: number,
    promHigh: number,
    promLow: number,
  ): FingerMetric => {
    const ratioToSaturn = len / Math.max(1, middleLen);
    const status = ratioToSaturn >= promHigh ? 'Prominent' : ratioToSaturn <= promLow ? 'Compact' : 'Balanced';
    return {
      finger,
      planet,
      ratioToSaturn: Number(ratioToSaturn.toFixed(3)),
      ratioToPalmHeight: Number((len / palmHeight).toFixed(3)),
      status,
      note: PLANET_FINGER_NOTES[planet],
    };
  };

  const fingers: FingerMetric[] = [
    makeFinger('Index (Tarjani)', 'Jupiter', indexLen, 0.90, 0.82),
    makeFinger('Middle (Madhyama)', 'Saturn', middleLen, 1.05, 0.95),
    makeFinger('Ring (Anamika)', 'Sun', ringLen, 0.93, 0.85),
    makeFinger('Pinky (Kanishtha)', 'Mercury', pinkyLen, 0.72, 0.62),
  ];

  // Relative prominence among Jupiter/Sun/Mercury (Saturn is reference baseline 1.0)
  const devScores: { planet: 'Jupiter' | 'Saturn' | 'Sun' | 'Mercury'; score: number }[] = [
    { planet: 'Jupiter', score: (indexLen / middleLen - 0.86) * 2.5 },
    { planet: 'Sun', score: (ringLen / middleLen - 0.89) * 2.5 },
    { planet: 'Mercury', score: (pinkyLen / middleLen - 0.67) * 2.5 },
    { planet: 'Saturn', score: 0.05 }, // subtle baseline if all three are compact/average
  ];
  devScores.sort((a, b) => b.score - a.score);

  const zSpread = Math.abs(landmarks[5].z - landmarks[17].z) + Math.abs(landmarks[0].z - landmarks[9].z);
  const poseOk = zSpread < 0.25 && palmAspectRatio > 0.72 && palmAspectRatio < 1.65;
  const poseNote = poseOk
    ? 'Palm appears reasonably flat and front-facing for geometric ratio checks.'
    : 'Palm may be tilted or angled away from the lens — ratios may shift; retake straight-on with fingers relaxed together or slightly apart.';

  return {
    handedness,
    palmAspectRatio: Number(palmAspectRatio.toFixed(2)),
    middleFingerToPalmRatio: Number(middleFingerToPalmRatio.toFixed(2)),
    element,
    elementLabel: HAND_ELEMENT_META[element].label,
    elementMeaning: HAND_ELEMENT_META[element].meaning,
    fingers,
    dominantFingerPlanet: devScores[0].planet,
    thumbToIndexBaseRatio: Number((thumbReach / indexBase).toFixed(2)),
    ratio2D4D: Number((indexLen / Math.max(1, ringLen)).toFixed(3)),
    poseOk,
    poseNote,
  };
}

export function analyzeFaceLandmarks(
  landmarks: Point3D[],
  imgWidth: number,
  imgHeight: number,
): FaceGeometryMetrics {
  // Key canonical FaceMesh indices
  const foreheadTop = landmarks[10];
  const browCenter = landmarks[168];
  const subnasale = landmarks[2];
  const chin = landmarks[152];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];
  const leftJaw = landmarks[172];
  const rightJaw = landmarks[397];
  const leftTemple = landmarks[127];
  const rightTemple = landmarks[356];
  const noseTip = landmarks[1];

  const faceHeight = Math.max(1, dist2D(foreheadTop, chin, imgWidth, imgHeight));
  const cheekWidth = Math.max(1, dist2D(leftCheek, rightCheek, imgWidth, imgHeight));
  const jawWidth = dist2D(leftJaw, rightJaw, imgWidth, imgHeight);
  const foreheadWidth = dist2D(leftTemple, rightTemple, imgWidth, imgHeight);

  const widthToHeightRatio = cheekWidth / faceHeight;
  const jawToCheekRatio = jawWidth / cheekWidth;
  const foreheadToCheekRatio = foreheadWidth / cheekWidth;

  let faceShape = 'Oval';
  if (widthToHeightRatio >= 0.91 && jawToCheekRatio >= 0.80) faceShape = 'Square';
  else if (widthToHeightRatio >= 0.89 && jawToCheekRatio < 0.80) faceShape = 'Round';
  else if (widthToHeightRatio < 0.78 && jawToCheekRatio >= 0.77) faceShape = 'Rectangular';
  else if (foreheadToCheekRatio >= 0.96 && jawToCheekRatio < 0.74) faceShape = 'Heart';
  else if (foreheadToCheekRatio < 0.90 && jawToCheekRatio < 0.75) faceShape = 'Diamond';

  // Vertical thirds (upper uses landmark 10 proxy — not exact hairline!)
  const upperLen = dist2D(foreheadTop, browCenter, imgWidth, imgHeight);
  const middleLen = dist2D(browCenter, subnasale, imgWidth, imgHeight);
  const lowerLen = dist2D(subnasale, chin, imgWidth, imgHeight);
  const sumThirds = Math.max(1, upperLen + middleLen + lowerLen);
  const upperPct = Math.round((upperLen / sumThirds) * 100);
  const middlePct = Math.round((middleLen / sumThirds) * 100);
  const lowerPct = Math.max(0, 100 - upperPct - middlePct);

  let dominantThird: 'UPPER' | 'MIDDLE' | 'LOWER' | 'BALANCED' = 'BALANCED';
  const maxPct = Math.max(upperPct, middlePct, lowerPct);
  const minPct = Math.min(upperPct, middlePct, lowerPct);
  if (maxPct - minPct >= 5) {
    if (upperPct === maxPct) dominantThird = 'UPPER';
    else if (middlePct === maxPct) dominantThird = 'MIDDLE';
    else dominantThird = 'LOWER';
  }

  const dominantThirdMeaning =
    dominantThird === 'UPPER'
      ? 'Upper-face proportion leads slightly (proxy measure) — traditionally linked with reflection, planning, and conceptual thinking.'
      : dominantThird === 'MIDDLE'
        ? 'Middle-face proportion leads slightly — traditionally linked with drive, execution, and practical engagement.'
        : dominantThird === 'LOWER'
          ? 'Lower-face proportion leads slightly — traditionally linked with stamina, grounding, and material follow-through.'
          : 'All three vertical zones sit in close balance — traditionally linked with adaptable temperament across planning, action, and steadiness.';

  // Eye spacing ratio (inner canthus distance / average eye width)
  const leftOuter = landmarks[33];
  const leftInner = landmarks[133];
  const rightInner = landmarks[362];
  const rightOuter = landmarks[263];
  const avgEyeW = Math.max(1, (dist2D(leftOuter, leftInner, imgWidth, imgHeight) + dist2D(rightInner, rightOuter, imgWidth, imgHeight)) / 2);
  const eyeSpacingRatio = dist2D(leftInner, rightInner, imgWidth, imgHeight) / avgEyeW;

  // Yaw skew check + landmark mirror balance
  const noseToLeft = dist2D(noseTip, leftCheek, imgWidth, imgHeight);
  const noseToRight = dist2D(noseTip, rightCheek, imgWidth, imgHeight);
  const yawSkewPct = Math.round((Math.abs(noseToLeft - noseToRight) / Math.max(1, (noseToLeft + noseToRight) / 2)) * 100);

  const symPairs: [number, number][] = [
    [33, 263],
    [133, 362],
    [234, 454],
    [172, 397],
    [61, 291],
  ];
  let errSum = 0;
  const centerX = noseTip.x;
  for (const [li, ri] of symPairs) {
    const dl = Math.abs(landmarks[li].x - centerX);
    const dr = Math.abs(landmarks[ri].x - centerX);
    const avg = Math.max(0.001, (dl + dr) / 2);
    errSum += Math.abs(dl - dr) / avg;
  }
  const avgErr = errSum / symPairs.length;
  const symmetryPct = Math.round(Math.max(50, Math.min(99, (1 - avgErr * 0.65) * 100)));

  const poseOk = yawSkewPct <= 14;
  const poseNote = poseOk
    ? 'Face is well-centered and front-facing for proportion measurement.'
    : `Head appears turned slightly (${yawSkewPct}% left-right offset). Retake looking straight at the camera for fairer thirds & symmetry balance.`;

  const meta = FACE_ELEMENT_META[faceShape] ?? FACE_ELEMENT_META.Oval;
  return {
    widthToHeightRatio: Number(widthToHeightRatio.toFixed(2)),
    jawToCheekRatio: Number(jawToCheekRatio.toFixed(2)),
    foreheadToCheekRatio: Number(foreheadToCheekRatio.toFixed(2)),
    faceShape,
    element: meta.element,
    elementMeaning: meta.meaning,
    thirdsPct: { upperProxy: upperPct, middle: middlePct, lower: lowerPct },
    dominantThird,
    dominantThirdMeaning,
    eyeSpacingRatio: Number(eyeSpacingRatio.toFixed(2)),
    symmetryPct,
    yawSkewPct,
    poseOk,
    poseNote,
  };
}

export function buildChartCrossCheck(
  chart: AnalysisResponse | null,
  hand: HandGeometryMetrics | null,
  face: FaceGeometryMetrics | null,
): CrossCheckItem[] {
  if (!chart) return [];
  const items: CrossCheckItem[] = [];
  const ascSign = chart.natal.ascendant.sign;
  const ascElem = SIGN_ELEMENTS[ascSign];
  const moonSign = chart.natal.planets.find((p) => p.name === 'Moon')?.sign ?? '';
  const moonElem = SIGN_ELEMENTS[moonSign];
  const sunSign = chart.natal.planets.find((p) => p.name === 'Sun')?.sign ?? '';
  const sunElem = SIGN_ELEMENTS[sunSign];
  const strongestShadbala = chart.shadbala?.strongest_planet ?? '';

  if (hand) {
    const elemMatch = hand.element === ascElem || hand.element === moonElem;
    const elemComp =
      (hand.element === 'FIRE' && (ascElem === 'AIR' || moonElem === 'AIR')) ||
      (hand.element === 'AIR' && (ascElem === 'FIRE' || moonElem === 'FIRE')) ||
      (hand.element === 'EARTH' && (ascElem === 'WATER' || moonElem === 'WATER')) ||
      (hand.element === 'WATER' && (ascElem === 'EARTH' || moonElem === 'EARTH'));

    items.push({
      label: 'Palm Element vs. Lagna / Moon Element',
      samudrikaValue: `${hand.elementLabel}`,
      chartValue: `Lagna ${ascSign} (${ascElem ?? '—'}) · Moon ${moonSign} (${moonElem ?? '—'})`,
      alignment: elemMatch ? 'AGREES' : elemComp ? 'COMPLEMENTARY' : 'CONTRAST',
      note: elemMatch
        ? 'Hand element directly echoes your chart’s Lagna or Moon element.'
        : elemComp
          ? 'Traditionally friendly pairing (Fire↔Air or Earth↔Water).'
          : 'Contrasting elemental temperament — often indicates balance between visible drive and inner chart nature.',
    });

    if (strongestShadbala) {
      const planetMatch = hand.dominantFingerPlanet === strongestShadbala;
      const sbRow = chart.shadbala?.planets.find((p) => p.planet === hand.dominantFingerPlanet);
      items.push({
        label: 'Dominant Finger vs. Shadbala Strength',
        samudrikaValue: `${hand.dominantFingerPlanet} Finger`,
        chartValue: `Strongest: ${strongestShadbala}${sbRow ? ` (${hand.dominantFingerPlanet} ratio ${sbRow.ratio.toFixed(2)}×)` : ''}`,
        alignment: planetMatch ? 'AGREES' : sbRow && sbRow.ratio >= 1.0 ? 'COMPLEMENTARY' : 'CONTRAST',
        note: planetMatch
          ? `Both Shadbala and palm proportions spotlight ${strongestShadbala}.`
          : sbRow && sbRow.ratio >= 1.0
            ? `${hand.dominantFingerPlanet} also passes required Shadbala strength (≥ 1.0×), supporting a balanced reading.`
            : `${hand.dominantFingerPlanet} finger is prominent while Shadbala highlights ${strongestShadbala} — treat both as symbolic tendencies.`,
      });
    }
  }

  if (face) {
    const faceMatch = face.element === ascElem || face.element === sunElem;
    const faceComp =
      (face.element === 'FIRE' && (ascElem === 'AIR' || sunElem === 'AIR')) ||
      (face.element === 'AIR' && (ascElem === 'FIRE' || sunElem === 'FIRE')) ||
      (face.element === 'EARTH' && (ascElem === 'WATER' || sunElem === 'WATER')) ||
      (face.element === 'WATER' && (ascElem === 'EARTH' || sunElem === 'EARTH'));

    items.push({
      label: 'Face Shape Element vs. Lagna / Sun',
      samudrikaValue: `${face.faceShape} (${face.element})`,
      chartValue: `Lagna ${ascSign} (${ascElem ?? '—'}) · Sun ${sunSign} (${sunElem ?? '—'})`,
      alignment: faceMatch ? 'AGREES' : faceComp ? 'COMPLEMENTARY' : 'CONTRAST',
      note: faceMatch
        ? 'Classical face element echoes your Lagna or Sun sign element.'
        : faceComp
          ? 'Traditionally compatible elemental expression.'
          : 'Neutral contrast — birth chart timing remains primary for event forecasting.',
    });
  }

  return items;
}

export interface PalmDomainReading {
  domain: string;
  title: string;
  tag: 'Strong Tendency' | 'Balanced' | 'Adaptive' | 'Needs Visual Check';
  reading: string;
  practicalTip: string;
  signals: string[];
}

export interface PalmCombinationInsight {
  title: string;
  summary: string;
}

export interface PalmInterpretationReport {
  headline: string;
  dataBasis: 'MEASURED_AND_AUTO' | 'MEASURED_MANUAL_LINES' | 'MANUAL_ONLY';
  dataBasisLabel: string;
  caveat: string | null;
  overview: string[];
  domains: PalmDomainReading[];
  combinations: PalmCombinationInsight[];
  strengths: string[];
  watchOuts: string[];
  balancedHabits: string[];
  disclaimer: string;
}

const ELEMENT_HABITS: Record<ElementType, string[]> = {
  EARTH: [
    'Balance steady routine with short weekly novelty (travel, learning, or creative play) to keep thinking supple.',
    'Physical grounding habits—walking barefoot on grass, gardening, or strength training—restore calm quickly.',
  ],
  AIR: [
    'Pair high mental output with screen-free wind-down time and structured journaling to avoid decision fatigue.',
    'Prioritize finishing one core commitment at a time before opening new parallel projects.',
  ],
  FIRE: [
    'Channel strong initiative into timed sprints followed by deliberate pauses before replying in heated discussions.',
    'Cooling, rhythmic practices (evening walks, hydration, slow breathing) sustain energy without burnout.',
  ],
  WATER: [
    'Maintain gentle emotional boundaries in demanding rooms; quiet solo reflection recharges empathy.',
    'Creative outlets (music, sketching, writing) help turn intuition into clear practical choices.',
  ],
};

export function buildPalmInterpretation(
  hand: HandGeometryMetrics | null,
  lines: HandLineObservations,
  lineConfidences: Partial<Record<keyof HandLineObservations, { level: 'STRONG' | 'MODERATE' | 'FAINT'; confidence: number }>>,
  chart: AnalysisResponse | null,
): PalmInterpretationReport | null {
  const hasAnyLine = Object.values(lines).some((v) => v !== 'UNSET');
  if (!hand && !hasAnyLine) return null;

  const isMeasured = Boolean(hand && hand.handedness !== 'Manual');
  const hasAuto = Object.keys(lineConfidences).length > 0;
  const dataBasis: PalmInterpretationReport['dataBasis'] =
    isMeasured && hasAuto ? 'MEASURED_AND_AUTO' : isMeasured ? 'MEASURED_MANUAL_LINES' : 'MANUAL_ONLY';
  const dataBasisLabel =
    dataBasis === 'MEASURED_AND_AUTO'
      ? 'Landmark Proportions + Auto-Traced Lines'
      : dataBasis === 'MEASURED_MANUAL_LINES'
        ? 'Landmark Proportions + Selected Lines'
        : 'Manual Selection';

  const faintLines = (['heartLine', 'headLine', 'lifeLine', 'fateLine'] as const)
    .filter((k) => lineConfidences[k]?.level === 'FAINT')
    .map((k) =>
      k === 'heartLine' ? 'Heart' : k === 'headLine' ? 'Head' : k === 'lifeLine' ? 'Life' : 'Fate',
    );
  const caveat =
    faintLines.length > 0
      ? `${faintLines.join(', ')} line${faintLines.length > 1 ? 's' : ''} showed faint photo contrast — confirm visually in soft side daylight before treating those specific takeaways as firm.`
      : hand && !hand.poseOk
        ? 'Palm pose appeared slightly tilted; retake straight-on if any finger ratios look unexpectedly skewed.'
        : null;

  const elemLabel = hand ? hand.elementLabel : 'Hand shape not specified';
  const domPlanet = hand && hand.fingers.length > 0 ? hand.dominantFingerPlanet : null;
  const prominentFingers = hand ? hand.fingers.filter((f) => f.status === 'Prominent') : [];
  const compactFingers = hand ? hand.fingers.filter((f) => f.status === 'Compact') : [];

  const headlineParts = [hand ? hand.elementLabel.split(' (')[0] : 'Palm Reading'];
  if (domPlanet) headlineParts.push(`${domPlanet} Emphasis`);
  if (lines.headLine === 'SLOPING_MOON') headlineParts.push('Imaginative Mind');
  else if (lines.headLine === 'LONG_STRAIGHT') headlineParts.push('Structured Mind');
  else if (lines.heartLine === 'CURVED_LONG') headlineParts.push('Expressive Heart');

  // --- Overview Synthesis ---
  const overview: string[] = [];
  if (hand) {
    let p1 = `Your proportions align with the ${elemLabel} (${hand.handedness === 'Manual' ? 'manually selected' : `palm H/W ratio ${hand.palmAspectRatio}, finger-to-palm ratio ${hand.middleFingerToPalmRatio}`}). ${hand.elementMeaning}`;
    if (domPlanet && hand.fingers.length > 0) {
      p1 += ` Among the planetary fingers, ${domPlanet} stands out relative to your Saturn baseline — ${PLANET_FINGER_NOTES[domPlanet].replace(/^Traditional link to /, 'traditionally linking to ')}`;
    }
    overview.push(p1);

    if (hand.fingers.length > 0) {
      const thumbNote =
        hand.thumbToIndexBaseRatio >= 1.55
          ? 'a longer thumb reach (traditionally linked with strong willpower and follow-through)'
          : hand.thumbToIndexBaseRatio <= 1.15
            ? 'a compact thumb reach (traditionally linked with flexibility and cooperative negotiation)'
            : 'a balanced thumb reach (combining firmness with adaptability)';
      const ratioNote =
        hand.ratio2D4D >= 1.01
          ? `2D:4D ratio ${hand.ratio2D4D} (index slightly longer than ring — traditionally echoing Jupiter/guidance tendencies)`
          : hand.ratio2D4D <= 0.96
            ? `2D:4D ratio ${hand.ratio2D4D} (ring slightly longer than index — traditionally echoing Sun/expressive drive)`
            : `2D:4D ratio ${hand.ratio2D4D} (index and ring nearly balanced between Jupiter and Sun archetypes)`;
      overview.push(`Measured secondary cues show ${thumbNote} and ${ratioNote}.`);
    }
  } else {
    overview.push(
      'This reading summarizes your selected major palm lines. Upload a flat palm photo in daylight to also measure your elemental hand type, finger planet ratios, and crease contrast automatically.',
    );
  }

  // --- 4 Domain Synthesis Cards ---
  const domains: PalmDomainReading[] = [];

  // 1. Mind & Decision-Making
  const headTextMap: Record<string, { title: string; tag: PalmDomainReading['tag']; read: string; tip: string }> = {
    LONG_STRAIGHT: {
      title: 'Structured & Analytical',
      tag: 'Strong Tendency',
      read: 'A long, straight Mastishka Rekha traditionally favors methodical reasoning, clear facts, and sequential planning. You are likely to prefer measurable proof over vague promises when making big commitments.',
      tip: 'When stuck in analysis, set a clear decision deadline and test a small real-world step.',
    },
    SLOPING_MOON: {
      title: 'Imaginative & Integrative',
      tag: 'Strong Tendency',
      read: 'A downward-sloping Mastishka Rekha toward the Moon zone traditionally reflects strong visualization, lateral thinking, and sensitivity to nuance, stories, and design.',
      tip: 'Pair creative brainstorming with a written checklist so good ideas always reach completion.',
    },
    SEPARATED_START: {
      title: 'Independent Judgment',
      tag: 'Adaptive',
      read: 'A clear gap between the Head and Life lines at the start traditionally marks self-reliant decision-making, curiosity, and readiness to break away from family or peer expectations when convinced.',
      tip: 'Invite one trusted critic on high-stakes moves to catch blind spots before committing.',
    },
    JOINED_START: {
      title: 'Measured & Deliberate',
      tag: 'Balanced',
      read: 'A Head Line joined closely with the Life Line at birth-edge traditionally signifies thoughtful caution, respect for experience, and weighing risk before leaping.',
      tip: 'Remind yourself that calculated action builds confidence faster than waiting for 100% certainty.',
    },
  };
  const headInfo = headTextMap[lines.headLine];
  domains.push({
    domain: 'Mind & Decision-Making',
    title: headInfo ? headInfo.title : 'Not Marked Yet',
    tag: lineConfidences.headLine?.level === 'FAINT' ? 'Needs Visual Check' : (headInfo?.tag ?? 'Needs Visual Check'),
    reading: headInfo
      ? headInfo.read + (hand?.element === 'AIR' ? ' With an Air Hand, communication and pattern recognition become especially natural.' : '')
      : 'Select or trace your Head Line (Mastishka Rekha) to assess thinking and decision style.',
    practicalTip: headInfo?.tip ?? 'Retake palm photo in soft side lighting to trace the central horizontal crease.',
    signals: [
      lines.headLine !== 'UNSET' ? `Head Line: ${lines.headLine.replaceAll('_', ' ')}` : 'Head Line unset',
      ...(hand && hand.fingers.find((f) => f.planet === 'Mercury')
        ? [`Mercury finger: ${hand.fingers.find((f) => f.planet === 'Mercury')!.status}`]
        : []),
    ],
  });

  // 2. Relationships & Emotional Style
  const heartTextMap: Record<string, { title: string; tag: PalmDomainReading['tag']; read: string; tip: string }> = {
    CURVED_LONG: {
      title: 'Warm & Expressive',
      tag: 'Strong Tendency',
      read: 'A long, upward-curving Hriday Rekha toward the Jupiter mount traditionally signals heartfelt expression, loyalty, and wanting emotional clarity and shared ideals in close relationships.',
      tip: 'Voice expectations early and gently so unspoken idealism does not turn into quiet disappointment.',
    },
    STRAIGHT_MID: {
      title: 'Composed & Practical',
      tag: 'Balanced',
      read: 'A straighter Hriday Rekha ending near the middle/Saturn area traditionally reflects steady affection shown through dependable actions, consistency, and calm boundaries rather than dramatic gestures.',
      tip: 'Offer occasional verbal reassurance — people close to you may miss care expressed purely through duty.',
    },
    SHORT_HIGH: {
      title: 'Selective & Private',
      tag: 'Adaptive',
      read: 'A shorter or faint Hriday Rekha traditionally suggests valuing personal space and trusting slowly. Faintness on photos is also very common, so confirm directly on your palm.',
      tip: 'Keep focus on mutual respect and gradual trust-building rather than rushing closeness.',
    },
  };
  const heartInfo = heartTextMap[lines.heartLine];
  domains.push({
    domain: 'Relationships & Emotional Style',
    title: heartInfo ? heartInfo.title : 'Not Marked Yet',
    tag: lineConfidences.heartLine?.level === 'FAINT' ? 'Needs Visual Check' : (heartInfo?.tag ?? 'Needs Visual Check'),
    reading: heartInfo
      ? heartInfo.read + (hand?.element === 'WATER' ? ' Combined with a Water Hand, empathy and emotional attunement are heightened.' : '')
      : 'Select or trace your Heart Line (Hriday Rekha) to evaluate emotional expression.',
    practicalTip: heartInfo?.tip ?? 'Look at the uppermost horizontal crease under the fingers to confirm its curve.',
    signals: [
      lines.heartLine !== 'UNSET' ? `Heart Line: ${lines.heartLine.replaceAll('_', ' ')}` : 'Heart Line unset',
      ...(hand ? [`Hand Element: ${hand.element}`] : []),
    ],
  });

  // 3. Career, Duty & Direction
  const fateTextMap: Record<string, { title: string; tag: PalmDomainReading['tag']; read: string; tip: string }> = {
    WRIST_CLEAR: {
      title: 'Structured Long-Term Path',
      tag: 'Strong Tendency',
      read: 'A clear vertical Bhagya Rekha rising from near the wrist traditionally points to consistent work ethic, early awareness of responsibility, and building credibility steadily over time.',
      tip: 'Align long-term roles with autonomy and visible milestones so discipline feels energizing, not rigid.',
    },
    MOON_SIDE: {
      title: 'Collaborative & Public-Facing',
      tag: 'Strong Tendency',
      read: 'A Fate Line curving upward from the outer lower palm (Moon mount) traditionally favors work involving people, travel, advisory roles, media, or cross-cultural networks.',
      tip: 'Invest intentionally in reputation and supportive alliances — key opportunities often arrive through people.',
    },
    MID_START: {
      title: 'Self-Defined Mid-Life Clarity',
      tag: 'Adaptive',
      read: 'A Fate Line emerging mid-palm traditionally reflects maturing career focus after exploring early options, finding strongest traction through deliberate adult choices.',
      tip: 'Treat early pivots as skill-building assets rather than detours.',
    },
    FAINT_ABSENT: {
      title: 'Flexible & Self-Directed',
      tag: 'Adaptive',
      read: 'A faint or absent Fate Line is completely common and neutral: traditionally it indicates freedom from a single rigid track, thriving in varied, entrepreneurial, or self-authored work.',
      tip: 'Define your own quarterly structure so flexibility produces compounding results.',
    },
  };
  const fateInfo = fateTextMap[lines.fateLine];
  domains.push({
    domain: 'Career, Duty & Direction',
    title: fateInfo ? fateInfo.title : 'Not Marked Yet',
    tag: lineConfidences.fateLine?.level === 'FAINT' ? 'Needs Visual Check' : (fateInfo?.tag ?? 'Needs Visual Check'),
    reading: fateInfo
      ? fateInfo.read + (domPlanet ? ` A prominent ${domPlanet} finger subtly tilts your working style toward ${domPlanet === 'Jupiter' ? 'mentorship and leadership' : domPlanet === 'Mercury' ? 'analysis, commerce, or communication' : domPlanet === 'Sun' ? 'visibility and creative craft' : 'precision and long-horizon responsibility'}.` : '')
      : 'Select or trace your Fate Line (Bhagya Rekha) to evaluate career direction tendencies.',
    practicalTip: fateInfo?.tip ?? 'Vertical lines in the center palm are often lighter than horizontal creases — inspect under angled light.',
    signals: [
      lines.fateLine !== 'UNSET' ? `Fate Line: ${lines.fateLine.replaceAll('_', ' ')}` : 'Fate Line unset',
      ...(domPlanet ? [`Dominant Finger: ${domPlanet}`] : []),
    ],
  });

  // 4. Vitality, Energy & Pacing (Explicitly NOT lifespan!)
  const lifeTextMap: Record<string, { title: string; tag: PalmDomainReading['tag']; read: string; tip: string }> = {
    WIDE_ARC: {
      title: 'Expansive Energy & Mobility',
      tag: 'Strong Tendency',
      read: 'A wide, sweeping Jeevan Rekha arcing well away from the thumb traditionally describes lively stamina, curiosity for new environments, and recovery through movement. (Note: vitality & pacing style only, never lifespan.)',
      tip: 'Schedule genuine rest days — high energy reserves make it easy to overcommit without noticing fatigue.',
    },
    CLOSE_ARC: {
      title: 'Steady, Conserved Pacing',
      tag: 'Balanced',
      read: 'A more compact Jeevan Rekha staying closer to the thumb traditionally reflects preferring predictable routines, home comfort, and steady energy pacing over nonstop intensity. (Vitality style only, never lifespan.)',
      tip: 'Protect sleep timing and light daily exercise to keep baseline stamina remarkably reliable.',
    },
    BRANCHED_FAINT: {
      title: 'Variable / Transitional Rhythm',
      tag: 'Needs Visual Check',
      read: 'Faint, chained, or branched segments often reflect life transitions, shifting routines, or photo lighting limitations — never a fixed health or lifespan prediction.',
      tip: 'For actual health decisions, always rely on medical checkups rather than palm lines.',
    },
  };
  const lifeInfo = lifeTextMap[lines.lifeLine];
  domains.push({
    domain: 'Vitality, Energy & Pacing',
    title: lifeInfo ? lifeInfo.title : 'Not Marked Yet',
    tag: lineConfidences.lifeLine?.level === 'FAINT' ? 'Needs Visual Check' : (lifeInfo?.tag ?? 'Needs Visual Check'),
    reading: lifeInfo
      ? lifeInfo.read
      : 'Select or trace your Life Line (Jeevan Rekha) to evaluate energy & routine style (not lifespan).',
    practicalTip: lifeInfo?.tip ?? 'Trace the curved arc wrapping around the thumb base inside the palm.',
    signals: [
      lines.lifeLine !== 'UNSET' ? `Life Line: ${lines.lifeLine.replaceAll('_', ' ')}` : 'Life Line unset',
      ...(hand ? [`Thumb/Index ratio: ${hand.thumbToIndexBaseRatio}`] : []),
    ],
  });

  // --- Line-Pair & Element Combinations ---
  const combinations: PalmCombinationInsight[] = [];
  if (lines.heartLine === 'CURVED_LONG' && lines.headLine === 'LONG_STRAIGHT') {
    combinations.push({
      title: 'Head–Heart Counterbalance',
      summary: 'Expressive warmth paired with structured logic lets you care deeply while still evaluating practical realities calmly.',
    });
  }
  if (lines.heartLine === 'STRAIGHT_MID' && lines.headLine === 'LONG_STRAIGHT') {
    combinations.push({
      title: 'Double Practical Alignment',
      summary: 'Both emotional and mental lines favor consistency and clarity — reliable under pressure, benefiting from occasional deliberate spontaneity.',
    });
  }
  if (lines.headLine === 'SLOPING_MOON' && (lines.fateLine === 'MOON_SIDE' || hand?.element === 'WATER' || hand?.element === 'AIR')) {
    combinations.push({
      title: 'Creative Synthesis Signature',
      summary: 'Imaginative thinking reinforced by elemental adaptability or a Moon-side Fate Line strongly supports advisory, design, communication, or entrepreneurial paths.',
    });
  }
  if (lines.lifeLine === 'WIDE_ARC' && lines.headLine === 'SEPARATED_START') {
    combinations.push({
      title: 'Independent Explorer',
      summary: 'Wide vitality arc plus an independent Head Line start traditionally indicates thriving on autonomy, travel, and self-started ventures.',
    });
  }
  if (lines.lifeLine === 'CLOSE_ARC' && lines.fateLine === 'WRIST_CLEAR') {
    combinations.push({
      title: 'Steady Builder',
      summary: 'Conserved energy pacing paired with a wrist-origin Fate Line favors compounding mastery inside a stable routine or profession.',
    });
  }
  if (chart && hand) {
    const strongest = chart.shadbala?.strongest_planet;
    if (strongest && strongest === hand.dominantFingerPlanet) {
      combinations.push({
        title: `Palm × Chart Confirmation (${strongest})`,
        summary: `Both your strongest Shadbala planet and your most prominent palm finger highlight ${strongest} — reinforcing its themes as a core strength.`,
      });
    }
  }

  // --- Concise Strengths & Watch-Outs ---
  const strengths: string[] = [];
  const watchOuts: string[] = [];
  if (hand) {
    if (hand.element === 'EARTH') { strengths.push('Consistent execution and practical grounding.'); watchOuts.push('Resistance to sudden changes of plan.'); }
    if (hand.element === 'AIR') { strengths.push('Fast learning, communication, and systems clarity.'); watchOuts.push('Mental restlessness or juggling too many threads.'); }
    if (hand.element === 'FIRE') { strengths.push('Decisive initiative and energizing leadership.'); watchOuts.push('Impatience with slow consensus or overexertion.'); }
    if (hand.element === 'WATER') { strengths.push('High empathy, intuition, and creative depth.'); watchOuts.push('Absorbing other people’s stress without clear boundaries.'); }
  }
  for (const pf of prominentFingers) {
    if (pf.planet === 'Jupiter') strengths.push('Natural mentoring, ethics, and big-picture confidence.');
    if (pf.planet === 'Sun') strengths.push('Expressive presence and eye for craftsmanship.');
    if (pf.planet === 'Mercury') strengths.push('Sharp articulation, negotiation, and analytical agility.');
  }
  for (const cf of compactFingers) {
    if (cf.planet === 'Mercury') watchOuts.push('Double-check written details or negotiations when hurried.');
    if (cf.planet === 'Jupiter') watchOuts.push('Own your authority visibly instead of downplaying achievements.');
  }
  if (lines.headLine === 'LONG_STRAIGHT') strengths.push('Clear sequential thinking under ambiguity.');
  if (lines.headLine === 'SLOPING_MOON') strengths.push('Creative synthesis and holistic perspective.');
  if (lines.heartLine === 'CURVED_LONG') watchOuts.push('Communicate emotional expectations openly rather than assuming.');
  if (lines.lifeLine === 'WIDE_ARC') watchOuts.push('Schedule recovery proactively to prevent energy overcommitment.');
  if (watchOuts.length === 0) watchOuts.push('Verify faint palm lines in soft side daylight before drawing specific conclusions.');
  if (strengths.length === 0) strengths.push('Upload a flat palm photo to unlock finger-planet strengths alongside line readings.');

  const balancedHabits = hand
    ? ELEMENT_HABITS[hand.element]
    : [
        'Use palm analysis as a self-reflection prompt alongside practical habits, journaling, and real-world feedback.',
        'For timed career, marriage, or finance decisions, rely on your Vedic birth chart Dasha/transit timing rather than palm lines alone.',
      ];

  return {
    headline: headlineParts.join(' · '),
    dataBasis,
    dataBasisLabel,
    caveat,
    overview,
    domains,
    combinations,
    strengths: strengths.slice(0, 5),
    watchOuts: watchOuts.slice(0, 4),
    balancedHabits,
    disclaimer:
      'Hastarekha (palmistry) interpretations are traditional, symbolic reflections — never medical diagnoses, lifespan predictions, or guaranteed future events. Real-world decisions, health care, and birth-chart timing take priority.',
  };
}

// --- Lazy-loaded on-device MediaPipe instances ---

type HandLandmarkerType = import('@mediapipe/tasks-vision').HandLandmarker;
type FaceLandmarkerType = import('@mediapipe/tasks-vision').FaceLandmarker;

let handLandmarkerPromise: Promise<HandLandmarkerType> | null = null;
let faceLandmarkerPromise: Promise<FaceLandmarkerType> | null = null;

export function getHandLandmarker(): Promise<HandLandmarkerType> {
  if (!handLandmarkerPromise) {
    handLandmarkerPromise = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      try {
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
          runningMode: 'IMAGE',
          numHands: 1,
        });
      } catch {
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'CPU' },
          runningMode: 'IMAGE',
          numHands: 1,
        });
      }
    })().catch((err) => {
      handLandmarkerPromise = null;
      throw err;
    });
  }
  return handLandmarkerPromise;
}

export function getFaceLandmarker(): Promise<FaceLandmarkerType> {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = (async () => {
      const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
        });
      } catch {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
          runningMode: 'IMAGE',
          numFaces: 1,
        });
      }
    })().catch((err) => {
      faceLandmarkerPromise = null;
      throw err;
    });
  }
  return faceLandmarkerPromise;
}
