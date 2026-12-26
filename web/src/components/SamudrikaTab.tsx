import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Eye,
  Hand,
  Lock,
  ScanFace,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  detectPalmLines,
  type PalmLineDetectionResult,
} from '../palmLines';
import {
  HAND_ELEMENT_META,
  HAND_LINE_OPTIONS,
  analyzeFaceLandmarks,
  analyzeHandLandmarks,
  assessImageQuality,
  buildChartCrossCheck,
  buildPalmInterpretation,
  getFaceLandmarker,
  getHandLandmarker,
  type ElementType,
  type FaceGeometryMetrics,
  type HandGeometryMetrics,
  type HandLineObservations,
  type ImageQualityReport,
  type Point3D,
} from '../samudrika';
import type { AnalysisResponse } from '../types';

interface SamudrikaTabProps {
  chart: AnalysisResponse | null;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const FINGER_TIPS: { idx: number; label: string; color: string }[] = [
  { idx: 8, label: 'Ju', color: '#c48118' },
  { idx: 12, label: 'Sa', color: '#3b5998' },
  { idx: 16, label: 'Su', color: '#b83c2b' },
  { idx: 20, label: 'Me', color: '#1e6b48' },
];

const FACE_OVAL_CHAIN = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10,
];

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image file.'));
    img.src = src;
  });
}

function drawHandOverlay(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  landmarks: Point3D[],
  lineResult: PalmLineDetectionResult | null,
  showLines = true,
  showLandmarks = true,
) {
  const maxW = 540;
  const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.drawImage(img, 0, 0, w, h);

  if (showLandmarks) {
    // Palm reference frame (subtle so lines stay primary)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.6;
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo(pa.x * w, pa.y * h);
      ctx.lineTo(pb.x * w, pb.y * h);
      ctx.stroke();
    }

    // Highlight planetary finger axes
    const fingerPaths: [number, number, string][] = [
      [5, 8, '#f0b23a'],
      [9, 12, '#6ea8fe'],
      [13, 16, '#ea6f5d'],
      [17, 20, '#3ac288'],
    ];
    for (const [a, b, col] of fingerPaths) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
      ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
      ctx.stroke();
    }

    // Landmark nodes
    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tip planet badges
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const tip of FINGER_TIPS) {
      const p = landmarks[tip.idx];
      const x = p.x * w;
      const y = Math.max(14, p.y * h - 16);
      ctx.fillStyle = tip.color;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tip.label, x, y);
    }
  }

  // Draw automatically traced major palm lines
  if (showLines && lineResult) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const line of lineResult.lines) {
      if (line.points.length < 2) continue;

      const traceCurve = () => {
        ctx.beginPath();
        ctx.moveTo(line.points[0].x * w, line.points[0].y * h);
        for (let i = 1; i < line.points.length - 1; i++) {
          const xc = ((line.points[i].x + line.points[i + 1].x) * 0.5) * w;
          const yc = ((line.points[i].y + line.points[i + 1].y) * 0.5) * h;
          ctx.quadraticCurveTo(line.points[i].x * w, line.points[i].y * h, xc, yc);
        }
        const last = line.points[line.points.length - 1];
        ctx.lineTo(last.x * w, last.y * h);
      };

      const isFaint = line.level === 'FAINT';

      // Dark halo underneath for high contrast on all skin tones
      ctx.save();
      ctx.setLineDash(isFaint ? [6, 5] : []);
      ctx.strokeStyle = isFaint ? 'rgba(15, 23, 42, 0.45)' : 'rgba(15, 23, 42, 0.78)';
      ctx.lineWidth = isFaint ? 4.0 : 5.4;
      traceCurve();
      ctx.stroke();

      // Colored palm line stroke
      ctx.strokeStyle = line.color;
      ctx.globalAlpha = isFaint ? 0.65 : 0.95;
      ctx.lineWidth = isFaint ? 2.2 : 3.1;
      traceCurve();
      ctx.stroke();
      ctx.restore();

      // Compact pill label near the clearest segment
      const labelIdx =
        line.key === 'fateLine'
          ? Math.floor(line.points.length * 0.68)
          : line.key === 'lifeLine'
            ? Math.floor(line.points.length * 0.58)
            : Math.floor(line.points.length * 0.5);
      const anchor = line.points[Math.min(line.points.length - 1, labelIdx)];
      const tag = line.name.replace(' Line', '');
      ctx.font = 'bold 10px system-ui, sans-serif';
      const tw = ctx.measureText(tag).width + 10;
      const lx = Math.max(4, Math.min(w - tw - 4, anchor.x * w - tw * 0.5));
      const ly = Math.max(4, Math.min(h - 18, anchor.y * h - 16));

      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw, 15, 6);
      ctx.fill();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, lx + tw * 0.5, ly + 7.5);
    }
  }
}

