import {
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  type DocumentData,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { firebaseDb } from './firebase';
import {
  canAdvanceEstimate,
  canAdvanceVote,
  chooseWinningQuestion,
  type LiveEstimate,
  type LiveMarket,
  type LiveQuestion,
  type LiveRoomPlayer,
  type LiveRoomProgress,
  type LiveSettle,
  type LiveTrade,
  type LiveVote,
} from '../palshi/liveLogic';
import type { WagerModeId } from '../palshi/types';

export type PalshiRoomStage = 'lobby' | 'write' | 'reveal' | 'play';
export type PalshiRoomPhase = 'vote' | 'estimate' | 'market';

export interface PalshiRoom {
  code: string;
  game: 'palshi';
  hostId: string;
  wagerMode: WagerModeId;
  stage: PalshiRoomStage;
  players: LiveRoomPlayer[];
  subjectOrder: string[];
  subjectIdx: number;
  phase: PalshiRoomPhase;
  phaseEndsAt: number;
  createdAt: number;
  nightTitle?: string;
  selectedQuestionId?: string;
  marketClaimedBy?: string;
  marketClaimedAt?: number;
}

export interface PalshiRoomSnapshot extends LiveRoomProgress {
  room: PalshiRoom;
  markets: LiveMarket[];
  trades: LiveTrade[];
  settles: LiveSettle[];
}

interface MarketClaim {
  roomCode: string;
  subjectId: string;
  subjectName: string;
  question: string;
  guesses: string[];
}

const roomRef = (code: string) => doc(firebaseDb, 'rooms', code.toUpperCase());
const roomCollection = (code: string, name: string) =>
  collection(firebaseDb, 'rooms', code.toUpperCase(), name);

function withId<T>(id: string, data: DocumentData): T {
  return { ...data, id } as T;
}

export async function getPalshiRoom(code: string): Promise<PalshiRoom | null> {
  const snapshot = await getDoc(roomRef(code));
  return snapshot.exists() ? (snapshot.data() as PalshiRoom) : null;
}

export async function createPalshiRoom(params: {
  code: string;
  hostId: string;
  hostName: string;
  wagerMode: WagerModeId;
  nightTitle: string;
}): Promise<void> {
  const code = params.code.trim().toUpperCase();
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    if ((await transaction.get(ref)).exists()) {
      throw new Error('That room code is already in use. Create a new room.');
    }
    transaction.set(ref, {
      code,
      game: 'palshi',
      hostId: params.hostId,
      wagerMode: params.wagerMode,
      stage: 'lobby',
      players: [{ id: params.hostId, name: params.hostName }],
      subjectOrder: [],
      subjectIdx: 0,
      phase: 'vote',
      phaseEndsAt: 0,
      createdAt: Date.now(),
      nightTitle: params.nightTitle,
    });
  });
}

export async function joinPalshiRoom(codeRaw: string, player: LiveRoomPlayer): Promise<PalshiRoom> {
  const code = codeRaw.trim().toUpperCase();
  return runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found. Check the code and try again.');
    const room = snapshot.data() as PalshiRoom;
    if (room.game !== 'palshi') throw new Error('That room is not a Palshi game.');
    const alreadyJoined = room.players.some((existing) => existing.id === player.id);
    if (!alreadyJoined && room.stage !== 'lobby') {
      throw new Error('This Palshi room has already started.');
    }
    if (!alreadyJoined) {
      transaction.update(ref, { players: arrayUnion(player) });
    }
    return alreadyJoined ? room : { ...room, players: [...room.players, player] };
  });
}

export function subscribePalshiLobby(
  code: string,
  next: (room: PalshiRoom | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    roomRef(code),
    (snapshot) => next(snapshot.exists() ? (snapshot.data() as PalshiRoom) : null),
    (error) => onError(error)
  );
}

