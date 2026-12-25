export interface GemRating {
  reviewer: string;
  gimmick: number; // 1-10
  aesthetic: number; // 1-10
  drinks: number; // 1-10
  score10: number;
  note?: string;
}

export interface GemBarStop {
  id: string;
  number: number;
  name: string;
  neighborhood: string;
  address: string;
  gimmickTag: string; // e.g. "Secret Laundromat Entrance", "Indoor Shuffleboard", "Whisper-Only"
  gimmickHook: string;
  aesthetic: string;
  signatureOrder: string;
  secretTip: string;
  walkNote?: string;
  ratings: GemRating[];
}

export interface GemCrawl {
  id: string;
  title: string;
  area: string;
  subtitle: string;
  stops: GemBarStop[];
  createdAt: string;
}
