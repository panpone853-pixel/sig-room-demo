export type StationId =
  | 'carrier'
  | 'audio59'
  | 'clarity'
  | 'forensics'
  | 'badges'
  | 'report';

export interface StationResult {
  completed: boolean;
  bestScore: number; // 0-100
  attempts: number;
  summary: string;
  completedAt: string;
}

export type GameProgress = Record<Exclude<StationId, 'report'>, StationResult>;

export interface StationMeta {
  id: StationId;
  order: string;
  title: string;
  subtitle: string;
  shortLabel: string;
  accentHex: string;
  anchor: [number, number, number];
  /** Camera position when smoothly gliding to inspect this station */
  camPos: [number, number, number];
  /** Look-at target for camera preset */
  lookAt: [number, number, number];
  findingTitle: string;
  findingDefault: string;
}

export const STATIONS: StationMeta[] = [
  {
    id: 'carrier',
    order: '01',
    title: 'Frey Effect Lab',
    subtitle: 'Tune the carrier frequency, pulse width, and repetition rate to match the recorded oscilloscope trace.',
    shortLabel: 'Oscilloscope',
    accentHex: '#d99b4a',
    anchor: [-2.45, 0.86, -2.55],
    camPos: [-2.35, 1.56, -0.75],
    lookAt: [-2.45, 1.04, -2.55],
    findingTitle: 'Carrier Modulation Profile',
    findingDefault: 'Awaiting oscilloscope lock on the workbench rig.',
  },
  {
    id: 'audio59',
    order: '02',
    title: 'Audio File 59',
    subtitle: 'Monitor the scrolling tape capture and strike Space as each signal spike crosses the phrase gate.',
    shortLabel: 'Tape Deck',
    accentHex: '#63b39f',
    anchor: [-0.85, 0.86, -2.55],
    camPos: [-0.85, 1.54, -0.82],
    lookAt: [-0.85, 1.02, -2.55],
    findingTitle: 'Phrase Spike Transcript',
    findingDefault: 'Reel-to-reel capture has not yet been timed.',
  },
  {
    id: 'clarity',
    order: '03',
    title: 'Signal Clarity',
    subtitle: 'Sample Silver Lake, Ruby Road, and the aircraft corridor while adjusting altitude attenuation to isolate the clean hotspot.',
    shortLabel: 'Field Map',
    accentHex: '#5ca4cf',
    anchor: [-4.15, 1.55, 0.15],
    camPos: [-1.85, 1.62, 0.2],
    lookAt: [-4.25, 1.52, 0.15],
    findingTitle: 'Clean-Channel Bearing',
    findingDefault: 'Field attenuation sweep still pending.',
  },
  {
    id: 'forensics',
    order: '04',
    title: 'Device Forensics',
    subtitle: 'Audit the Apple Music install logs, flag the tampered timestamps, and reconstruct the true timeline.',
    shortLabel: 'Workstation',
    accentHex: '#c87d5f',
    anchor: [1.55, 0.86, -2.45],
    camPos: [1.48, 1.55, -0.68],
    lookAt: [1.55, 1.04, -2.45],
    findingTitle: 'Install History Audit',
    findingDefault: 'Device log discrepancies have not been verified.',
  },
  {
    id: 'badges',
    order: '05',
    title: 'Badge Recall',
    subtitle: 'Study the three identification badges briefly before they turn over, then answer observation checks from memory.',
    shortLabel: 'Evidence Tray',
    accentHex: '#b494cf',
    anchor: [3.2, 0.62, 0.95],
    camPos: [1.35, 1.48, 1.25],
    lookAt: [3.2, 0.72, 0.95],
    findingTitle: 'ID Verification Log',
    findingDefault: 'The three visitor badges remain unreviewed.',
  },
  {
    id: 'report',
    order: '06',
    title: 'Case Report',
    subtitle: 'Review your verified findings, scores across all five stations, and export or reset the investigation.',
    shortLabel: 'Dossier',
    accentHex: '#eceae4',
    anchor: [0.35, 0.62, 1.1],
    camPos: [0.25, 1.56, 2.75],
    lookAt: [0.35, 0.75, 1.05],
    findingTitle: 'Final Summary',
    findingDefault: '',
  },
];

export const INITIAL_PROGRESS: GameProgress = {
  carrier: { completed: false, bestScore: 0, attempts: 0, summary: '', completedAt: '' },
  audio59: { completed: false, bestScore: 0, attempts: 0, summary: '', completedAt: '' },
  clarity: { completed: false, bestScore: 0, attempts: 0, summary: '', completedAt: '' },
  forensics: { completed: false, bestScore: 0, attempts: 0, summary: '', completedAt: '' },
  badges: { completed: false, bestScore: 0, attempts: 0, summary: '', completedAt: '' },
};

export const STORAGE_KEY = 'signal_room_progress_v1';

export function loadProgress(): GameProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<GameProgress>;
    return {
      carrier: { ...INITIAL_PROGRESS.carrier, ...parsed.carrier },
      audio59: { ...INITIAL_PROGRESS.audio59, ...parsed.audio59 },
      clarity: { ...INITIAL_PROGRESS.clarity, ...parsed.clarity },
      forensics: { ...INITIAL_PROGRESS.forensics, ...parsed.forensics },
      badges: { ...INITIAL_PROGRESS.badges, ...parsed.badges },
    };
  } catch {
    return INITIAL_PROGRESS;
  }
}

export function saveProgress(progress: GameProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