function drawFaceOverlay(canvas: HTMLCanvasElement, img: HTMLImageElement, landmarks: Point3D[]) {
  const maxW = 540;
  const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.drawImage(img, 0, 0, w, h);

  // Subtle face oval contour
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  FACE_OVAL_CHAIN.forEach((idx, i) => {
    const p = landmarks[idx];
    if (i === 0) ctx.moveTo(p.x * w, p.y * h);
    else ctx.lineTo(p.x * w, p.y * h);
  });
  ctx.stroke();

  // Horizontal Samudrika thirds guides
  const xMin = Math.max(0, landmarks[234].x * w - 24);
  const xMax = Math.min(w, landmarks[454].x * w + 24);
  const thirds: [number, string][] = [
    [10, 'Upper proxy'],
    [168, 'Brow'],
    [2, 'Nose base'],
    [152, 'Chin'],
  ];
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [idx, label] of thirds) {
    const y = landmarks[idx].y * h;
    ctx.beginPath();
    ctx.moveTo(xMin, y);
    ctx.lineTo(xMax, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    const tw = ctx.measureText(label).width + 8;
    ctx.fillRect(Math.min(w - tw - 2, xMax + 4), y - 8, tw, 16);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(label, Math.min(w - tw + 2, xMax + 8), y + 4);
  }
  ctx.setLineDash([]);

  // Center vertical symmetry axis
  const cx = landmarks[1].x * w;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, landmarks[10].y * h);
  ctx.lineTo(cx, landmarks[152].y * h);
  ctx.stroke();

  // Width lines (cheekbone & jaw)
  const drawMeasure = (a: number, b: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(landmarks[a].x * w, landmarks[a].y * h);
    ctx.lineTo(landmarks[b].x * w, landmarks[b].y * h);
    ctx.stroke();
  };
  drawMeasure(234, 454, '#34d399');
  drawMeasure(172, 397, '#60a5fa');
}

function qualityBadge(status: ImageQualityReport['status']): string {
  if (status === 'GOOD') return 'badge-support';
  if (status === 'CAUTION') return 'badge-watch';
  return 'badge-friction';
}

