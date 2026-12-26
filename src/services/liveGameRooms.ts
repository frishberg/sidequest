import {
  Timestamp,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { firebaseDb } from './firebase';
import {
  cleanFirestoreData,
  generateLiveRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  syncGameRoster,
  type LiveGameRoom,
  type LiveRoomChildDocument,
  type LiveRoomPlayer,
} from './liveRoomLogic';
import type { HoleScore } from '../golf/types';
import type { StopRating } from '../food/types';

export const ACTIVE_ROOM_STORAGE_KEY = 'sidequest_active_room_v1';
const ROOM_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000;

function roomRef(code: string) {
  return doc(firebaseDb, 'rooms', normalizeRoomCode(code));
}

function roomChildCollection(code: string, name: string) {
  return collection(firebaseDb, 'rooms', normalizeRoomCode(code), name);
}

function childDocuments(snapshot: { docs: Array<{ id: string; data: () => DocumentData }> }):
  LiveRoomChildDocument[] {
  return snapshot.docs.map((item) => ({ id: item.id, data: item.data() }));
}

class RoomCodeTakenError extends Error {}

export function createGuestRoomPlayer(name: string): LiveRoomPlayer {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 12);
  return { id: `guest-${random}`, name: name.trim().slice(0, 25), isGuest: true };
}

export async function createLiveGameRoom(params: {
  game: LiveGameRoom['game'];
  hostId: string;
  hostName: string;
  players: LiveRoomPlayer[];
  config: Record<string, unknown>;
  state: Record<string, unknown>;
}): Promise<LiveGameRoom> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateLiveRoomCode();
    const players = params.players.some((player) => player.id === params.hostId)
      ? params.players
      : [{ id: params.hostId, name: params.hostName }, ...params.players];
    const config = cleanFirestoreData({ ...params.config, roomCode: code });
    const state = cleanFirestoreData(syncGameRoster(params.game, params.state, players));
    try {
      await runTransaction(firebaseDb, async (transaction) => {
        const ref = roomRef(code);
        if ((await transaction.get(ref)).exists()) throw new RoomCodeTakenError();
        transaction.set(ref, {
          code,
          game: params.game,
          hostId: params.hostId,
          memberIds: [params.hostId],
          players,
          status: 'lobby',
          config,
          state,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + ROOM_LIFETIME_MS),
        });
      });
      return {
        code,
        game: params.game,
        hostId: params.hostId,
        memberIds: [params.hostId],
        players,
        status: 'lobby',
        config,
        state,
      };
    } catch (error) {
      if (error instanceof RoomCodeTakenError) continue;
      throw error;
    }
  }
  throw new Error('Could not find an unused room code. Try again.');
}

export async function getLiveGameRoom(codeRaw: string): Promise<LiveGameRoom | null> {
  const code = normalizeRoomCode(codeRaw);
  if (!isValidRoomCode(code)) return null;
  const snapshot = await getDoc(roomRef(code));
  return snapshot.exists() ? snapshot.data() as LiveGameRoom : null;
}

export async function joinLiveGameRoom(
  codeRaw: string,
  player: LiveRoomPlayer
): Promise<LiveGameRoom> {
  const code = normalizeRoomCode(codeRaw);
  if (!isValidRoomCode(code)) throw new Error('Enter a valid 4–5 character room code.');
  return runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found. Check the code and try again.');
    const room = snapshot.data() as LiveGameRoom;
    if (!['food', 'golf', 'sushi'].includes(room.game)) {
      throw new Error('That room is not available to join.');
    }
    if (room.status === 'ended') throw new Error('That game has ended.');
    const alreadyMember = room.memberIds.includes(player.id);
    const alreadyListed = room.players.some((existing) => existing.id === player.id);
    if (!alreadyMember) {
      transaction.update(ref, {
        memberIds: arrayUnion(player.id),
        players: arrayUnion({ id: player.id, name: player.name }),
        updatedAt: serverTimestamp(),
      });
      return {
        ...room,
        memberIds: [...room.memberIds, player.id],
        players: alreadyListed ? room.players : [...room.players, { id: player.id, name: player.name }],
      };
    }
    if (!alreadyListed) {
      transaction.update(ref, {
        players: arrayUnion({ id: player.id, name: player.name }),
        updatedAt: serverTimestamp(),
      });
      return { ...room, players: [...room.players, { id: player.id, name: player.name }] };
    }
    return room;
  });
}

export function subscribeLiveLobby(
  code: string,
  next: (room: LiveGameRoom | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    roomRef(code),
    (snapshot) => next(snapshot.exists() ? snapshot.data() as LiveGameRoom : null),
    (error) => onError(error)
  );
}

export function subscribeLiveGameRoom(
  code: string,
  next: (value: {
    room: LiveGameRoom;
    children: LiveRoomChildDocument[];
  }) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let room: LiveGameRoom | null = null;
  let children: LiveRoomChildDocument[] = [];
  let roomReady = false;
  let childrenReady = false;
  let childGame: LiveGameRoom['game'] | null = null;
  let childUnsubscribe: Unsubscribe | null = null;
  let hasReportedError = false;
  const fail = (error: Error) => {
    if (hasReportedError) return;
    hasReportedError = true;
    onError(error);
  };
  const emit = () => {
    if (room && roomReady && childrenReady) next({ room, children });
  };
  const roomUnsubscribe = onSnapshot(
    roomRef(code),
    (snapshot) => {
      if (!snapshot.exists()) {
        fail(new Error('This room no longer exists.'));
        return;
      }
      room = snapshot.data() as LiveGameRoom;
      roomReady = true;
      if (childGame !== room.game) {
        childUnsubscribe?.();
        childGame = room.game;
        children = [];
        childrenReady = false;
        const childName = room.game === 'food' ? 'ratings' : room.game === 'golf' ? 'scores' : 'counts';
        childUnsubscribe = onSnapshot(
          roomChildCollection(code, childName),
          (snapshotData) => {
            children = childDocuments(snapshotData);
            childrenReady = true;
            emit();
          },
          fail
        );
      }
      emit();
    },
    fail
  );
  return () => {
    roomUnsubscribe();
    childUnsubscribe?.();
  };
}

