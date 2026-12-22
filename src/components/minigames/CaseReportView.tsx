import { Download, RotateCcw, ArrowRight } from 'lucide-react';
import { GameProgress, STATIONS, StationId } from '../../types';
import { soundEngine } from '../../audio/soundEngine';

interface CaseReportViewProps {
  progress: GameProgress;
  onSelectStation: (id: StationId) => void;
  onResetAll: () => void;
}

export function CaseReportView({ progress, onSelectStation, onResetAll }: CaseReportViewProps) {
  const playable = STATIONS.filter((s) => s.id !== 'report') as Array<
    (typeof STATIONS)[number] & { id: Exclude<StationId, 'report'> }
  >;
  const completedCount = playable.filter((s) => progress[s.id].completed).length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          playable.reduce((sum, s) => sum + (progress[s.id].completed ? progress[s.id].bestScore : 0), 0) /
            completedCount,
        )
      : 0;

  const handleExport = () => {
    soundEngine.playClick(620);
    const payload = {
      title: 'Signal Room — Case Dossier',
      exportedAt: new Date().toISOString(),
      completedStations: `${completedCount} / ${playable.length}`,
      averageScore,
      findings: playable.map((s) => ({
        station: s.title,
        completed: progress[s.id].completed,
        bestScore: progress[s.id].bestScore,
        attempts: progress[s.id].attempts,
        summary: progress[s.id].summary || s.findingDefault,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'signal-room-report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4 pb-4 border-b border-[#eceae4]/10 font-mono-tabular">
        <div>
          <div className="text-xs text-[#eceae4]/55">Completed</div>
          <div className="text-2xl text-[#eceae4] mt-0.5">
            {completedCount} / {playable.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#eceae4]/55">Average score</div>
          <div className="text-2xl text-[#d99b4a] mt-0.5">{averageScore}%</div>
        </div>
        <div>
          <div className="text-xs text-[#eceae4]/55">Status</div>
          <div className="text-lg text-[#eceae4] mt-1 font-sans font-medium">
            {completedCount === playable.length ? 'Dossier complete' : 'In progress'}
          </div>
        </div>
      </div>

      <div className="divide-y divide-[#eceae4]/8">
        {playable.map((station) => {
          const res = progress[station.id];
          return (
            <div key={station.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-tabular text-xs text-[#eceae4]/45">{station.order}.</span>
                  <span className="text-sm font-semibold text-[#eceae4]">{station.title}</span>
                  <span className="text-xs text-[#eceae4]/45">·</span>
                  <span
                    className={`font-mono-tabular text-xs ${
                      res.completed ? 'text-[#7ce0c3]' : 'text-[#eceae4]/50'
                    }`}
                  >
                    {res.completed ? `${res.bestScore}%` : 'Pending'}
                  </span>
                </div>
                <p className="text-xs text-[#eceae4]/70 leading-relaxed pl-6">
                  {res.completed ? res.summary : station.findingDefault}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectStation(station.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#eceae4]/16 text-[#eceae4]/85 hover:bg-[#eceae4]/8 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                {res.completed ? 'Replay' : 'Inspect'}
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#eceae4]/10">
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-[#eceae4]/16 text-[#eceae4]/75 hover:text-[#f0a59c] hover:border-[#d16d62]/40 transition-colors whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset progress
        </button>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#eceae4] text-[#14161c] hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export report
        </button>
      </div>
    </div>
  );
}
