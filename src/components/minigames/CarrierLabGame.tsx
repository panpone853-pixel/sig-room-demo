import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, Check } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface CarrierLabGameProps {
  onComplete: (score: number, summary: string) => void;
  bestScore: number;
}

interface WaveformParams {
  freq: number; // 240 - 980 kHz
  duty: number; // 15 - 85 %
  rate: number; // 2 - 9 Hz
}

function makeTarget(): WaveformParams {
  return {
    freq: Math.round((320 + Math.random() * 540) / 10) * 10,
    duty: Math.round((24 + Math.random() * 52) / 2) * 2,
    rate: Number((3.0 + Math.random() * 4.8).toFixed(1)),
  };
}

function computeMatchScore(a: WaveformParams, b: WaveformParams): number {
  const fErr = Math.abs(a.freq - b.freq) / 740;
  const dErr = Math.abs(a.duty - b.duty) / 70;
  const rErr = Math.abs(a.rate - b.rate) / 7;
  const combined = (fErr * 0.4 + dErr * 0.34 + rErr * 0.26) * 100;
  return Math.max(0, Math.min(100, Math.round(100 - combined * 1.45)));
}

export function CarrierLabGame({ onComplete, bestScore }: CarrierLabGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState<WaveformParams>(() => makeTarget());
  const [player, setPlayer] = useState<WaveformParams>({ freq: 520, duty: 50, rate: 4.5 });
  const [previewAudio, setPreviewAudio] = useState(false);
  const [lockedResult, setLockedResult] = useState<{ score: number; summary: string } | null>(null);

  const matchPct = useMemo(() => computeMatchScore(player, target), [player, target]);

  // Stop audio preview on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopCarrierPreview();
    };
  }, []);

  useEffect(() => {
    if (previewAudio && !lockedResult) {
      const normFreq = (player.freq - 240) / 740;
      soundEngine.updateCarrierPreview(normFreq, player.duty / 100);
    }
  }, [previewAudio, player, lockedResult]);

  const toggleAudio = () => {
    soundEngine.playClick(540);
    if (previewAudio) {
      soundEngine.stopCarrierPreview();
      setPreviewAudio(false);
    } else {
      const normFreq = (player.freq - 240) / 740;
      soundEngine.startCarrierPreview(normFreq, player.duty / 100);
      setPreviewAudio(true);
    }
  };

  // Live dual-trace CRT oscilloscope drawing loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    let last = performance.now();

    const drawTrace = (
      params: WaveformParams,
      stroke: string,
      lineWidth: number,
      dashed: boolean,
      scroll: number,
    ) => {
      const w = canvas.width;
      const h = canvas.height;
      const mid = h / 2;
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash(dashed ? [6, 5] : []);
      ctx.beginPath();
      const dutyFrac = params.duty / 100;
      const carrierCycles = 4 + ((params.freq - 240) / 740) * 16;
      const pulseEnvCycles = params.rate * 0.48;
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const envPos = ((t * pulseEnvCycles + scroll * 0.25) % 1 + 1) % 1;
        const gate = envPos < dutyFrac ? 1 : 0.08;
        const carrier = Math.sin((t * carrierCycles + scroll * 0.8) * Math.PI * 2);
        const y = mid - carrier * gate * (h * 0.36);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      phase += dt;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#0c1412';
      ctx.fillRect(0, 0, w, h);

      // Subtle phosphor graticule grid
      ctx.strokeStyle = 'rgba(124, 224, 195, 0.12)';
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
      // Center axis
      ctx.strokeStyle = 'rgba(124, 224, 195, 0.26)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Target dashed reference trace
      drawTrace(target, 'rgba(124, 224, 195, 0.85)', 2.4, true, phase * 0.45);
      // Player live amber trace
      drawTrace(player, matchPct >= 92 ? '#7ce0c3' : '#d99b4a', 2.8, false, phase * 0.45);

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [target, player, matchPct]);

  const handleLock = () => {
    soundEngine.stopCarrierPreview();
    setPreviewAudio(false);
    const summary = `Locked at ${player.freq} kHz, ${player.duty}% pulse width, ${player.rate.toFixed(1)} Hz pulse rate (${matchPct}% match to ${target.freq} kHz reference).`;
    setLockedResult({ score: matchPct, summary });
    if (matchPct >= 75) {
      soundEngine.playComplete();
    } else {
      soundEngine.playHit(false);
    }
    onComplete(matchPct, summary);
  };

  const handleReset = () => {
    soundEngine.playClick(480);
    setTarget(makeTarget());
    setPlayer({ freq: 520, duty: 50, rate: 4.5 });
    setLockedResult(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#eceae4]/70">
        <div className="flex items-center gap-3">
          <span>Target: dashed teal trace</span>
          <span aria-hidden="true">·</span>
          <span>Live output: solid amber trace</span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular">
          <span className={matchPct >= 90 ? 'text-[#7ce0c3]' : 'text-[#d99b4a]'}>
            Match {matchPct}%
          </span>
          {bestScore > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Best {bestScore}%</span>
            </>
          )}
        </div>
      </div>

      <div className="rounded-lg overflow-hidden border border-[#eceae4]/12 bg-[#0c1412]">
        <canvas ref={canvasRef} width={720} height={240} className="w-full h-52 sm:h-60 block" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-1">
        <label className="space-y-2.5 block">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[#eceae4]/80 font-medium">Carrier frequency</span>
            <span className="font-mono-tabular text-[#d99b4a]">{player.freq} kHz</span>
          </div>
          <input
            type="range"
            min={240}
            max={980}
            step={10}
            value={player.freq}
            disabled={!!lockedResult}
            onChange={(e) => setPlayer((p) => ({ ...p, freq: Number(e.target.value) }))}
            className="instrument-slider"
          />
        </label>

        <label className="space-y-2.5 block">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[#eceae4]/80 font-medium">Pulse width</span>
            <span className="font-mono-tabular text-[#d99b4a]">{player.duty}%</span>
          </div>
          <input
            type="range"
            min={15}
            max={85}
            step={1}
            value={player.duty}
            disabled={!!lockedResult}
            onChange={(e) => setPlayer((p) => ({ ...p, duty: Number(e.target.value) }))}
            className="instrument-slider"
          />
        </label>

        <label className="space-y-2.5 block">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[#eceae4]/80 font-medium">Repetition rate</span>
            <span className="font-mono-tabular text-[#d99b4a]">{player.rate.toFixed(1)} Hz</span>
          </div>
          <input
            type="range"
            min={2}
            max={9}
            step={0.1}
            value={player.rate}
            disabled={!!lockedResult}
            onChange={(e) => setPlayer((p) => ({ ...p, rate: Number(e.target.value) }))}
            className="instrument-slider"
          />
        </label>
      </div>

      {lockedResult ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#eceae4]/10">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#7ce0c3] font-mono-tabular">
              Signal recorded · {lockedResult.score}% alignment
            </div>
            <p className="text-xs text-[#eceae4]/75 leading-relaxed">{lockedResult.summary}</p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#eceae4]/20 text-[#eceae4] hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New target
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#eceae4]/10">
          <button
            type="button"
            onClick={toggleAudio}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-[#eceae4]/16 text-[#eceae4]/85 hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap cursor-pointer"
          >
            {previewAudio ? <Volume2 className="w-3.5 h-3.5 text-[#d99b4a]" /> : <VolumeX className="w-3.5 h-3.5" />}
            {previewAudio ? 'Stop tone' : 'Preview tone'}
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-md bg-[#d99b4a] text-[#14161c] hover:bg-[#e5aa5b] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Lock signal
          </button>
        </div>
      )}
    </div>
  );
}