export async function replaceLiveRoomPlayers(
  code: string,
  hostId: string,
  players: LiveRoomPlayer[]
): Promise<void> {
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found.');
    const room = snapshot.data() as LiveGameRoom;
    if (room.hostId !== hostId) throw new Error('Only the host can change the room roster.');
    if (room.status !== 'lobby') throw new Error('The game has already started.');
    const state = syncGameRoster(room.game, room.state, players);
    transaction.update(ref, {
      players,
      config: cleanFirestoreData({ ...room.config, players: players.map((player) => player.name) }),
      state: cleanFirestoreData(state),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function startLiveGameRoom(code: string, playerId: string): Promise<void> {
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found.');
    const room = snapshot.data() as LiveGameRoom;
    if (room.hostId !== playerId) throw new Error('Only the host can start this game.');
    if (room.status === 'ended') throw new Error('That game has ended.');
    if (room.status === 'active') return;
    if (room.players.length < 2) throw new Error('Add one more player before starting.');
    transaction.update(ref, {
      status: 'active',
      config: cleanFirestoreData({ ...room.config, players: room.players.map((player) => player.name) }),
      state: cleanFirestoreData(syncGameRoster(room.game, room.state, room.players)),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateLiveGameState(
  code: string,
  game: LiveGameRoom['game'],
  value: unknown
): Promise<void> {
  const key = game === 'food' ? 'crawl' : game === 'golf' ? 'course' : 'session';
  await updateDoc(roomRef(code), {
    [`state.${key}`]: cleanFirestoreData(value),
    updatedAt: serverTimestamp(),
  });
}

export async function saveLiveRoomRating(
  code: string,
  stopId: string,
  rating: StopRating,
  reviewerId: string,
  reviewerName: string
): Promise<void> {
  await setDoc(
    doc(roomChildCollection(code, 'ratings'), `${stopId}_${reviewerId}`),
    cleanFirestoreData({
      ...rating,
      reviewerId,
      reviewerName,
      updatedAt: serverTimestamp(),
    })
  );
}

export async function saveLiveGolfScore(
  code: string,
  playerId: string,
  holeId: string,
  score: HoleScore
): Promise<void> {
  await setDoc(
    doc(roomChildCollection(code, 'scores'), playerId),
    { playerId, holes: { [holeId]: score }, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function incrementLiveSushiCount(
  code: string,
  playerId: string,
  delta: number
): Promise<void> {
  await setDoc(
    doc(roomChildCollection(code, 'counts'), playerId),
    { pieces: increment(delta), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function resetLiveSushiCounts(code: string, playerIds: string[]): Promise<void> {
  const batch = writeBatch(firebaseDb);
  playerIds.forEach((playerId) => {
    batch.set(
      doc(roomChildCollection(code, 'counts'), playerId),
      { pieces: 0, updatedAt: serverTimestamp() },
      { merge: true }
    );
  });
  await batch.commit();
}

export async function endLiveGameRoom(code: string, playerId: string): Promise<void> {
  await runTransaction(firebaseDb, async (transaction) => {
    const ref = roomRef(code);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Room not found.');
    const room = snapshot.data() as LiveGameRoom;
    if (room.hostId !== playerId) throw new Error('Only the host can end this game.');
    transaction.update(ref, { status: 'ended', updatedAt: serverTimestamp() });
  });
}

export function subscribeMemberRooms(
  playerId: string,
  next: (rooms: LiveGameRoom[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const roomsQuery = query(
    collection(firebaseDb, 'rooms'),
    where('memberIds', 'array-contains', playerId),
    limit(20)
  );
  return onSnapshot(
    roomsQuery,
    (snapshot) => next(snapshot.docs.map((item) => item.data() as LiveGameRoom)),
    (error) => onError(error)
  );
}

export async function persistActiveRoom(code: string, playerId: string): Promise<void> {
  try {
    localStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, normalizeRoomCode(code));
  } catch {
    // Continue with the Firestore profile when storage is unavailable.
  }
  await setDoc(
    doc(firebaseDb, 'users', playerId),
    { activeRoom: normalizeRoomCode(code), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function getUserActiveRoomCode(playerId: string): Promise<string | null> {
  const profile = await getDoc(doc(firebaseDb, 'users', playerId));
  const code = profile.data()?.activeRoom;
  return typeof code === 'string' ? normalizeRoomCode(code) : null;
}

export async function clearPersistedActiveRoom(playerId?: string): Promise<void> {
  try {
    localStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (playerId) {
    await setDoc(
      doc(firebaseDb, 'users', playerId),
      { activeRoom: deleteField(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
}

export function liveRoomErrorMessage(error: unknown): string {
  const firebaseError = error as { code?: string; message?: string };
  if (firebaseError?.code === 'permission-denied') {
    return 'Could not sync this room. Check your sign-in and connection.';
  }
  return firebaseError?.message || 'Could not connect to this live room. Check your connection and try again.';
}