export function subscribePalshiRoom(
  code: string,
  next: (snapshot: PalshiRoomSnapshot) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let room: PalshiRoom | null = null;
  let questions: LiveQuestion[] = [];
  let votes: LiveVote[] = [];
  let estimates: LiveEstimate[] = [];
  let markets: LiveMarket[] = [];
  let trades: LiveTrade[] = [];
  let settles: LiveSettle[] = [];
  let ready = 0;
  const unsubscribes: Unsubscribe[] = [];
  const emit = () => {
    if (!room || ready < 7) return;
    next({ room, players: room.players || [], questions, votes, estimates, markets, trades, settles });
  };
  let hasReportedError = false;
  const fail = (error: Error) => {
    if (hasReportedError) return;
    hasReportedError = true;
    onError(error);
  };

  unsubscribes.push(onSnapshot(
    roomRef(code),
    (snapshot) => {
      room = snapshot.exists() ? (snapshot.data() as PalshiRoom) : null;
      if (!room) {
        fail(new Error('This room no longer exists.'));
        return;
      }
      ready += 1;
      emit();
    },
    fail
  ));
  const subscriptions: Array<{
    name: string;
    receive: (items: never[]) => void;
  }> = [
    { name: 'questions', receive: (items) => { questions = items as LiveQuestion[]; } },
    { name: 'votes', receive: (items) => { votes = items as LiveVote[]; } },
    { name: 'estimates', receive: (items) => { estimates = items as LiveEstimate[]; } },
    { name: 'markets', receive: (items) => { markets = items as LiveMarket[]; } },
    { name: 'trades', receive: (items) => { trades = items as LiveTrade[]; } },
    { name: 'settles', receive: (items) => { settles = items as LiveSettle[]; } },
  ];
  subscriptions.forEach(({ name, receive }) => {
    unsubscribes.push(onSnapshot(
      roomCollection(code, name),
      (snapshot) => {
        receive(snapshot.docs.map((item) => withId(item.id, item.data())) as never[]);
        ready += 1;
        emit();
      },
      fail
    ));
  });
  return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
}

export async function startPalshiRoomWrite(code: string, playerId: string): Promise<void> {
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found.');
    const room = snapshot.data() as PalshiRoom;
    if (room.hostId !== playerId) throw new Error('Only the host can start the room.');
    if (room.players.length < 2) throw new Error('At least 2 players are needed to start.');
    if (room.stage !== 'lobby') return;
    const subjectOrder = [...room.players.map((player) => player.id)].sort(() => Math.random() - 0.5);
    transaction.update(ref, { stage: 'write', subjectOrder, subjectIdx: 0 });
  });
}

export async function startPalshiVoting(code: string, playerId: string): Promise<void> {
  const questionSnapshot = await getDocs(roomCollection(code, 'questions'));
  const questions = questionSnapshot.docs.map((item) => withId<LiveQuestion>(item.id, item.data()));
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found.');
    const room = snapshot.data() as PalshiRoom;
    if (room.stage !== 'write') return;
    const fullyWritten = room.players.every((about) =>
      room.players.every((by) =>
        about.id === by.id ||
        questions.some((question) => question.aboutId === about.id && question.byId === by.id)
      )
    );
    if (!fullyWritten && room.hostId !== playerId) {
      throw new Error('Only the host can start voting early.');
    }
    if (!room.players.every((player) => questions.some((question) => question.aboutId === player.id))) {
      throw new Error(room.hostId === playerId
        ? 'Write at least one question about every player first.'
        : 'Waiting for everyone to finish writing.');
    }
    const firstSubjectId = room.subjectOrder[0];
    const firstQuestionCount = questions.filter((question) => question.aboutId === firstSubjectId).length;
    const now = Date.now();
    transaction.update(ref, {
      stage: 'reveal',
      phase: 'vote',
      subjectIdx: 0,
      phaseEndsAt: now + (firstQuestionCount === 1 ? 3000 : firstQuestionCount === 0 ? 0 : 20000),
    });
  });
}

export async function savePalshiQuestion(
  code: string,
  question: Omit<LiveQuestion, 'id' | 'createdAt'>
): Promise<void> {
  const questionsRef = roomCollection(code, 'questions');
  const snapshot = await getDocs(questionsRef);
  const existing = snapshot.docs.find((item) => {
    const data = item.data();
    return data.aboutId === question.aboutId && data.byId === question.byId;
  });
  const ref = existing ? doc(questionsRef, existing.id) : doc(questionsRef);
  await setDoc(ref, { ...question, createdAt: Date.now() });
}

