import type { Criterion, FoodCrawl } from '../food/types';
import type { ActivityMode, PubGolfCourse } from '../golf/types';
import type { AiChatTurn } from './geminiPlanner';

export type SetupDraftStep = 'setup' | 'criteria' | 'plan';
export type SetupDraftGame = 'food' | 'golf';

interface SetupDraftBase {
  savedAt: number;
  step: SetupDraftStep;
  players: string[];
  aiWarning: string | null;
  aiHistory: AiChatTurn[];
}

export interface FoodSetupDraft extends SetupDraftBase {
  game: 'food';
  cuisine: string;
  city: string;
  stopCount: number;
  notes: string;
  foodCriteria: Criterion[];
  activeCriterionKey: string;
  plannedFood: FoodCrawl | null;
}

export interface GolfSetupDraft extends SetupDraftBase {
  game: 'golf';
  golfArea: string;
  holeCount: number;
  activityMode: ActivityMode;
  notes: string;
  plannedGolf: PubGolfCourse | null;
}

export type SetupDraft = FoodSetupDraft | GolfSetupDraft;

const DRAFT_PREFIX = 'sidequest_setup_draft_v1_';
const MAX_DRAFT_AGE_MS = 12 * 60 * 60 * 1000;

function draftKey(game: SetupDraftGame): string {
  return `${DRAFT_PREFIX}${game}`;
}

export function readSetupDraft(game: SetupDraftGame): SetupDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(game));
    if (!raw) return null;
    const draft = JSON.parse(raw) as SetupDraft;
    const age = Date.now() - Number(draft?.savedAt);
    if (
      !draft ||
      draft.game !== game ||
      !['setup', 'criteria', 'plan'].includes(draft.step) ||
      (game === 'golf' && draft.step === 'criteria') ||
      !Number.isFinite(draft.savedAt) ||
      age < 0 ||
      age >= MAX_DRAFT_AGE_MS
    ) {
      localStorage.removeItem(draftKey(game));
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function findRestorableSetupDraftGame(): SetupDraftGame | null {
  const drafts = (['food', 'golf'] as const)
    .map((game) => readSetupDraft(game))
    .filter((draft): draft is SetupDraft => Boolean(draft) && draft!.step !== 'setup')
    .sort((a, b) => b.savedAt - a.savedAt);
  return drafts[0]?.game || null;
}

type NewSetupDraft = Omit<FoodSetupDraft, 'savedAt'> | Omit<GolfSetupDraft, 'savedAt'>;

export function saveSetupDraft(game: 'food', draft: Omit<FoodSetupDraft, 'savedAt'>): void;
export function saveSetupDraft(game: 'golf', draft: Omit<GolfSetupDraft, 'savedAt'>): void;
export function saveSetupDraft(game: SetupDraftGame, draft: NewSetupDraft): void {
  try {
    localStorage.setItem(draftKey(game), JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    // ignore
  }
}

export function clearSetupDraft(game: SetupDraftGame): void {
  try {
    localStorage.removeItem(draftKey(game));
  } catch {
    // ignore
  }
}
