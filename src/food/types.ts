export interface Criterion {
  key: string;
  label: string;
  max: number;
  step: number;
  nudge: number;
  hint: string;
}

export interface TransitLeg {
  mode: 'walk' | 'transit' | 'drive';
  line?: string;
  text: string;
}

export interface StopRating {
  reviewerId: string;
  reviewerName?: string;
  scores: Record<string, number>;
  raw: number;
  maxPossible: number;
  score10: number;
  actualDish?: string;
  notes: string;
  photoDataUrl?: string;
  updatedAt: string;
}

export interface CrawlStop {
  id: string;
  number: number;
  time: string;
  name: string;
  neighborhood: string;
  address: string;
  lat?: number;
  lng?: number;
  order: string;
  vibeNote: string;
  transitToNext?: TransitLeg[];
  ratings: Record<string, StopRating>;
}

export interface CrewMember {
  id: string;
  name: string;
  color: string;
}

export interface FoodCrawl {
  id: string;
  title: string;
  subtitle: string;
  cuisine: string;
  city: string;
  notes?: string;
  travelMode?: 'walk_transit' | 'drive';
  emoji: string;
  createdAt: string;
  isAiPlanned: boolean;
  crew: CrewMember[];
  criteria: Criterion[];
  stops: CrawlStop[];
}