export async function savePalshiVote(
  code: string,
  vote: LiveVote
): Promise<void> {
  await setDoc(doc(roomCollection(code, 'votes'), `${vote.subjectId}_${vote.voterId}`), vote);
}

export async function savePalshiEstimate(
  code: string,
  estimate: LiveEstimate
): Promise<void> {
  await setDoc(
    doc(roomCollection(code, 'estimates'), `${estimate.subjectId}_${estimate.voterId}`),
    estimate
  );
}

function claimForSubject(
  roomCode: string,
  room: PalshiRoom,
  questions: LiveQuestion[],
  estimates: LiveEstimate[]
): MarketClaim | null {
  const subjectId = room.subjectOrder[room.subjectIdx];
  const subject = room.players.find((player) => player.id === subjectId);
  const selectedQuestion = questions.find((question) => question.id === room.selectedQuestionId);
  if (!subject || !selectedQuestion) return null;
  return {
    roomCode,
    subjectId,
    subjectName: subject.name,
    question: selectedQuestion.text,
    guesses: estimates
      .filter((estimate) => estimate.subjectId === subjectId)
      .map((estimate) => estimate.text)
      .filter(Boolean),
  };
}

function advanceToNextSubject(
  transaction: Transaction,
  ref: ReturnType<typeof roomRef>,
  room: PalshiRoom,
  questions: LiveQuestion[],
  now: number
): void {
  const nextIdx = room.subjectIdx + 1;
  if (nextIdx >= room.subjectOrder.length) {
    transaction.update(ref, {
      stage: 'play',
      phaseEndsAt: 0,
      marketClaimedBy: deleteField(),
      marketClaimedAt: deleteField(),
      selectedQuestionId: deleteField(),
    });
    return;
  }
  const nextSubject = room.subjectOrder[nextIdx];
  const count = questions.filter((question) => question.aboutId === nextSubject).length;
  transaction.update(ref, {
    subjectIdx: nextIdx,
    phase: 'vote',
    phaseEndsAt: now + (count === 1 ? 3000 : count === 0 ? 0 : 20000),
    marketClaimedBy: deleteField(),
    marketClaimedAt: deleteField(),
    selectedQuestionId: deleteField(),
  });
}

export async function advancePalshiRoom(
  code: string,
  playerId: string,
  now = Date.now()
): Promise<MarketClaim | null> {
  const ref = roomRef(code);
  const [initialRoomSnapshot, questionSnapshot, voteSnapshot, estimateSnapshot] = await Promise.all([
    getDoc(ref),
    getDocs(roomCollection(code, 'questions')),
    getDocs(roomCollection(code, 'votes')),
    getDocs(roomCollection(code, 'estimates')),
  ]);
  if (!initialRoomSnapshot.exists()) return null;
  const initialRoom = initialRoomSnapshot.data() as PalshiRoom;
  const questions = questionSnapshot.docs.map((item) => withId<LiveQuestion>(item.id, item.data()));
  const votes = voteSnapshot.docs.map((item) => withId<LiveVote>(item.id, item.data()));
  const estimates = estimateSnapshot.docs.map((item) => withId<LiveEstimate>(item.id, item.data()));
  return runTransaction(firebaseDb, async (transaction) => {
    const roomSnapshot = await transaction.get(ref);
    if (!roomSnapshot.exists()) return null;
    const room = roomSnapshot.data() as PalshiRoom;
    if (
      room.stage !== 'reveal' ||
      initialRoom.stage !== room.stage ||
      initialRoom.subjectIdx !== room.subjectIdx ||
      initialRoom.phase !== room.phase ||
      initialRoom.phaseEndsAt !== room.phaseEndsAt ||
      initialRoom.selectedQuestionId !== room.selectedQuestionId ||
      initialRoom.marketClaimedBy !== room.marketClaimedBy ||
      initialRoom.marketClaimedAt !== room.marketClaimedAt
    ) return null;
    const subjectId = room.subjectOrder[room.subjectIdx];
    if (!subjectId) return null;
    const currentMarketSnapshot = room.phase === 'market'
      ? await transaction.get(doc(roomCollection(code, 'markets'), subjectId))
      : null;

    if (room.phase === 'vote') {
      const forSubject = questions.filter((question) => question.aboutId === subjectId);
      if (!canAdvanceVote(room.players, subjectId, forSubject, votes, room.phaseEndsAt, now)) return null;
      if (!forSubject.length) {
        advanceToNextSubject(transaction, ref, room, questions, now);
        return null;
      }
      const winning = chooseWinningQuestion(
        forSubject,
        votes.filter((vote) => vote.subjectId === subjectId)
      );
      if (!winning) return null;
      transaction.update(ref, {
        phase: 'estimate',
        phaseEndsAt: now + 20000,
        selectedQuestionId: winning.id,
      });
      return null;
    }

    if (room.phase === 'estimate') {
      if (!canAdvanceEstimate(room.players, subjectId, estimates, room.phaseEndsAt, now)) return null;
      transaction.update(ref, {
        phase: 'market',
        phaseEndsAt: now + 10000,
        marketClaimedBy: playerId,
        marketClaimedAt: now,
      });
      return claimForSubject(code, room, questions, estimates);
    }

    const marketExists = currentMarketSnapshot?.exists() || false;
    if (marketExists) {
      if (now >= room.phaseEndsAt) advanceToNextSubject(transaction, ref, room, questions, now);
      return null;
    }
    if (room.marketClaimedBy && now < (room.marketClaimedAt || now) + 9000) return null;
    const claim = claimForSubject(code, room, questions, estimates);
    if (!claim) return null;
    transaction.update(ref, { marketClaimedBy: playerId, marketClaimedAt: now });
    return claim;
  });
}

