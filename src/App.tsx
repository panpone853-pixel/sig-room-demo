import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Volume2, VolumeX, X, Check } from 'lucide-react';
import {
  GameProgress,
  INITIAL_PROGRESS,
  loadProgress,
  saveProgress,
  STATIONS,
  StationId,
} from './types';
import { SignalRoomScene } from './components/SignalRoomScene';
import { soundEngine } from './audio/soundEngine';
import { CarrierLabGame } from './components/minigames/CarrierLabGame';
import { AudioFile59Game } from './components/minigames/AudioFile59Game';
import { SignalClarityGame } from './components/minigames/SignalClarityGame';
import { DeviceForensicsGame } from './components/minigames/DeviceForensicsGame';
import { BadgeRecallGame } from './components/minigames/BadgeRecallGame';
import { CaseReportView } from './components/minigames/CaseReportView';

export default function App() {
  const [progress, setProgress] = useState<GameProgress>(() => loadProgress());
  const [activeStation, setActiveStation] = useState<StationId | null>(null);
  const [nearbyStation, setNearbyStation] = useState<StationId | null>(null);
  const [hoverStation, setHoverStation] = useState<StationId | null>(null);
  const [jumpTargetId, setJumpTargetId] = useState<StationId | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [muted, setMuted] = useState(false);

  const playableIds: Array<Exclude<StationId, 'report'>> = [
    'carrier',
    'audio59',
    'clarity',
    'forensics',
    'badges',
  ];
  const completedCount = playableIds.filter((id) => progress[id].completed).length;

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Global keyboard shortcuts: Escape closes modal, H toggles bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Escape' && activeStation) {
        soundEngine.stopCarrierPreview();
        soundEngine.playClick(440);
        setActiveStation(null);
      } else if (e.code === 'KeyH' && !activeStation) {
        setDockOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStation]);

  const handleOpenStation = useCallback((id: StationId) => {
    soundEngine.playClick(620);
    setActiveStation(id);
  }, []);

  const handleCloseModal = useCallback(() => {
    soundEngine.stopCarrierPreview();
    soundEngine.playClick(440);
    setActiveStation(null);
  }, []);

  const handleDockSelect = (id: StationId) => {
    soundEngine.playClick(560);
    if (nearbyStation === id || hoverStation === id) {
      setActiveStation(id);
    } else {
      setJumpTargetId(id);
      setNearbyStation(id);
    }
  };

  const handleComplete = useCallback(
    (id: Exclude<StationId, 'report'>, score: number, summary: string) => {
      setProgress((prev) => {
        const current = prev[id];
        return {
          ...prev,
          [id]: {
            completed: true,
            bestScore: Math.max(current.bestScore, score),
            attempts: current.attempts + 1,
            summary: score >= current.bestScore ? summary : current.summary,
            completedAt: new Date().toISOString(),
          },
        };
      });
    },
    [],
  );

  const handleResetAll = () => {
    soundEngine.playClick(420);
    setProgress(INITIAL_PROGRESS);
    saveProgress(INITIAL_PROGRESS);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playClick(580);
  };

  const focusedId = hoverStation ?? nearbyStation;
  const focusedMeta = focusedId ? STATIONS.find((s) => s.id === focusedId) : null;
  const activeMeta = activeStation ? STATIONS.find((s) => s.id === activeStation) : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#111318]">
      {/* Isolated 3D WebGL viewport */}
      <SignalRoomScene
        activeStation={activeStation}
        progress={progress}
        jumpTargetId={jumpTargetId}
        onJumpComplete={() => setJumpTargetId(null)}
        onOpenStation={handleOpenStation}
        onNearbyStationChange={setNearbyStation}
        onHoverStationChange={setHoverStation}
      />

      {/* Minimal top-left title & progress readout */}
      <header className="pointer-events-none fixed top-5 left-6 z-10">
        <div className="pointer-events-auto inline-flex flex-col gap-0.5">
          <h1 className="font-display text-2xl sm:text-[26px] leading-none tracking-tight text-[#eceae4]">
            Signal Room
          </h1>
          <p className="text-xs text-[#eceae4]/68 font-mono-tabular mt-1">
            {completedCount} of 5 stations solved
            <span className="mx-2" aria-hidden="true">·</span>
            Drag to look, WASD to walk
          </p>
        </div>
      </header>

      {/* Discreet center prompt above dock when hovering or near a station */}
      {!activeStation && focusedMeta && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 transition-[transform,opacity] duration-200 ${
            dockOpen ? 'bottom-[86px]' : 'bottom-14'
          }`}
        >
          <button
            type="button"
            onClick={() => handleOpenStation(focusedMeta.id)}
            className="flex items-center gap-3 px-4 py-2 rounded-lg bg-[#161921]/95 border border-[#eceae4]/16 text-xs text-[#eceae4] shadow-xl hover:border-[#d99b4a]/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="font-mono-tabular text-[#d99b4a]">{focusedMeta.order}</span>
            <span className="font-semibold">{focusedMeta.title}</span>
            <span className="text-[#eceae4]/45" aria-hidden="true">·</span>
            <span className="text-[#eceae4]/75">Press E or click to inspect</span>
          </button>
        </div>
      )}

      {/* Collapsible unified bottom control dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockOpen((open) => !open)}
          aria-expanded={dockOpen}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#161921]/90 border border-b-0 border-[#eceae4]/14 text-[11px] font-medium text-[#eceae4]/75 hover:text-[#eceae4] transition-colors whitespace-nowrap cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide controls' : 'Show stations'}
        </button>

        {dockOpen && (
          <nav
            aria-label="Investigation stations"
            className="flex items-center gap-1 p-1.5 rounded-lg bg-[#161921]/95 border border-[#eceae4]/14 shadow-2xl overflow-x-auto max-w-[94vw]"
          >
            {STATIONS.map((st) => {
              const isDone = st.id !== 'report' && progress[st.id].completed;
              const isFocused = focusedId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleDockSelect(st.id)}
                  onDoubleClick={() => handleOpenStation(st.id)}
                  title={`Move to ${st.title}`}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isFocused
                      ? 'bg-[#eceae4]/14 text-[#eceae4]'
                      : 'text-[#eceae4]/75 hover:bg-[#eceae4]/8 hover:text-[#eceae4]'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] text-[#eceae4]/45">{st.order}</span>
                  <span>{st.shortLabel}</span>
                  {isDone && <Check className="w-3 h-3 text-[#7ce0c3]" />}
                </button>
              );
            })}

            <div className="w-px h-5 bg-[#eceae4]/12 mx-1 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2 rounded-md text-[#eceae4]/75 hover:bg-[#eceae4]/8 hover:text-[#eceae4] transition-colors shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </nav>
        )}
      </div>

      {/* Active station minigame / dossier modal */}
      {activeStation && activeMeta && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-black/72"
          onClick={handleCloseModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="station-modal-title"
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto dossier-scroll rounded-xl bg-[#161921] border border-[#eceae4]/14 shadow-2xl p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-5 mb-6 border-b border-[#eceae4]/10">
              <div className="space-y-1.5 min-w-0">
                <div className="text-xs font-mono-tabular text-[#eceae4]/55">
                  Station {activeMeta.order} · {activeMeta.shortLabel}
                </div>
                <h2
                  id="station-modal-title"
                  className="font-display text-2xl sm:text-3xl leading-tight text-[#eceae4] text-balance"
                >
                  {activeMeta.title}
                </h2>
                <p className="text-sm text-[#eceae4]/70 leading-relaxed max-w-2xl">
                  {activeMeta.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close station"
                className="p-2 rounded-md text-[#eceae4]/65 hover:text-[#eceae4] hover:bg-[#eceae4]/8 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeStation === 'carrier' && (
              <CarrierLabGame
                bestScore={progress.carrier.bestScore}
                onComplete={(score, summary) => handleComplete('carrier', score, summary)}
              />
            )}
            {activeStation === 'audio59' && (
              <AudioFile59Game
                bestScore={progress.audio59.bestScore}
                onComplete={(score, summary) => handleComplete('audio59', score, summary)}
              />
            )}
            {activeStation === 'clarity' && (
              <SignalClarityGame
                bestScore={progress.clarity.bestScore}
                onComplete={(score, summary) => handleComplete('clarity', score, summary)}
              />
            )}
            {activeStation === 'forensics' && (
              <DeviceForensicsGame
                bestScore={progress.forensics.bestScore}
                onComplete={(score, summary) => handleComplete('forensics', score, summary)}
              />
            )}
            {activeStation === 'badges' && (
              <BadgeRecallGame
                bestScore={progress.badges.bestScore}
                onComplete={(score, summary) => handleComplete('badges', score, summary)}
              />
            )}
            {activeStation === 'report' && (
              <CaseReportView
                progress={progress}
                onSelectStation={(id) => {
                  setActiveStation(id);
                }}
                onResetAll={handleResetAll}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
