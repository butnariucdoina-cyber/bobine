import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Upload,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  Move,
  Info,
  Target,
  Smartphone,
  Download,
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function smoothSignal(signal, radius) {
  if (!signal.length || radius <= 0) return [...signal];
  const out = new Array(signal.length).fill(0);
  for (let i = 0; i < signal.length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let j = i - radius; j <= i + radius; j += 1) {
      if (j >= 0 && j < signal.length) {
        sum += signal[j];
        count += 1;
      }
    }
    out[i] = sum / count;
  }
  return out;
}

function normalizeSignal(signal) {
  if (!signal.length) return [];
  const min = Math.min(...signal);
  const max = Math.max(...signal);
  const span = max - min || 1;
  return signal.map((v) => (v - min) / span);
}

function detectPeaks(signal, minDistance, prominence) {
  const peaks = [];
  for (let i = 1; i < signal.length - 1; i += 1) {
    const prev = signal[i - 1];
    const curr = signal[i];
    const next = signal[i + 1];
    if (!(curr > prev && curr >= next)) continue;

    const leftStart = Math.max(0, i - minDistance);
    const rightEnd = Math.min(signal.length - 1, i + minDistance);
    let leftMin = curr;
    let rightMin = curr;

    for (let l = leftStart; l <= i; l += 1) leftMin = Math.min(leftMin, signal[l]);
    for (let r = i; r <= rightEnd; r += 1) rightMin = Math.min(rightMin, signal[r]);

    const localProminence = curr - Math.max(leftMin, rightMin);
    if (localProminence < prominence) continue;

    const last = peaks[peaks.length - 1];
    if (last && i - last.index < minDistance) {
      if (curr > last.value) {
        peaks[peaks.length - 1] = { index: i, value: curr, prominence: localProminence };
      }
    } else {
      peaks.push({ index: i, value: curr, prominence: localProminence });
    }
  }
  return peaks;
}

function getGrayscaleAt(data, width, height, x, y) {
  const xi = Math.round(clamp(x, 0, width - 1));
  const yi = Math.round(clamp(y, 0, height - 1));
  const idx = (yi * width + xi) * 4;
  const r = data[idx];
  const g = data[idx + 1];
  const b = data[idx + 2];
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function analyzeTurns({
  imageData,
  imageWidth,
  imageHeight,
  p1,
  p2,
  stripWidth,
  smoothing,
  minDistance,
  prominence,
  mode,
}) {
  const length = Math.max(2, Math.floor(distance(p1, p2)));
  const samplesCount = Math.max(200, length * 2);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lineLength = Math.hypot(dx, dy) || 1;
  const uy = dy / lineLength;
  const px = -uy;
  const py = dx / lineLength;
  const halfStrip = Math.max(1, Math.floor(stripWidth / 2));

  const raw = [];
  for (let i = 0; i < samplesCount; i += 1) {
    const t = i / (samplesCount - 1);
    const cx = p1.x + dx * t;
    const cy = p1.y + dy * t;
    let sum = 0;
    let count = 0;

    for (let s = -halfStrip; s <= halfStrip; s += 1) {
      const sx = cx + px * s;
      const sy = cy + py * s;
      sum += getGrayscaleAt(imageData, imageWidth, imageHeight, sx, sy);
      count += 1;
    }

    raw.push(sum / count);
  }

  const oriented = mode === 'dark' ? raw.map((v) => 255 - v) : [...raw];
  const normalized = normalizeSignal(oriented);
  let smoothed = [...normalized];
  for (let i = 0; i < 2; i += 1) smoothed = smoothSignal(smoothed, smoothing);

  const peaks = detectPeaks(smoothed, minDistance, prominence);
  const peakPoints = peaks.map((peak) => {
    const t = peak.index / (samplesCount - 1);
    return {
      t,
      x: p1.x + dx * t,
      y: p1.y + dy * t,
      strength: peak.prominence,
    };
  });

  return {
    raw,
    normalized,
    smoothed,
    peaks,
    peakPoints,
    turns: peaks.length,
    lineLength,
  };
}

function SignalChart({ data, peaks }) {
  const width = 900;
  const height = 220;

  if (!data.length) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/60 px-4 text-center text-sm text-slate-500">
        Graficul semnalului va apărea după analiză.
      </div>
    );
  }

  const path = data
    .map((v, i) => {
      const x = (i / Math.max(1, data.length - 1)) * width;
      const y = height - v * (height - 20) - 10;
      return `${i === 0 ? 'M' : 'L'}${x},${y}`;
    })
    .join(' ');

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[220px] w-full overflow-visible rounded-2xl bg-slate-50">
        {[0.25, 0.5, 0.75].map((g) => (
          <line
            key={g}
            x1="0"
            x2={width}
            y1={height - g * (height - 20) - 10}
            y2={height - g * (height - 20) - 10}
            stroke="currentColor"
            className="text-slate-200"
            strokeWidth="1"
          />
        ))}
        <path d={path} fill="none" stroke="currentColor" className="text-slate-800" strokeWidth="2.5" />
        {peaks.map((peak, idx) => {
          const x = (peak.index / Math.max(1, data.length - 1)) * width;
          const y = height - peak.value * (height - 20) - 10;
          return <circle key={idx} cx={x} cy={y} r="4.5" className="fill-sky-500" />;
        })}
      </svg>
      <p className="mt-2 text-xs text-slate-500">Vârfurile albastre reprezintă spirele detectate pe linia de analiză.</p>
    </div>
  );
}

