export type ActivityMode = 'none' | 'constant_random' | 'totally_random' | 'preset';

export interface ActivityModeMeta {
  id: ActivityMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const ACTIVITY_MODES: Record<ActivityMode, ActivityModeMeta> = {
  none: {
    id: 'none',
    label: 'None',
    shortLabel: 'None',
    description: 'Classic pub golf: just the drink, par, and strokes.',
  },
  constant_random: {
    id: 'constant_random',
    label: 'Constant Random',
    shortLabel: 'Constant Random',
    description: 'One random house rule applies at every single bar all night (e.g. left hand only).',
  },
  totally_random: {
    id: 'totally_random',
    label: 'Totally Random',
    shortLabel: 'Totally Random',
    description: 'A fresh random activity or challenge is dealt for every individual bar.',
  },
  preset: {
    id: 'preset',
    label: 'Pre-set (Manual)',
    shortLabel: 'Pre-set',
    description: 'Type your own custom activity or rule for each bar manually.',
  },
};

export interface GolfPlayer {
  id: string;
  name: string;
  initials: string;
  color: string;
}

export interface HoleScore {
  strokes: number;
  penalty: number;
}

export interface GolfHole {
  id: string;
  number: number;
  barName: string;
  neighborhood: string;
  drink: string;
  par: number;
  hazardNote?: string;
  randomActivity: string;
  presetActivity: string;
  scores: Record<string, HoleScore>;
}

export interface PubGolfCourse {
  id: string;
  title: string;
  city: string;
  activityMode: ActivityMode;
  constantRule: string;
  players: GolfPlayer[];
  holes: GolfHole[];
  createdAt: string;
}
