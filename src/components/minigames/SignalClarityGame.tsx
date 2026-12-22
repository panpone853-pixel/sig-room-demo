import { MouseEvent, useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface SignalClarityGameProps {
  onComplete: (score: number, summary: string) => void;
  bestScore: number;
}

interface ProbeSample {
  x: number; // 0..1
  y: number; // 0..1
  clarity: number; // 0..100
  zone: string;
}

interface Hotspot {
  x: number;
  y: number;
  optimalAtten: number; // 0..100
  label: string;
}

const LOCATIONS: Hotspot[] = [
  { x: 0.27, y: 0.36, optimalAtten: 38, label: 'Silver Lake shore' },
  { x: 0.56, y: 0.72, optimalAtten: 62, label: 'Ruby Road bend' },
  { x: 0.74, y: 0.29, optimalAtten: 78, label: 'Flight corridor east' },
];

function zoneNameAt(x: number, y: number): string {
  const distLake = Math.hypot(x - 0.27, y - 0.36);
  const distRoad = Math.abs(y - (0.8 - x * 0.14));
  const distFlight = Math.abs(y - (0.14 + x * 0.22));
  if (distLake < 0.22) return 'Silver Lake';
  if (distFlight < 0.13) return 'Flight Corridor';
  if (distRoad < 0.14) return 'Ruby Road';
  return 'Ridge sector';
}

export function SignalClarityGame({ onComplete, bestScore }: SignalClarityGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState<Hotspot>(() => LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)]);
  const [attenuation, setAttenuation] = useState(50);
  const [samples, setSamples] = useState<ProbeSample[]>([]);
  const [lockedResult, setLockedResult] = useState<{ score: number; summary: string } | null>(null);

  const bestSample = samples.reduce<ProbeSample | null>(
    (acc, s) => (!acc || s.clarity > acc.clarity ? s : acc),
    null,
  );

  const computeClarity = (x: number, y: number, atten: number): number => {
    const dist = Math.hypot(x - target.x, y - target.y);
    const spatialScore = Math.max(0, 1 - dist / 0.62);
    const attenPenalty = Math.abs(atten - target.optimalAtten) / 140;
    const raw = (spatialScore * 0.82 + 0.18 * (1 - attenPenalty)) - attenPenalty * 0.45;
    return Math.round(Math.max(4, Math.min(100, raw * 100)));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#141d26';
    ctx.fillRect(0, 0, w, h);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(236, 234, 228, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 10) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += h / 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Contour ellipses
    ctx.strokeStyle = 'rgba(92, 164, 207, 0.22)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.27, h * 0.36, i * 42, i * 28, -0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.72, h * 0.66, i * 38, i * 24, 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Silver Lake fill
    ctx.fillStyle = 'rgba(54, 122, 164, 0.42)';
    ctx.beginPath();
    ctx.ellipse(w * 0.27, h * 0.36, 98, 60, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Ruby Road dashed vector
    ctx.strokeStyle = '#d99b4a';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.84);
    ctx.quadraticCurveTo(w * 0.46, h * 0.64, w * 0.94, h * 0.72);
    ctx.stroke();

    // Flight Corridor path
    ctx.strokeStyle = 'rgba(236, 234, 228, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.14);
    ctx.lineTo(w * 0.92, h * 0.36);
    ctx.stroke();
    ctx.setLineDash([]);

    // Labels
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#dce8ef';
    ctx.fillText('SILVER LAKE', w * 0.19, h * 0.37);
    ctx.fillStyle = '#efc078';
    ctx.fillText('RUBY ROAD', w * 0.47, h * 0.79);
    ctx.fillStyle = 'rgba(236,234,228,0.78)';
    ctx.fillText('AIRCRAFT CORRIDOR', w * 0.58, h * 0.22);

    // Reveal true hotspot if locked
    if (lockedResult) {
      ctx.strokeStyle = '#7ce0c3';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(target.x * w, target.y * h, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Plotted sample points
    samples.forEach((s) => {
      const px = s.x * w;
      const py = s.y * h;
      const radius = 10 + (s.clarity / 100) * 28;
      const color =
        s.clarity >= 82 ? '#7ce0c3' : s.clarity >= 58 ? '#d99b4a' : '#8598a8';
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fillStyle = `${color}28`;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.fillStyle = '#eceae4';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText(`${s.clarity}%`, px + 8, py - 8);
    });
  }, [samples, target, lockedResult]);

  const handleCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (lockedResult) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / rect.height));
    const clarity = computeClarity(x, y, attenuation);
    soundEngine.playPing(clarity / 100);
    setSamples((prev) => [...prev.slice(-11), { x, y, clarity, zone: zoneNameAt(x, y) }]);
  };

  const handleLock = () => {
    if (!bestSample) return;
    const summary = `Best clarity of ${bestSample.clarity}% isolated in ${bestSample.zone} at ${attenuation}% aircraft attenuation (true peak: ${target.label}, optimal attenuation ${target.optimalAtten}%).`;
    setLockedResult({ score: bestSample.clarity, summary });
    if (bestSample.clarity >= 78) soundEngine.playComplete();
    else soundEngine.playHit(false);
    onComplete(bestSample.clarity, summary);
  };

  const handleReset = () => {
    soundEngine.playClick(500);
    setTarget(LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)]);
    setSamples([]);
    setAttenuation(50);
    setLockedResult(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#eceae4]/75 font-mono-tabular">
        <span>Click the map to sample signal clarity ({samples.length} readings)</span>
        <div className="flex items-center gap-3">
          <span className={bestSample && bestSample.clarity >= 82 ? 'text-[#7ce0c3]' : 'text-[#5ca4cf]'}>
            Best reading {bestSample ? `${bestSample.clarity}%` : '—'}
          </span>
          {bestScore > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Record {bestScore}%</span>
            </>
          )}
        </div>
      </div>

      <div className="rounded-lg overflow-hidden border border-[#eceae4]/12 bg-[#141d26]">
        <canvas
          ref={canvasRef}
          width={720}
          height={310}
          onClick={handleCanvasClick}
          className="w-full h-60 sm:h-64 block cursor-crosshair"
        />
      </div>

      <label className="block space-y-2">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-[#eceae4]/85 font-medium">Aircraft attenuation shielding</span>
          <span className="font-mono-tabular text-[#5ca4cf]">{attenuation}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={attenuation}
          disabled={!!lockedResult}
          onChange={(e) => setAttenuation(Number(e.target.value))}
          className="instrument-slider"
        />
      </label>

      {lockedResult ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#eceae4]/10">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#7ce0c3] font-mono-tabular">
              Bearing logged · {lockedResult.score}% clarity
            </div>
            <p className="text-xs text-[#eceae4]/75 leading-relaxed">{lockedResult.summary}</p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#eceae4]/20 text-[#eceae4] hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New sweep
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#eceae4]/10">
          <span className="text-xs text-[#eceae4]/60">
            Adjust shielding and resample to improve your peak reading.
          </span>
          <button
            type="button"
            onClick={handleLock}
            disabled={!bestSample}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-md bg-[#5ca4cf] text-[#0e161d] hover:bg-[#72b5dc] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Lock coordinates
          </button>
        </div>
      )}
    </div>
  );
}