export async function savePalshiMarket(
  code: string,
  market: Omit<LiveMarket, 'id'>
): Promise<void> {
  const ref = roomRef(code);
  const marketRef = doc(roomCollection(code, 'markets'), market.subjectId);
  await runTransaction(firebaseDb, async (transaction) => {
    const [roomSnapshot, marketSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(marketRef),
    ]);
    if (!roomSnapshot.exists()) throw new Error('Room not found.');
    const room = roomSnapshot.data() as PalshiRoom;
    if (
      room.stage !== 'reveal' ||
      room.phase !== 'market' ||
      room.subjectOrder[room.subjectIdx] !== market.subjectId
    ) {
      throw new Error('This market reveal has already advanced.');
    }
    if (marketSnapshot.exists()) return;
    transaction.set(marketRef, market);
    transaction.update(ref, { phaseEndsAt: Date.now() + 2500 });
  });
}

export async function submitPalshiTrade(
  code: string,
  trade: Omit<LiveTrade, 'id'>
): Promise<void> {
  await addDoc(roomCollection(code, 'trades'), trade);
}

export async function togglePalshiSettlementLock(code: string, marketId: string): Promise<void> {
  const ref = doc(roomCollection(code, 'settles'), marketId);
  await runTransaction(firebaseDb, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists() ? snapshot.data() : {};
    if (current.outcome) return;
    transaction.set(ref, { marketId, locked: !current.locked }, { merge: true });
  });
}

export async function submitPalshiSettlementVote(
  code: string,
  marketId: string,
  playerId: string,
  outcome: 'YES' | 'NO',
  quorum: number
): Promise<void> {
  const ref = doc(roomCollection(code, 'settles'), marketId);
  await runTransaction(firebaseDb, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists() ? snapshot.data() : {};
    if (current.outcome) return;
    const votes = { ...(current.votes || {}), [playerId]: outcome };
    const yesVotes = Object.values(votes).filter((vote) => vote === 'YES').length;
    const noVotes = Object.values(votes).filter((vote) => vote === 'NO').length;
    const settledOutcome = yesVotes >= quorum ? 'YES' : noVotes >= quorum ? 'NO' : undefined;
    transaction.set(ref, {
      marketId,
      locked: true,
      votes,
      ...(settledOutcome ? { outcome: settledOutcome, settledAt: Date.now() } : {}),
    }, { merge: true });
  });
}

export function serializePalshiRoomError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Could not connect to this live room. Check your connection and try again.';
}
