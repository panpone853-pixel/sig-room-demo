import { useEffect, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

interface BadgeRecallGameProps {
  onComplete: (score: number, summary: string) => void;
  bestScore: number;
}

interface BadgeCard {
  name: string;
  role: string;
  code: string;
  wing: string;
  issued: string;
  accent: string;
  motif: 'circle' | 'triangle' | 'diamond';
}

const BADGES: BadgeCard[] = [
  {
    name: 'Maren Holloway',
    role: 'Acoustics Lead',
    code: 'B-214',
    wing: 'North Annex',
    issued: 'May 2024',
    accent: '#b494cf',
    motif: 'circle',
  },
  {
    name: 'Sora Takahashi',
    role: 'Spectrum Analyst',
    code: 'K-409',
    wing: 'East Lab',
    issued: 'Oct 2025',
    accent: '#63b39f',
    motif: 'triangle',
  },
  {
    name: 'Claire Deschamps',
    role: 'Records Liaison',
    code: 'R-782',
    wing: 'West Archive',
    issued: 'Jan 2026',
    accent: '#d99b4a',
    motif: 'diamond',
  },
];

interface RecallQuestion {
  prompt: string;
  options: string[];
  answer: number;
}

const QUESTIONS: RecallQuestion[] = [
  {
    prompt: 'Which badge holder carries clearance code K-409?',
    options: ['Maren Holloway', 'Sora Takahashi', 'Claire Deschamps', 'None of the three'],
    answer: 1,
  },
  {
    prompt: 'Which wing is assigned to Claire Deschamps?',
    options: ['North Annex', 'East Lab', 'West Archive', 'South Vault'],
    answer: 2,
  },
  {
    prompt: 'What geometric emblem appeared on Maren Holloway’s badge?',
    options: ['Circle', 'Triangle', 'Diamond', 'Square'],
    answer: 0,
  },
  {
    prompt: 'Which badge was issued most recently?',
    options: ['May 2024 (Maren)', 'Oct 2025 (Sora)', 'Jan 2026 (Claire)', 'All same year'],
    answer: 2,
  },
];

const STUDY_SECONDS = 8;

function PortraitEmblem({ accent, motif }: { accent: string; motif: BadgeCard['motif'] }) {
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 rounded-md bg-[#181b22] border border-[#eceae4]/12 shrink-0" aria-hidden="true">
      <circle cx="32" cy="24" r="10" fill={accent} fillOpacity="0.85" />
      <path d="M14 54 C14 41 50 41 50 54 Z" fill={accent} fillOpacity="0.55" />
      {motif === 'circle' && <circle cx="51" cy="13" r="5" fill={accent} />}
      {motif === 'triangle' && <polygon points="51,7 57,18 45,18" fill={accent} />}
      {motif === 'diamond' && <polygon points="51,7 57,13 51,19 45,13" fill={accent} />}
    </svg>
  );
}

export function BadgeRecallGame({ onComplete, bestScore }: BadgeRecallGameProps) {
  const [phase, setPhase] = useState<'ready' | 'study' | 'quiz' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(STUDY_SECONDS);
  const [qIndex, setQIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);

  useEffect(() => {
    if (phase !== 'study') return;
    if (timeLeft <= 0) {
      soundEngine.playShutter();
      setPhase('quiz');
      return;
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, Number((t - 0.1).toFixed(1))));
    }, 100);
    return () => window.clearTimeout(id);
  }, [phase, timeLeft]);

  const startStudy = () => {
    soundEngine.playShutter();
    setTimeLeft(STUDY_SECONDS);
    setQIndex(0);
    setCorrectCount(0);
    setSelectedOpt(null);
    setPhase('study');
  };

  const skipToQuiz = () => {
    soundEngine.playClick(560);
    setPhase('quiz');
  };

  const handleAnswer = (optIdx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const isRight = optIdx === QUESTIONS[qIndex].answer;
    const nextCorrect = isRight ? correctCount + 1 : correctCount;
    setCorrectCount(nextCorrect);
    if (isRight) soundEngine.playHit(true);
    else soundEngine.playMiss();

    window.setTimeout(() => {
      if (qIndex + 1 < QUESTIONS.length) {
        setQIndex((i) => i + 1);
        setSelectedOpt(null);
      } else {
        const finalScore = Math.round((nextCorrect / QUESTIONS.length) * 100);
        setPhase('done');
        const summary = `Recalled ${nextCorrect} of ${QUESTIONS.length} badge details accurately across the three visitor passes (${finalScore}%).`;
        if (finalScore >= 75) soundEngine.playComplete();
        onComplete(finalScore, summary);
      }
    }, 520);
  };

  const finalScore = Math.round((correctCount / QUESTIONS.length) * 100);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#eceae4]/75 font-mono-tabular">
        <span>
          {phase === 'ready' && 'Three identification badges · 8-second observation window'}
          {phase === 'study' && `Memorize details · ${timeLeft.toFixed(1)}s remaining`}
          {phase === 'quiz' && `Question ${qIndex + 1} of ${QUESTIONS.length}`}
          {phase === 'done' && `Recall score ${finalScore}%`}
        </span>
        {bestScore > 0 && <span>Best {bestScore}%</span>}
      </div>

      {phase === 'ready' && (
        <div className="space-y-5 py-6 text-center rounded-lg border border-[#eceae4]/12 bg-[#1a1e27] px-6">
          <p className="text-sm text-[#eceae4]/85 max-w-md mx-auto leading-relaxed">
            The three visitor badges from the console tray will be revealed for eight seconds. Note each person’s clearance code, wing, issue date, and corner emblem.
          </p>
          <button
            type="button"
            onClick={startStudy}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md bg-[#b494cf] text-[#17121c] hover:bg-[#c5a8dd] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Reveal badges
          </button>
        </div>
      )}

      {phase === 'study' && (
        <div className="space-y-4">
          <div className="w-full h-1 bg-[#eceae4]/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#b494cf] transition-[width] duration-100 ease-linear"
              style={{ width: `${(timeLeft / STUDY_SECONDS) * 100}%` }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {BADGES.map((b) => (
              <div
                key={b.code}
                className="rounded-lg border border-[#eceae4]/14 bg-[#202530] p-4 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <PortraitEmblem accent={b.accent} motif={b.motif} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#eceae4] truncate">{b.name}</div>
                    <div className="text-xs text-[#eceae4]/65 truncate">{b.role}</div>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#eceae4]/10 space-y-1 text-xs font-mono-tabular">
                  <div className="flex justify-between">
                    <span className="text-[#eceae4]/50">Code</span>
                    <span className="text-[#eceae4]">{b.code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#eceae4]/50">Wing</span>
                    <span className="text-[#eceae4]">{b.wing}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#eceae4]/50">Issued</span>
                    <span className="text-[#eceae4]">{b.issued}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={skipToQuiz}
              className="px-4 py-1.5 text-xs font-medium rounded-md border border-[#eceae4]/18 text-[#eceae4]/85 hover:bg-[#eceae4]/8 transition-colors cursor-pointer"
            >
              Ready for questions
            </button>
          </div>
        </div>
      )}

      {phase === 'quiz' && (
        <div className="space-y-4">
          <h3 className="font-display text-xl text-[#eceae4] text-balance">
            {QUESTIONS[qIndex].prompt}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {QUESTIONS[qIndex].options.map((opt, idx) => {
              let style = 'border-[#eceae4]/14 bg-[#1c202a] hover:bg-[#242936] text-[#eceae4]';
              if (selectedOpt !== null) {
                if (idx === QUESTIONS[qIndex].answer) {
                  style = 'border-[#63b39f] bg-[#63b39f]/20 text-[#9ce2cf]';
                } else if (idx === selectedOpt) {
                  style = 'border-[#d16d62] bg-[#d16d62]/20 text-[#f0a59c]';
                } else {
                  style = 'border-[#eceae4]/8 bg-[#171a22] text-[#eceae4]/45';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  disabled={selectedOpt !== null}
                  className={`px-4 py-3 text-left text-sm rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#eceae4]/10">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#7ce0c3] font-mono-tabular">
              Recall logged · {correctCount} / {QUESTIONS.length} correct ({finalScore}%)
            </div>
            <p className="text-xs text-[#eceae4]/75">
              Badges verified: Maren Holloway (B-214, Circle), Sora Takahashi (K-409, Triangle), Claire Deschamps (R-782, Diamond).
            </p>
          </div>
          <button
            type="button"
            onClick={startStudy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#eceae4]/20 text-[#eceae4] hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Study again
          </button>
        </div>
      )}
    </div>
  );
}