export function SamudrikaTab({ chart }: SamudrikaTabProps) {
  const [sub, setSub] = useState<'HAND' | 'FACE'>('HAND');
  const [consentChecked, setConsentChecked] = useState(true);

  // Hand state
  const handCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const handImgRef = useRef<HTMLImageElement | null>(null);
  const handLandmarksRef = useRef<Point3D[] | null>(null);
  const [handUrl, setHandUrl] = useState<string | null>(null);
  const [handQuality, setHandQuality] = useState<ImageQualityReport | null>(null);
  const [handMetrics, setHandMetrics] = useState<HandGeometryMetrics | null>(null);
  const [palmLineResult, setPalmLineResult] = useState<PalmLineDetectionResult | null>(null);
  const [showLines, setShowLines] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showCreaseMap, setShowCreaseMap] = useState(false);
  const [handLoading, setHandLoading] = useState(false);
  const [handError, setHandError] = useState<string | null>(null);
  const [manualHandElement, setManualHandElement] = useState<ElementType | ''>('');
  const [lines, setLines] = useState<HandLineObservations>({
    heartLine: 'UNSET',
    headLine: 'UNSET',
    lifeLine: 'UNSET',
    fateLine: 'UNSET',
  });

  // Redraw palm overlay immediately when layer toggles change
  useEffect(() => {
    if (handCanvasRef.current && handImgRef.current && handLandmarksRef.current) {
      drawHandOverlay(
        handCanvasRef.current,
        handImgRef.current,
        handLandmarksRef.current,
        palmLineResult,
        showLines,
        showLandmarks,
      );
    }
  }, [palmLineResult, showLines, showLandmarks]);

  // Face state
  const faceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [faceUrl, setFaceUrl] = useState<string | null>(null);
  const [faceQuality, setFaceQuality] = useState<ImageQualityReport | null>(null);
  const [faceMetrics, setFaceMetrics] = useState<FaceGeometryMetrics | null>(null);
  const [faceLoading, setFaceLoading] = useState(false);
  const [faceError, setFaceError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (handUrl) URL.revokeObjectURL(handUrl);
      if (faceUrl) URL.revokeObjectURL(faceUrl);
    };
  }, [handUrl, faceUrl]);

  const clearHand = () => {
    if (handUrl) URL.revokeObjectURL(handUrl);
    handImgRef.current = null;
    handLandmarksRef.current = null;
    setHandUrl(null);
    setHandQuality(null);
    setHandMetrics(null);
    setPalmLineResult(null);
    setShowCreaseMap(false);
    setHandError(null);
    if (handCanvasRef.current) {
      const ctx = handCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, handCanvasRef.current.width, handCanvasRef.current.height);
    }
  };

  const clearFace = () => {
    if (faceUrl) URL.revokeObjectURL(faceUrl);
    setFaceUrl(null);
    setFaceQuality(null);
    setFaceMetrics(null);
    setFaceError(null);
    if (faceCanvasRef.current) {
      const ctx = faceCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, faceCanvasRef.current.width, faceCanvasRef.current.height);
    }
  };

  const handleHandUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !consentChecked) return;

    if (handUrl) URL.revokeObjectURL(handUrl);
    const nextUrl = URL.createObjectURL(file);
    handImgRef.current = null;
    handLandmarksRef.current = null;
    setHandUrl(nextUrl);
    setHandError(null);
    setHandMetrics(null);
    setPalmLineResult(null);
    setShowCreaseMap(false);
    setHandLoading(true);

    try {
      const img = await loadImageElement(nextUrl);
      const quality = assessImageQuality(img);
      setHandQuality(quality);

      const landmarker = await getHandLandmarker();
      const res = landmarker.detect(img);
      if (!res.landmarks || res.landmarks.length === 0) {
        if (handCanvasRef.current) {
          const maxW = 540;
          const sc = Math.min(1, maxW / Math.max(1, img.naturalWidth));
          handCanvasRef.current.width = Math.round(img.naturalWidth * sc);
          handCanvasRef.current.height = Math.round(img.naturalHeight * sc);
          handCanvasRef.current.getContext('2d')?.drawImage(img, 0, 0, handCanvasRef.current.width, handCanvasRef.current.height);
        }
        setHandError('No clear open palm detected. Place the palm flat, fingers gently separated, in even daylight, or use the manual element & lines selector below.');
        return;
      }

      const lms = res.landmarks[0];
      const handedness = res.handednesses?.[0]?.[0]?.categoryName ?? 'Hand';
      const metrics = analyzeHandLandmarks(lms, img.naturalWidth, img.naturalHeight, handedness);
      setHandMetrics(metrics);

      // Automatically trace major palm creases inside the normalized palm frame
      const detected = detectPalmLines(img, lms);
      handImgRef.current = img;
      handLandmarksRef.current = lms;
      setPalmLineResult(detected);
      setLines(detected.suggestedObservations);
      setShowLines(true);

      if (handCanvasRef.current) {
        drawHandOverlay(handCanvasRef.current, img, lms, detected, true, showLandmarks);
      }
    } catch (err) {
      setHandError(
        err instanceof Error
          ? `On-device vision could not load (${err.message}). Check network access for model download or use the manual selector below.`
          : 'Could not analyze palm photo.',
      );
    } finally {
      setHandLoading(false);
    }
  };

  const handleFaceUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !consentChecked) return;

    if (faceUrl) URL.revokeObjectURL(faceUrl);
    const nextUrl = URL.createObjectURL(file);
    setFaceUrl(nextUrl);
    setFaceError(null);
    setFaceMetrics(null);
    setFaceLoading(true);

    try {
      const img = await loadImageElement(nextUrl);
      const quality = assessImageQuality(img);
      setFaceQuality(quality);

      const landmarker = await getFaceLandmarker();
      const res = landmarker.detect(img);
      if (!res.faceLandmarks || res.faceLandmarks.length === 0) {
        if (faceCanvasRef.current) {
          const maxW = 540;
          const sc = Math.min(1, maxW / Math.max(1, img.naturalWidth));
          faceCanvasRef.current.width = Math.round(img.naturalWidth * sc);
          faceCanvasRef.current.height = Math.round(img.naturalHeight * sc);
          faceCanvasRef.current.getContext('2d')?.drawImage(img, 0, 0, faceCanvasRef.current.width, faceCanvasRef.current.height);
        }
        setFaceError('No clear front-facing face detected. Retake facing the camera directly in soft even light.');
        return;
      }

      const lms = res.faceLandmarks[0];
      const metrics = analyzeFaceLandmarks(lms, img.naturalWidth, img.naturalHeight);
      setFaceMetrics(metrics);
      if (faceCanvasRef.current) drawFaceOverlay(faceCanvasRef.current, img, lms);
    } catch (err) {
      setFaceError(
        err instanceof Error
          ? `On-device face analyzer could not load (${err.message}). Check network access for model download.`
          : 'Could not analyze face photo.',
      );
    } finally {
      setFaceLoading(false);
    }
  };

  const effectiveHandForCrossCheck = useMemo<HandGeometryMetrics | null>(() => {
    if (handMetrics) return handMetrics;
    if (!manualHandElement) return null;
    return {
      handedness: 'Manual',
      palmAspectRatio: 1,
      middleFingerToPalmRatio: 0.8,
      element: manualHandElement,
      elementLabel: HAND_ELEMENT_META[manualHandElement].label,
      elementMeaning: HAND_ELEMENT_META[manualHandElement].meaning,
      fingers: [],
      dominantFingerPlanet: 'Saturn',
      thumbToIndexBaseRatio: 1,
      ratio2D4D: 1,
      poseNote: 'Manual selection',
      poseOk: true,
    };
  }, [handMetrics, manualHandElement]);

  const crossChecks = useMemo(
    () => buildChartCrossCheck(chart, effectiveHandForCrossCheck, faceMetrics),
    [chart, effectiveHandForCrossCheck, faceMetrics],
  );

  const palmInterpretation = useMemo(() => {
    const confs: Partial<Record<keyof HandLineObservations, { level: 'STRONG' | 'MODERATE' | 'FAINT'; confidence: number }>> = {};
    if (palmLineResult) {
      for (const ln of palmLineResult.lines) {
        confs[ln.key] = { level: ln.level, confidence: ln.confidence };
      }
    }
    return buildPalmInterpretation(effectiveHandForCrossCheck, lines, confs, chart);
  }, [effectiveHandForCrossCheck, lines, palmLineResult, chart]);

  return (
    <div className="section-stack">
      {/* Privacy & Honest Scope Banner */}
      <div className="notice">
        <Lock size={16} color="#1e6b48" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: '0.84rem' }}>
          <strong>100% On-Device Privacy:</strong> Hand and face photos are processed strictly inside your browser memory.{' '}
          <strong>Images are never uploaded to any server or saved to your account.</strong> Clear anytime to wipe preview memory.
          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.8rem' }}>
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
              />
              I understand this analyzes geometric proportions for traditional Samudrika Shastra reflection only (not medical, legal, biometric ID, or fixed fate prediction).
            </label>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" className={`btn btn-sm ${sub === 'HAND' ? 'btn-primary' : ''}`} onClick={() => setSub('HAND')}>
          <Hand size={14} /> Hand Analysis (Hastarekha)
        </button>
        <button type="button" className={`btn btn-sm ${sub === 'FACE' ? 'btn-primary' : ''}`} onClick={() => setSub('FACE')}>
          <ScanFace size={14} /> Face Geometry (Samudrika)
        </button>
      </div>

      {/* PHASE A: HAND ANALYSIS */}
      {sub === 'HAND' && (
        <>
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <h2>Open Palm Photo</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                  Show your dominant palm flat in soft daylight (straight-on).
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <label className={`btn btn-primary btn-sm ${!consentChecked ? 'disabled' : ''}`} style={{ cursor: consentChecked ? 'pointer' : 'not-allowed', opacity: consentChecked ? 1 : 0.55 }}>
                  <Upload size={14} /> Upload Palm
                  <input type="file" accept="image/*" hidden disabled={!consentChecked} onChange={handleHandUpload} />
                </label>
                <label className={`btn btn-sm ${!consentChecked ? 'disabled' : ''}`} style={{ cursor: consentChecked ? 'pointer' : 'not-allowed', opacity: consentChecked ? 1 : 0.55 }}>
                  <Camera size={14} /> Camera
                  <input type="file" accept="image/*" capture="environment" hidden disabled={!consentChecked} onChange={handleHandUpload} />
                </label>
                {handUrl && (
                  <button type="button" className="btn btn-sm" onClick={clearHand} title="Clear photo from memory">
                    <Trash2 size={14} /> Clear
                  </button>
                )}
              </div>
            </div>

            {handLoading && (
              <div className="panel-subtle" style={{ textAlign: 'center', padding: 24, fontSize: '0.86rem' }}>
                Loading on-device palm landmark analyzer (first run downloads model once)...
              </div>
            )}

            <canvas
              ref={handCanvasRef}
              style={{
                display: handUrl && !handLoading ? 'block' : 'none',
                width: '100%',
                maxWidth: 540,
                height: 'auto',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                margin: '0 auto',
              }}
            />

            {palmLineResult && !handLoading && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${showLines ? 'btn-primary' : ''}`}
                    onClick={() => setShowLines((v) => !v)}
                  >
                    <Eye size={13} /> {showLines ? 'Hide Auto Lines' : 'Show Auto Lines'}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${showLandmarks ? 'btn-primary' : ''}`}
                    onClick={() => setShowLandmarks((v) => !v)}
                  >
                    {showLandmarks ? 'Hide Landmarks' : 'Show Landmarks'}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${showCreaseMap ? 'btn-primary' : ''}`}
                    onClick={() => setShowCreaseMap((v) => !v)}
                  >
                    {showCreaseMap ? 'Hide Crease Map' : 'Show Crease Map'}
                  </button>
                  <span className={`badge ${palmLineResult.overallClarity >= 60 ? 'badge-support' : 'badge-watch'}`}>
                    Clarity: {palmLineResult.overallClarity}%
                  </span>
                </div>

                <div className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <strong>Auto-Traced Major Lines:</strong> {palmLineResult.note}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 6 }}>
                    {palmLineResult.lines.map((ln) => (
                      <div
                        key={ln.key}
                        style={{
                          borderLeft: `3px solid ${ln.color}`,
                          paddingLeft: 8,
                          fontSize: '0.77rem',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong>{ln.name}</strong>
                          <span className={`badge ${ln.level === 'STRONG' ? 'badge-support' : ln.level === 'MODERATE' ? 'badge-watch' : 'badge-neutral'}`}>
                            {ln.level} · {ln.confidence}%
                          </span>
                        </div>
                        <div style={{ color: 'var(--ink-muted)', marginTop: 1 }}>{ln.summary}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {showCreaseMap && palmLineResult.creaseMapDataUrl && (
                  <div className="panel-subtle" style={{ textAlign: 'center' }}>
                    <div className="stat-label" style={{ marginBottom: 6 }}>
                      Normalized Palm Crease Filter Map (bright = dark crease detected)
                    </div>
                    <img
                      src={palmLineResult.creaseMapDataUrl}
                      alt="Detected palm crease map"
                      style={{ width: 200, height: 200, borderRadius: 6, border: '1px solid var(--border-subtle)', margin: '0 auto' }}
                    />
                  </div>
                )}
              </div>
            )}

            {!handUrl && !handLoading && (
              <div className="panel-subtle" style={{ textAlign: 'center', padding: 30, color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
                <Hand size={28} style={{ opacity: 0.45, marginBottom: 6 }} />
                <div>Upload or capture a clear flat palm photo to measure elemental hand type &amp; planetary finger ratios.</div>
                <div style={{ fontSize: '0.76rem', marginTop: 6 }}>No photo? Use the manual selector on the right.</div>
              </div>
            )}

            {handQuality && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.78rem' }}>
                  <span className={`badge ${qualityBadge(handQuality.status)}`}>Photo Quality: {handQuality.status}</span>
                  <span className="mono">{handQuality.width}×{handQuality.height}px · Brightness {handQuality.avgLuminance} · Sharpness {handQuality.sharpnessScore}/100</span>
                </div>
                {handQuality.issues.map((issue, i) => (
                  <div key={i} style={{ fontSize: '0.78rem', color: 'var(--moderate)' }}>• {issue}</div>
                ))}
              </div>
            )}

            {handError && (
              <div className="notice notice-warn" style={{ marginTop: 10 }}>
                <AlertTriangle size={16} />
                <span style={{ fontSize: '0.82rem' }}>{handError}</span>
              </div>
            )}
          </div>

          <div className="section-stack" style={{ marginTop: 0 }}>
            {/* Measured Hand Geometry */}
            <div className="panel">
              <h2>Measured Palm &amp; Finger Proportions</h2>
              {handMetrics ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                  <div className={`notice ${handMetrics.poseOk ? '' : 'notice-warn'}`}>
                    {handMetrics.poseOk ? <CheckCircle2 size={15} color="#1e6b48" /> : <AlertTriangle size={15} />}
                    <span style={{ fontSize: '0.8rem' }}>{handMetrics.poseNote}</span>
                  </div>

                  <div className="panel-subtle">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{handMetrics.elementLabel}</strong>
                      <span className="badge badge-accent">Dominant Finger: {handMetrics.dominantFingerPlanet}</span>
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{handMetrics.elementMeaning}</p>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                      Palm H/W: {handMetrics.palmAspectRatio} · Middle/Palm: {handMetrics.middleFingerToPalmRatio} · 2D:4D: {handMetrics.ratio2D4D} · Thumb/Index base: {handMetrics.thumbToIndexBaseRatio}
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Finger (Planet)</th>
                          <th>Ratio / Saturn</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {handMetrics.fingers.map((f) => (
                          <tr key={f.planet}>
                            <td>
                              <strong>{f.planet}</strong>
                              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{f.finger}</div>
                            </td>
                            <td className="mono">{f.ratioToSaturn.toFixed(3)}</td>
                            <td>
                              <span className={`badge ${f.status === 'Prominent' ? 'badge-support' : f.status === 'Balanced' ? 'badge-neutral' : 'badge-watch'}`}>
                                {f.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 10 }}>
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    Or manually select your classical hand shape if you prefer not to upload a photo:
                  </p>
                  <select
                    value={manualHandElement}
                    onChange={(e) => setManualHandElement(e.target.value as ElementType | '')}
                    aria-label="Manual hand element"
                  >
                    <option value="">Select hand element...</option>
                    {(Object.keys(HAND_ELEMENT_META) as ElementType[]).map((el) => (
                      <option key={el} value={el}>{HAND_ELEMENT_META[el].label}</option>
                    ))}
                  </select>
                  {manualHandElement && (
                    <p style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', marginTop: 8 }}>
                      {HAND_ELEMENT_META[manualHandElement].meaning}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Guided Major Lines Checklist (auto-populated from detected lines, editable by user) */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <h2>Major Palm Lines Assessment</h2>
                {palmLineResult && <span className="badge badge-support">Auto-Traced</span>}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                {palmLineResult
                  ? 'Pre-filled from the auto-traced creases on your photo. Adjust any dropdown if a shadow or faint crease needs correction:'
                  : 'Upload a flat palm photo to auto-trace major lines, or select traits directly below:'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {HAND_LINE_OPTIONS.map((group) => {
                  const selected = group.options.find((o) => o.value === lines[group.key]);
                  const autoLine = palmLineResult?.lines.find((l) => l.key === group.key);
                  return (
                    <div key={group.key} className="panel-subtle" style={autoLine ? { borderLeft: `3px solid ${autoLine.color}` } : undefined}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <label htmlFor={`line-${group.key}`} style={{ fontWeight: 600, fontSize: '0.82rem' }}>
                          {group.title}
                        </label>
                        {autoLine && (
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                            {lines[group.key] === autoLine.autoValue ? `auto (${autoLine.confidence}%)` : 'edited'}
                          </span>
                        )}
                      </div>
                      <select
                        id={`line-${group.key}`}
                        value={lines[group.key]}
                        onChange={(e) => setLines((prev) => ({ ...prev, [group.key]: e.target.value }))}
                      >
                        {group.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      {selected?.meaning && (
                        <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 5 }}>{selected.meaning}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        {palmInterpretation && (
          <div className="panel" style={{ borderLeft: '3px solid var(--accent)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <BookOpen size={17} color="var(--accent-ink)" />
                  <h2>Full Palm Analysis Interpretation</h2>
                </div>
                <div style={{ fontSize: '0.94rem', fontWeight: 600, color: 'var(--ink-primary)', marginTop: 4 }}>
                  {palmInterpretation.headline}
                </div>
              </div>
              <span className="badge badge-neutral">{palmInterpretation.dataBasisLabel}</span>
            </div>

            {palmInterpretation.caveat && (
              <div className="notice notice-warn" style={{ marginBottom: 12 }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: '0.82rem' }}>{palmInterpretation.caveat}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.88rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              {palmInterpretation.overview.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {/* 4 Life-Area Reading Cards */}
            <div className="two-col" style={{ gap: 10, marginBottom: 14 }}>
              {palmInterpretation.domains.map((dom) => (
                <div key={dom.domain} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="stat-label">{dom.domain}</span>
                    <span
                      className={`badge ${
                        dom.tag === 'Strong Tendency'
                          ? 'badge-support'
                          : dom.tag === 'Balanced'
                            ? 'badge-neutral'
                            : dom.tag === 'Adaptive'
                              ? 'badge-accent'
                              : 'badge-watch'
                      }`}
                    >
                      {dom.tag}
                    </span>
                  </div>
                  <strong style={{ fontSize: '0.92rem' }}>{dom.title}</strong>
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{dom.reading}</p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-primary)' }}>
                    <strong>Practical Focus:</strong> {dom.practicalTip}
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {dom.signals.join(' · ')}
                  </div>
                </div>
              ))}
            </div>

            {/* Notable Pair / Chart Combinations */}
            {palmInterpretation.combinations.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Sparkles size={15} color="var(--accent-ink)" />
                  <h3 style={{ fontSize: '0.92rem' }}>Notable Line &amp; Chart Combinations</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {palmInterpretation.combinations.map((combo, i) => (
                    <div key={i} className="panel-subtle" style={{ fontSize: '0.82rem' }}>
                      <strong>{combo.title}:</strong> {combo.summary}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Strengths & Watch-Outs */}
            <div className="two-col" style={{ gap: 10, marginBottom: 12 }}>
              <div className="layer-box">
                <div className="stat-label" style={{ marginBottom: 5 }}>Key Natural Strengths</div>
                {palmInterpretation.strengths.map((s, i) => (
                  <div key={i} style={{ fontSize: '0.8rem', color: 'var(--support)', display: 'flex', gap: 6, marginBottom: 3 }}>
                    <CheckCircle2 size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
              <div className="layer-box">
                <div className="stat-label" style={{ marginBottom: 5 }}>Mindful Watch-Outs</div>
                {palmInterpretation.watchOuts.map((w, i) => (
                  <div key={i} style={{ fontSize: '0.8rem', color: 'var(--moderate)', display: 'flex', gap: 6, marginBottom: 3 }}>
                    <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Balanced Elemental Habits */}
            <div className="panel-subtle" style={{ marginBottom: 10 }}>
              <div className="stat-label" style={{ marginBottom: 4 }}>Balanced Lifestyle &amp; Elemental Habits</div>
              {palmInterpretation.balancedHabits.map((h, i) => (
                <div key={i} style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: 2 }}>
                  • {h}
                </div>
              ))}
            </div>

            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{palmInterpretation.disclaimer}</p>
          </div>
        )}
        </>
      )}

      {/* PHASE B: FACE GEOMETRY */}
      {sub === 'FACE' && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <h2>Front-Facing Photo</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                  Neutral expression, straight-on gaze, soft even light.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <label className={`btn btn-primary btn-sm ${!consentChecked ? 'disabled' : ''}`} style={{ cursor: consentChecked ? 'pointer' : 'not-allowed', opacity: consentChecked ? 1 : 0.55 }}>
                  <Upload size={14} /> Upload Face
                  <input type="file" accept="image/*" hidden disabled={!consentChecked} onChange={handleFaceUpload} />
                </label>
                <label className={`btn btn-sm ${!consentChecked ? 'disabled' : ''}`} style={{ cursor: consentChecked ? 'pointer' : 'not-allowed', opacity: consentChecked ? 1 : 0.55 }}>
                  <Camera size={14} /> Camera
                  <input type="file" accept="image/*" capture="user" hidden disabled={!consentChecked} onChange={handleFaceUpload} />
                </label>
                {faceUrl && (
                  <button type="button" className="btn btn-sm" onClick={clearFace} title="Clear photo from memory">
                    <Trash2 size={14} /> Clear
                  </button>
                )}
              </div>
            </div>

            {faceLoading && (
              <div className="panel-subtle" style={{ textAlign: 'center', padding: 24, fontSize: '0.86rem' }}>
                Loading on-device face geometry analyzer (first run downloads model once)...
              </div>
            )}

            <canvas
              ref={faceCanvasRef}
              style={{
                display: faceUrl && !faceLoading ? 'block' : 'none',
                width: '100%',
                maxWidth: 540,
                height: 'auto',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                margin: '0 auto',
              }}
            />

            {!faceUrl && !faceLoading && (
              <div className="panel-subtle" style={{ textAlign: 'center', padding: 30, color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
                <ScanFace size={28} style={{ opacity: 0.45, marginBottom: 6 }} />
                <div>Upload or capture a straight-on photo to measure elemental face shape &amp; classical Samudrika vertical thirds.</div>
                <div style={{ fontSize: '0.76rem', marginTop: 6 }}>Stays 100% inside your browser — zero uploads.</div>
              </div>
            )}

            {faceQuality && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.78rem' }}>
                  <span className={`badge ${qualityBadge(faceQuality.status)}`}>Photo Quality: {faceQuality.status}</span>
                  <span className="mono">{faceQuality.width}×{faceQuality.height}px · Brightness {faceQuality.avgLuminance} · Sharpness {faceQuality.sharpnessScore}/100</span>
                </div>
                {faceQuality.issues.map((issue, i) => (
                  <div key={i} style={{ fontSize: '0.78rem', color: 'var(--moderate)' }}>• {issue}</div>
                ))}
              </div>
            )}

            {faceError && (
              <div className="notice notice-warn" style={{ marginTop: 10 }}>
                <AlertTriangle size={16} />
                <span style={{ fontSize: '0.82rem' }}>{faceError}</span>
              </div>
            )}
          </div>

          <div className="panel">
            <h2>Neutral Samudrika Geometric Proportions</h2>
            {faceMetrics ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
                <div className={`notice ${faceMetrics.poseOk ? '' : 'notice-warn'}`}>
                  {faceMetrics.poseOk ? <CheckCircle2 size={15} color="#1e6b48" /> : <AlertTriangle size={15} />}
                  <span style={{ fontSize: '0.8rem' }}>{faceMetrics.poseNote}</span>
                </div>

                <div className="panel-subtle">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{faceMetrics.faceShape} Profile</strong>
                    <span className="badge badge-accent">Element: {faceMetrics.element}</span>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{faceMetrics.elementMeaning}</p>
                  <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                    Width/Height: {faceMetrics.widthToHeightRatio} · Jaw/Cheek: {faceMetrics.jawToCheekRatio} · Forehead/Cheek: {faceMetrics.foreheadToCheekRatio}
                  </div>
                </div>

                <div className="panel-subtle">
                  <div className="stat-label" style={{ marginBottom: 6 }}>Classical Vertical Thirds (Upper uses forehead proxy)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8rem' }}>
                    {[
                      { label: 'Upper Third (Proxy)', pct: faceMetrics.thirdsPct.upperProxy, color: '#a65e1e' },
                      { label: 'Middle Third (Brow→Nose)', pct: faceMetrics.thirdsPct.middle, color: '#2b6cb0' },
                      { label: 'Lower Third (Nose→Chin)', pct: faceMetrics.thirdsPct.lower, color: '#1e6b48' },
                    ].map((row) => (
                      <div key={row.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                          <span>{row.label}</span>
                          <strong className="mono">{row.pct}%</strong>
                        </div>
                        <div className="score-bar-track">
                          <div className="score-bar-fill" style={{ width: `${row.pct}%`, backgroundColor: row.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 8 }}>
                    {faceMetrics.dominantThirdMeaning}
                  </p>
                </div>

                <div className="two-col">
                  <div className="panel-subtle">
                    <div className="stat-label">Eye Spacing Ratio</div>
                    <div className="stat-value mono">{faceMetrics.eyeSpacingRatio}×</div>
                    <div className="stat-sub">Inner gap ÷ avg eye width (~1.0 balanced)</div>
                  </div>
                  <div className="panel-subtle">
                    <div className="stat-label">Landmark Mirror Balance</div>
                    <div className="stat-value mono">{faceMetrics.symmetryPct}%</div>
                    <div className="stat-sub">Sensitive to camera tilt ({faceMetrics.yawSkewPct}% skew)</div>
                  </div>
                </div>

                <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  These figures describe neutral geometric ratios only. Samudrika Shastra interpretations are traditional/symbolic — they do not measure attractiveness, character, health, intelligence, or dated future events.
                </p>
              </div>
            ) : (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 10 }}>
                Upload a front-facing photo to view elemental face shape, vertical thirds balance, and eye-spacing proportions.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Cross-Check with Vedic Chart */}
      {crossChecks.length > 0 && (
        <div className="panel">
          <h2>Cross-Check: Samudrika Features vs. Vedic Birth Chart</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
            Compares your measured on-device proportions against your analyzed Lagna, Moon, Sun, and Shadbala strength.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {crossChecks.map((item, idx) => (
              <div key={idx} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.85rem' }}>{item.label}</strong>
                    <span className={`badge ${item.alignment === 'AGREES' ? 'badge-support' : item.alignment === 'COMPLEMENTARY' ? 'badge-watch' : 'badge-neutral'}`}>
                      {item.alignment}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{item.note}</p>
                </div>
                <div className="mono" style={{ fontSize: '0.77rem', color: 'var(--ink-primary)', textAlign: 'right' }}>
                  <div>{item.samudrikaValue}</div>
                  <div style={{ color: 'var(--ink-muted)' }}>{item.chartValue}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!chart && (effectiveHandForCrossCheck || faceMetrics) && (
        <div className="panel-subtle" style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
          Tip: Click <strong>Analyze Horoscope</strong> at the top to unlock automatic Shadbala &amp; elemental cross-checking against your birth chart.
        </div>
      )}
    </div>
  );
}
