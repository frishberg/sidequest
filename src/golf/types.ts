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
    description: 'Just drinks, par, and strokes.',
  },
  constant_random: {
    id: 'constant_random',
    label: 'Same rule all night',
    shortLabel: 'Same rule all night',
    description: 'One house rule at every bar.',
  },
  totally_random: {
    id: 'totally_random',
    label: 'New rule each bar',
    shortLabel: 'New rule each bar',
    description: 'Fresh random rule per bar.',
  },
  preset: {
    id: 'preset',
    label: 'Write my own',
    shortLabel: 'Write my own',
    description: 'Type your own rule per bar.',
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
  address?: string;
  lat?: number;
  lng?: number;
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
  notes?: string;
  travelMode?: 'walk_transit' | 'drive';
  activityMode: ActivityMode;
  constantRule: string;
  players: GolfPlayer[];
  holes: GolfHole[];
  createdAt: string;
}
