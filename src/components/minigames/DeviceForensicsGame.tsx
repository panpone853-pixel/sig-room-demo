import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface DeviceForensicsGameProps {
  onComplete: (score: number, summary: string) => void;
  bestScore: number;
}

interface LogEntry {
  id: string;
  timestamp: string;
  event: string;
  source: string;
  signature: string;
  anomalous: boolean;
  reason: string;
}

const LOG_ENTRIES: LogEntry[] = [
  {
    id: 'l1',
    timestamp: '2026-08-14 09:12:04',
    event: 'Device backup snapshot verified',
    source: 'System Daemon',
    signature: 'A8-4C12',
    anomalous: false,
    reason: 'Matches standard morning cloud index checksum.',
  },
  {
    id: 'l2',
    timestamp: '2026-08-14 14:38:21',
    event: 'Apple Music package downloaded',
    source: 'App Store',
    signature: 'F2-910E',
    anomalous: false,
    reason: 'Normal store installation receipt.',
  },
  {
    id: 'l3',
    timestamp: '2026-08-14 14:37:02',
    event: 'Apple Music manifest written',
    source: 'Local Cache',
    signature: 'UNVERIFIED',
    anomalous: true,
    reason: 'Manifest predates its own download by 79 seconds and lacks a valid signature.',
  },
  {
    id: 'l4',
    timestamp: '2026-08-14 14:40:15',
    event: 'Media library permissions granted',
    source: 'SpringBoard',
    signature: 'C4-7D8B',
    anomalous: false,
    reason: 'Follows two minutes after app download as expected.',
  },
  {
    id: 'l5',
    timestamp: '2026-08-14 18:04:49',
    event: 'Background audio route switched',
    source: 'CoreAudio',
    signature: '3E-5A20',
    anomalous: false,
    reason: 'Consistent with normal Bluetooth headset handoff.',
  },
  {
    id: 'l6',
    timestamp: '2026-08-14 23:59:61',
    event: 'Apple Music receipt re-indexed',
    source: 'Manual Import',
    signature: 'MISMATCH',
    anomalous: true,
    reason: 'Contains an impossible clock value (second 61) and mismatched signature hash.',
  },
];

export function DeviceForensicsGame({ onComplete, bestScore }: DeviceForensicsGameProps) {
  const [flagged, setFlagged] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  const toggleRow = (id: string) => {
    if (submitted) return;
    soundEngine.playClick(540);
    setFlagged((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = () => {
    let correct = 0;
    let falsePos = 0;
    LOG_ENTRIES.forEach((entry) => {
      const isFlagged = flagged.includes(entry.id);
      if (entry.anomalous && isFlagged) correct += 1;
      if (!entry.anomalous && isFlagged) falsePos += 1;
    });
    const computed = Math.max(0, Math.min(100, correct * 50 - falsePos * 20));
    setScore(computed);
    setSubmitted(true);
    const summary = `Identified ${correct} of 2 tampered install records with ${falsePos} false flag${falsePos === 1 ? '' : 's'} (${computed}% audit accuracy).`;
    if (computed >= 80) soundEngine.playComplete();
    else soundEngine.playHit(false);
    onComplete(computed, summary);
  };

  const handleReset = () => {
    soundEngine.playClick(460);
    setFlagged([]);
    setSubmitted(false);
    setScore(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#eceae4]/75">
        <span>Select the 2 anomalous entries in the Apple Music install history.</span>
        <span className="font-mono-tabular">
          Flagged {flagged.length} / 2
          {bestScore > 0 ? ` · Best ${bestScore}%` : ''}
        </span>
      </div>

      <div className="rounded-lg border border-[#eceae4]/12 overflow-hidden divide-y divide-[#eceae4]/8">
        {LOG_ENTRIES.map((entry) => {
          const isFlagged = flagged.includes(entry.id);
          let rowBg = 'bg-[#1b1f29] hover:bg-[#232835]';
          if (!submitted && isFlagged) {
            rowBg = 'bg-[#c87d5f]/18 hover:bg-[#c87d5f]/24';
          } else if (submitted) {
            if (entry.anomalous && isFlagged) rowBg = 'bg-[#63b39f]/16';
            else if (entry.anomalous && !isFlagged) rowBg = 'bg-[#d99b4a]/16';
            else if (!entry.anomalous && isFlagged) rowBg = 'bg-[#d16d62]/18';
            else rowBg = 'bg-[#181c24]';
          }

          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => toggleRow(entry.id)}
              disabled={submitted}
              className={`w-full text-left px-4 py-3 transition-colors cursor-pointer disabled:cursor-default ${rowBg}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <span className="font-mono-tabular text-xs text-[#eceae4]/65">
                    {entry.timestamp}
                  </span>
                  <span className="text-sm font-medium text-[#eceae4]">{entry.event}</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono-tabular">
                  <span className="text-[#eceae4]/55">{entry.source}</span>
                  <span
                    className={
                      entry.signature === 'UNVERIFIED' || entry.signature === 'MISMATCH'
                        ? 'text-[#e89f82]'
                        : 'text-[#eceae4]/75'
                    }
                  >
                    {entry.signature}
                  </span>
                  <span
                    className={`w-4 text-right font-semibold ${
                      isFlagged ? 'text-[#c87d5f]' : 'text-[#eceae4]/25'
                    }`}
                  >
                    {isFlagged ? '!' : '·'}
                  </span>
                </div>
              </div>
              {submitted && (
                <p className="mt-1.5 text-xs text-[#eceae4]/70 leading-relaxed">
                  {entry.anomalous ? 'Anomalous — ' : 'Normal — '}
                  {entry.reason}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {submitted && score !== null ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#eceae4]/10">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#7ce0c3] font-mono-tabular">
              Audit complete · {score}% accuracy
            </div>
            <p className="text-xs text-[#eceae4]/70">
              Both anomalies trace to a local manifest rewrite and an invalid manual import timestamp.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#eceae4]/20 text-[#eceae4] hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Review again
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#eceae4]/10">
          <span className="text-xs text-[#eceae4]/60">
            Inspect timestamps, source origins, and signature hashes carefully.
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={flagged.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-md bg-[#c87d5f] text-[#14100e] hover:bg-[#d68d70] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Verify audit
          </button>
        </div>
      )}
    </div>
  );
}
