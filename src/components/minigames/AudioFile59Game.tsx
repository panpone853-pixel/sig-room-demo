import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface AudioFile59GameProps {
  onComplete: (score: number, summary: string) => void;
  bestScore: number;
}

interface SpikeNote {
  id: number;
  time: number; // seconds from start
  label: string;
  amp: number;
  state: 'pending' | 'perfect' | 'good' | 'miss';
}

const PHRASE_SPIKES: Array<{ time: number; label: string; amp: number }> = [
  { time: 1.8, label: '“check”', amp: 0.78 },
  { time: 3.3, label: '“channel”', amp: 0.92 },
  { time: 4.9, label: '“five”', amp: 0.85 },
  { time: 6.2, label: '“nine”', amp: 0.98 },
  { time: 7.9, label: '“clear”', amp: 0.8 },
  { time: 9.4, label: '“north”', amp: 0.9 },
  { time: 10.9, label: '“ridge”', amp: 0.86 },
  { time: 12.6, label: '“copy”', amp: 0.95 },
];

const DURATION = 14.2;

export function AudioFile59Game({ onComplete, bestScore }: AudioFile59GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [feedback, setFeedback] = useState<string>('Press Start tape, then tap Space or Capture as each phrase spike crosses the center line.');
  const [stats, setStats] = useState({ perfect: 0, good: 0, miss: 0, score: 0 });
  const [capturedWords, setCapturedWords] = useState<string[]>([]);

  const stateRef = useRef({
    elapsed: 0,
    running: false,
    notes: [] as SpikeNote[],
    perfect: 0,
    good: 0,
    miss: 0,
    flash: 0,
    flashColor: '#7ce0c3',
  });

  const buildNotes = (): SpikeNote[] =>
    PHRASE_SPIKES.map((s, i) => ({
      id: i,
      time: s.time,
      label: s.label,
      amp: s.amp,
      state: 'pending',
    }));

  const finalizeRun = useCallback(() => {
    const st = stateRef.current;
    st.running = false;
    const score = Math.round(((st.perfect * 1 + st.good * 0.65) / PHRASE_SPIKES.length) * 100);
    setStats({ perfect: st.perfect, good: st.good, miss: st.miss, score });
    setPhase('done');
    const summary = `Captured ${st.perfect} exact and ${st.good} partial spikes out of ${PHRASE_SPIKES.length} phrase markers (${score}% accuracy).`;
    setFeedback(summary);
    if (score >= 70) soundEngine.playComplete();
    else soundEngine.playHit(false);
    onComplete(score, summary);
  }, [onComplete]);

  const handleCapture = useCallback(() => {
    const st = stateRef.current;
    if (!st.running) return;
    let best: SpikeNote | null = null;
    let bestDelta = Infinity;
    for (const n of st.notes) {
      if (n.state !== 'pending') continue;
      const delta = Math.abs(n.time - st.elapsed);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = n;
      }
    }
    if (best && bestDelta <= 0.16) {
      best.state = 'perfect';
      st.perfect += 1;
      st.flash = 1;
      st.flashColor = '#7ce0c3';
      soundEngine.playHit(true);
      setFeedback(`Exact capture on ${best.label}`);
      setCapturedWords((prev) => [...prev, best!.label]);
    } else if (best && bestDelta <= 0.34) {
      best.state = 'good';
      st.good += 1;
      st.flash = 0.7;
      st.flashColor = '#d99b4a';
      soundEngine.playHit(false);
      setFeedback(`Close capture on ${best.label}`);
      setCapturedWords((prev) => [...prev, best!.label]);
    } else {
      st.flash = 0.6;
      st.flashColor = '#d16d62';
      soundEngine.playMiss();
      setFeedback('Off-beat capture');
    }
    const score = Math.round(((st.perfect * 1 + st.good * 0.65) / PHRASE_SPIKES.length) * 100);
    setStats({ perfect: st.perfect, good: st.good, miss: st.miss, score });
  }, []);

  const startTape = () => {
    soundEngine.playClick(600);
    stateRef.current = {
      elapsed: 0,
      running: true,
      notes: buildNotes(),
      perfect: 0,
      good: 0,
      miss: 0,
      flash: 0,
      flashColor: '#7ce0c3',
    };
    setStats({ perfect: 0, good: 0, miss: 0, score: 0 });
    setCapturedWords([]);
    setFeedback('Listening to tape. Strike Space on each spike.');
    setPhase('playing');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && stateRef.current.running) {
        e.preventDefault();
        handleCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCapture]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    const pxPerSec = 148;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      if (st.running) {
        st.elapsed += dt;
        // Mark missed spikes
        for (const n of st.notes) {
          if (n.state === 'pending' && st.elapsed - n.time > 0.36) {
            n.state = 'miss';
            st.miss += 1;
            soundEngine.playMiss();
            setStats({
              perfect: st.perfect,
              good: st.good,
              miss: st.miss,
              score: Math.round(((st.perfect * 1 + st.good * 0.65) / PHRASE_SPIKES.length) * 100),
            });
            setFeedback(`Missed spike ${n.label}`);
          }
        }
        if (st.elapsed >= DURATION) {
          finalizeRun();
        }
      }
      st.flash = Math.max(0, st.flash - dt * 3.5);

      const w = canvas.width;
      const h = canvas.height;
      const mid = h / 2;
      const gateX = w * 0.34;

      ctx.fillStyle = '#0e1318';
      ctx.fillRect(0, 0, w, h);

      // Subtle tape track ruling
      ctx.strokeStyle = 'rgba(236, 234, 228, 0.06)';
      ctx.lineWidth = 1;
      for (let y = 32; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Gate zone band
      ctx.fillStyle = 'rgba(99, 179, 159, 0.09)';
      ctx.fillRect(gateX - 24, 0, 48, h);
      if (st.flash > 0.01) {
        ctx.fillStyle = st.flashColor;
        ctx.globalAlpha = st.flash * 0.24;
        ctx.fillRect(gateX - 26, 0, 52, h);
        ctx.globalAlpha = 1;
      }

      // Ambient baseline noise waveform
      const notes = st.notes.length > 0 ? st.notes : buildNotes();
      ctx.strokeStyle = 'rgba(130, 162, 178, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const tAtX = st.elapsed + (x - gateX) / pxPerSec;
        let yOff =
          Math.sin(tAtX * 26) * 5 +
          Math.sin(tAtX * 61) * 3;
        for (const n of notes) {
          const d = tAtX - n.time;
          if (Math.abs(d) < 0.22) {
            const env = Math.exp(-Math.pow(d / 0.075, 2));
            yOff += Math.sin(d * 85) * env * n.amp * 82;
          }
        }
        const y = mid + yOff;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Highlight individual spike markers & phrase labels
      for (const n of notes) {
        const sx = gateX + (n.time - st.elapsed) * pxPerSec;
        if (sx < -60 || sx > w + 80) continue;
        let col = '#d99b4a';
        if (n.state === 'perfect') col = '#7ce0c3';
        else if (n.state === 'good') col = '#e8c477';
        else if (n.state === 'miss') col = '#d16d62';

        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, mid - n.amp * 76);
        ctx.lineTo(sx, mid + n.amp * 76);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(n.label, sx, 24);
      }

      // Crisp center capture gate line
      ctx.strokeStyle = '#7ce0c3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gateX, 0);
      ctx.lineTo(gateX, h);
      ctx.stroke();

      // Playback progress hairline along bottom
      const prog = Math.min(1, st.elapsed / DURATION);
      ctx.fillStyle = 'rgba(236, 234, 228, 0.1)';
      ctx.fillRect(0, h - 4, w, 4);
      ctx.fillStyle = '#63b39f';
      ctx.fillRect(0, h - 4, w * prog, 4);

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [finalizeRun]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#eceae4]/75 font-mono-tabular">
        <div className="flex items-center gap-3">
          <span>Exact {stats.perfect}</span>
          <span aria-hidden="true">·</span>
          <span>Close {stats.good}</span>
          <span aria-hidden="true">·</span>
          <span>Missed {stats.miss}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[#7ce0c3]">Accuracy {stats.score}%</span>
          {bestScore > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Best {bestScore}%</span>
            </>
          )}
        </div>
      </div>

      <div className="rounded-lg overflow-hidden border border-[#eceae4]/12 bg-[#0e1318]">
        <canvas ref={canvasRef} width={720} height={224} className="w-full h-52 sm:h-56 block" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-[#eceae4]/80 leading-relaxed max-w-md">{feedback}</p>
        <div className="flex items-center gap-2.5 shrink-0">
          {phase === 'playing' ? (
            <button
              type="button"
              onClick={handleCapture}
              className="px-6 py-2.5 text-xs font-semibold rounded-md bg-[#63b39f] text-[#101614] hover:bg-[#77c7b3] transition-colors whitespace-nowrap cursor-pointer"
            >
              Capture spike (Space)
            </button>
          ) : (
            <button
              type="button"
              onClick={startTape}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md bg-[#d99b4a] text-[#14161c] hover:bg-[#e5aa5b] transition-colors whitespace-nowrap cursor-pointer"
            >
              {phase === 'done' ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {phase === 'done' ? 'Replay tape' : 'Start tape'}
            </button>
          )}
        </div>
      </div>

      {capturedWords.length > 0 && (
        <div className="pt-3 border-t border-[#eceae4]/10 text-xs text-[#eceae4]/75">
          <span className="text-[#eceae4]/50 mr-2">Recovered phrase:</span>
          <span className="font-mono-tabular text-[#7ce0c3]">
            {capturedWords.map((w) => w.replace(/[“”]/g, '')).join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
}