function ControlSlider({ label, value, min, max, step, onChange }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <label className="font-medium text-slate-700">{label}</label>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={onChange} className="w-full" />
    </div>
  );
}

function InstallBanner({ deferredPrompt, onInstall, onDismiss }) {
  if (!deferredPrompt) return null;

  return (
    <div className="rounded-[28px] border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <Plus className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <div className="font-semibold">Instalează aplicația pe telefon</div>
          <p className="mt-1 leading-6 text-sky-900">
            Browserul a permis instalarea. Apasă pe butonul de mai jos pentru a o adăuga pe ecranul principal.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={onInstall}
              className="rounded-2xl bg-sky-600 px-4 py-2.5 font-medium text-white shadow-sm transition hover:-translate-y-0.5"
            >
              Instalează acum
            </button>
            <button onClick={onDismiss} className="rounded-2xl border border-sky-200 bg-white px-4 py-2.5 font-medium text-sky-900">
              Mai târziu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const [imageSrc, setImageSrc] = useState(null);
  const [imageElement, setImageElement] = useState(null);
  const [displaySize, setDisplaySize] = useState({ width: 920, height: 520 });
  const [viewportWidth, setViewportWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1280);
  const [points, setPoints] = useState([]);
  const [draggingIndex, setDraggingIndex] = useState(null);
  const [stripWidth, setStripWidth] = useState(14);
  const [smoothing, setSmoothing] = useState(4);
  const [minDistance, setMinDistance] = useState(12);
  const [prominence, setProminence] = useState(0.12);
  const [mode, setMode] = useState('dark');
  const [analysis, setAnalysis] = useState(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  const isMobile = viewportWidth < 768;

  useEffect(() => {
    function handleResize() {
      setViewportWidth(window.innerWidth);
    }

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    function handleBeforeInstallPrompt(event) {
      event.preventDefault();
      setDeferredPrompt(event);
      setInstallDismissed(false);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  useEffect(() => {
    if (!imageSrc) return;
    const img = new Image();
    img.onload = () => {
      setImageElement(img);

      const horizontalPadding = viewportWidth < 640 ? 28 : viewportWidth < 1024 ? 48 : 96;
      const maxW = Math.min(920, Math.max(280, viewportWidth - horizontalPadding));
      const maxH = viewportWidth < 640 ? 380 : viewportWidth < 1024 ? 460 : 520;
      const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      const width = Math.round(img.width * ratio);
      const height = Math.round(img.height * ratio);

      setDisplaySize({ width, height });
      setPoints([
        { x: Math.round(width * 0.18), y: Math.round(height * 0.5) },
        { x: Math.round(width * 0.82), y: Math.round(height * 0.5) },
      ]);

      const offscreen = document.createElement('canvas');
      offscreen.width = img.width;
      offscreen.height = img.height;
      const ctx = offscreen.getContext('2d');
      ctx.drawImage(img, 0, 0);
      offscreenCanvasRef.current = offscreen;
    };
    img.src = imageSrc;
  }, [imageSrc, viewportWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageElement) return;

    canvas.width = displaySize.width;
    canvas.height = displaySize.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageElement, 0, 0, displaySize.width, displaySize.height);

    if (points.length === 2) {
      const [a, b] = points;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      const half = stripWidth / 2;

      ctx.save();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x + px * half, a.y + py * half);
      ctx.lineTo(b.x + px * half, b.y + py * half);
      ctx.lineTo(b.x - px * half, b.y - py * half);
      ctx.lineTo(a.x - px * half, a.y - py * half);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = 'rgba(2, 132, 199, 1)';
      ctx.lineWidth = isMobile ? 4 : 3;
      ctx.stroke();

      [a, b].forEach((p, idx) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, isMobile ? 12 : 9, 0, Math.PI * 2);
        ctx.fillStyle = idx === 0 ? 'rgba(15, 23, 42, 0.95)' : 'rgba(2, 132, 199, 0.95)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'white';
        ctx.stroke();
      });

      if (analysis?.peakPoints?.length) {
        analysis.peakPoints.forEach((p) => {
          const x = (p.x / imageElement.width) * displaySize.width;
          const y = (p.y / imageElement.height) * displaySize.height;
          ctx.beginPath();
          ctx.arc(x, y, isMobile ? 6 : 5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.95)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'white';
          ctx.stroke();
        });
      }
      ctx.restore();
    }
  }, [imageElement, displaySize, points, stripWidth, analysis, isMobile]);

  const canAnalyze = imageElement && points.length === 2;

  const metrics = useMemo(() => {
    if (!imageElement || points.length !== 2) return null;
    const displayLine = distance(points[0], points[1]);
    return {
      displayLine,
      approximatePitch: analysis?.turns ? (displayLine / analysis.turns).toFixed(1) : null,
    };
  }, [imageElement, points, analysis]);

  function mapDisplayPointToOriginal(point) {
    return {
      x: (point.x / displaySize.width) * imageElement.width,
      y: (point.y / displaySize.height) * imageElement.height,
    };
  }

  function handleUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result);
      setAnalysis(null);
    };
    reader.readAsDataURL(file);
  }

  function runAnalysis() {
    if (!canAnalyze || !offscreenCanvasRef.current) return;

    const offscreen = offscreenCanvasRef.current;
    const ctx = offscreen.getContext('2d');
    const img = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
    const p1 = mapDisplayPointToOriginal(points[0]);
    const p2 = mapDisplayPointToOriginal(points[1]);

    const result = analyzeTurns({
      imageData: img.data,
      imageWidth: offscreen.width,
      imageHeight: offscreen.height,
      p1,
      p2,
      stripWidth: Math.max(3, Math.round((stripWidth / displaySize.height) * imageElement.height)),
      smoothing,
      minDistance,
      prominence,
      mode,
    });

    setAnalysis(result);
  }

  function resetLine() {
    if (!imageElement) return;
    setPoints([
      { x: Math.round(displaySize.width * 0.18), y: Math.round(displaySize.height * 0.5) },
      { x: Math.round(displaySize.width * 0.82), y: Math.round(displaySize.height * 0.5) },
    ]);
    setAnalysis(null);
  }

  function resetAll() {
    setImageSrc(null);
    setImageElement(null);
    setPoints([]);
    setAnalysis(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function getCanvasPoint(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = event.touches?.[0]?.clientX ?? event.clientX;
    const clientY = event.touches?.[0]?.clientY ?? event.clientY;
    return {
      x: clamp(clientX - rect.left, 0, displaySize.width),
      y: clamp(clientY - rect.top, 0, displaySize.height),
    };
  }

  function updatePointFromEvent(event, draggingPointIndex = null) {
    if (!imageElement || points.length !== 2) return;
    const p = getCanvasPoint(event);
    const threshold = isMobile ? 28 : 18;

    if (draggingPointIndex !== null) {
      setPoints((prev) => {
        const next = [...prev];
        next[draggingPointIndex] = p;
        return next;
      });
      setAnalysis(null);
      return;
    }

    const idx = points.findIndex((point) => distance(point, p) <= threshold);
    if (idx !== -1) {
      setDraggingIndex(idx);
      return;
    }

    const d0 = distance(points[0], p);
    const d1 = distance(points[1], p);
    const replaceIndex = d0 <= d1 ? 0 : 1;
    setPoints((prev) => {
      const next = [...prev];
      next[replaceIndex] = p;
      return next;
    });
    setAnalysis(null);
  }

  function handleCanvasPointerDown(event) {
    updatePointFromEvent(event, null);
  }

  function handleCanvasPointerMove(event) {
    if (draggingIndex === null) return;
    updatePointFromEvent(event, draggingIndex);
  }

  function handleCanvasPointerUp() {
    setDraggingIndex(null);
  }

  async function installApp() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  const controls = (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <label className="font-medium text-slate-700">Mod detecție</label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setMode('dark');
              setAnalysis(null);
            }}
            className={`rounded-2xl px-3 py-3 text-sm font-medium transition ${
              mode === 'dark' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Spire întunecate
          </button>
          <button
            onClick={() => {
              setMode('bright');
              setAnalysis(null);
            }}
            className={`rounded-2xl px-3 py-3 text-sm font-medium transition ${
              mode === 'bright' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Spire luminoase
          </button>
        </div>
      </div>

      <ControlSlider label="Lățime bandă analizată" value={stripWidth} min={4} max={36} step={1} onChange={(e) => {
        setStripWidth(Number(e.target.value));
        setAnalysis(null);
      }} />
      <ControlSlider label="Netezire" value={smoothing} min={1} max={10} step={1} onChange={(e) => {
        setSmoothing(Number(e.target.value));
        setAnalysis(null);
      }} />
      <ControlSlider label="Distanță minimă între vârfuri" value={minDistance} min={4} max={40} step={1} onChange={(e) => {
        setMinDistance(Number(e.target.value));
        setAnalysis(null);
      }} />
      <ControlSlider label="Prominență minimă" value={prominence} min={0.02} max={0.35} step={0.01} onChange={(e) => {
        setProminence(Number(e.target.value));
        setAnalysis(null);
      }} />

      {!isMobile && (
        <div className="flex gap-2 pt-1">
          <button
            onClick={runAnalysis}
            disabled={!canAnalyze}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            Analizează imaginea
          </button>
          <button
            onClick={resetLine}
            disabled={!imageElement}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Resetează linia
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-sky-50 px-3 py-4 text-slate-900 sm:px-4 sm:py-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 xl:gap-6">
        <InstallBanner
          deferredPrompt={!installDismissed ? deferredPrompt : null}
          onInstall={installApp}
          onDismiss={() => setInstallDismissed(true)}
        />

        <div className="grid gap-4 xl:grid-cols-[1.4fr_0.95fr] xl:gap-6">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:p-5"
          >
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700">
                  <Smartphone className="h-3.5 w-3.5" />
                  Versiune optimizată pentru telefon
                </div>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Încarcă o poză și estimează automat câte spire are bobina</h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                  Trasezi o linie peste zona cu spire, iar aplicația numără automat vârfurile detectate. Funcționează cel mai bine pentru imagini clare, din lateral, cu contrast bun.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:-translate-y-0.5"
                >
                  <Upload className="h-4 w-4" />
                  Încarcă imagine
                </button>
                <button
                  onClick={resetAll}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </button>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </div>

            <div className="mt-4 rounded-[28px] border border-slate-200 bg-slate-50 p-2.5 sm:mt-5 sm:p-3">
              {!imageElement ? (
                <div className="flex min-h-[300px] flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-300 bg-white px-5 py-8 text-center sm:min-h-[420px]">
                  <Upload className="mb-4 h-10 w-10 text-slate-400" />
                  <h2 className="text-lg font-semibold">Încarcă o fotografie cu bobina</h2>
                  <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Ideal: poză făcută din lateral, fără reflexii puternice, cu spirele separate vizibil.</p>
                </div>
              ) : (
                <div className="relative">
                  <canvas
                    ref={canvasRef}
                    width={displaySize.width}
                    height={displaySize.height}
                    className="mx-auto touch-none rounded-[22px] bg-white shadow-sm"
                    style={{ width: displaySize.width, height: displaySize.height, maxWidth: '100%' }}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerLeave={handleCanvasPointerUp}
                  />
                  <div className="mt-3 grid gap-2 text-xs text-slate-500 sm:flex sm:flex-wrap sm:items-center">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 shadow-sm">
                      <Move className="h-3.5 w-3.5" />
                      Mută capetele liniei cu degetul
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-2 shadow-sm">
                      <Target className="h-3.5 w-3.5" />
                      Linia trebuie trasată perpendicular pe spire
                    </div>
                  </div>
                </div>
              )}
            </div>

            {isMobile && imageElement && (
              <div className="mt-4 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm xl:hidden">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <SlidersHorizontal className="h-4 w-4" />
                  Reglaje analiză
                </div>
                {controls}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            className="space-y-4 sm:space-y-6"
          >
            <div className="hidden rounded-[28px] border border-white/70 bg-white/85 p-5 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur xl:block">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <SlidersHorizontal className="h-4 w-4" />
                Reglaje analiză
              </div>
              {controls}
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Info className="h-4 w-4" />
                Rezultat
              </div>

              {analysis ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-3xl bg-slate-900 p-4 text-white">
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-300">Spire detectate</div>
                      <div className="mt-2 text-4xl font-semibold">{analysis.turns}</div>
                    </div>
                    <div className="rounded-3xl bg-slate-100 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Lungime linie</div>
                      <div className="mt-2 text-2xl font-semibold text-slate-900">{metrics?.displayLine?.toFixed(0)} px</div>
                    </div>
                    <div className="rounded-3xl bg-slate-100 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Pas mediu</div>
                      <div className="mt-2 text-2xl font-semibold text-slate-900">{metrics?.approximatePitch ? `${metrics.approximatePitch} px` : '—'}</div>
                    </div>
                  </div>
                  <SignalChart data={analysis.smoothed} peaks={analysis.peaks} />
                </div>
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
                  După ce încarci poza, poziționează linia peste bobină și apasă <strong>Analizează imaginea</strong>.
                </div>
              )}
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Download className="h-4 w-4" />
                Cum o pui pe telefon
              </div>
              <div className="space-y-3 text-sm leading-6 text-slate-600">
                <div className="rounded-2xl bg-slate-50 p-3">1. Rulezi proiectul local sau îl publici pe Vercel ori Netlify.</div>
                <div className="rounded-2xl bg-slate-50 p-3">2. Deschizi linkul din Chrome sau Safari pe telefon.</div>
                <div className="rounded-2xl bg-slate-50 p-3">3. Alegi <strong>Add to Home Screen</strong> sau <strong>Adaugă pe ecranul principal</strong>.</div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">Această versiune include manifest și service worker, deci este pregătită pentru instalare ca PWA.</div>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:p-5">
              <h3 className="text-sm font-semibold text-slate-900">Sfaturi pentru rezultate mai bune</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                <li>• Trasează linia perpendicular pe direcția spirelor, nu de-a lungul lor.</li>
                <li>• Dacă numărul este prea mare, crește prominența sau distanța minimă dintre vârfuri.</li>
                <li>• Dacă numărul este prea mic, scade prominența sau schimbă modul între întunecat și luminos.</li>
                <li>• Pentru bobine suprapuse, reflexii sau perspective puternice, e util un decupaj înainte de numărare.</li>
              </ul>
            </div>

            <div className="rounded-[28px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm sm:p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  Proiectul este pregătit pentru descărcare, rulare locală și publicare. După publicare, îl poți instala pe telefon ca aplicație web.
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {isMobile && (
        <div className="sticky bottom-0 z-20 mt-4 border-t border-slate-200 bg-white/90 px-1 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-7xl gap-2">
            <button
              onClick={runAnalysis}
              disabled={!canAnalyze}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Analizează imaginea
            </button>
            <button
              onClick={resetLine}
              disabled={!imageElement}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-medium text-slate-700 disabled:opacity-50"
            >
              Reset linie
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
