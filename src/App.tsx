import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Home, History, KeyRound, Lock, Unlock } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen';
import { formatHistoryDate, loadHistory, saveHistory } from './utils/historyStore';
import type { HistoryEntry } from './utils/historyStore';
import { GameLobbyFlow } from './components/GameLobbyFlow';
import type { GameLaunchConfig, LobbyGameId } from './components/GameLobbyFlow';
import { FoodCrawlApp } from './food/FoodCrawlApp';
import type { FoodCrawl, StopRating } from './food/types';
import { INITIAL_CRAWLS } from './food/seedData';
import { generateAiFoodCrawl } from './food/planner';
import { PalshiApp } from './palshi/PalshiApp';
import type { PalshiNight } from './palshi/types';
import { WAGER_MODES } from './palshi/types';
import { createDemoNight, makePlayer } from './palshi/seedData';
import { PubGolfApp } from './golf/PubGolfApp';
import type { PubGolfCourse } from './golf/types';
import { parForDrink } from './golf/par';
import { createDemoPubGolf, planAiPubGolf } from './golf/seedData';
import { GemsCrawlApp } from './gems/GemsCrawlApp';
import type { GemCrawl } from './gems/types';
import { createDemoGemCrawl } from './gems/planner';
import { SushiApp } from './sushi/SushiApp';
import type { SushiSession } from './sushi/types';
import { createSeedSushiSession, makeSushiPlayer } from './sushi/types';
import { OnboardingChat } from './components/OnboardingChat';
import { AccountSheet } from './components/AccountSheet';
import { clearUser, loadUser, type SidequestUser } from './services/userIdentity';
import {
  firebaseAuth,
  ensureAnonymousFirebaseUser,
  signOutFirebase,
  subscribeFirebaseAuth,
} from './services/firebase';
import { PALSHI_ENABLED } from './services/featureFlags';
import { findRestorableSetupDraftGame } from './services/setupDraft';
import {
  clearPersistedActiveRoom,
  endLiveGameRoom,
  getLiveGameRoom,
  getUserActiveRoomCode,
  incrementLiveSushiCount,
  liveRoomErrorMessage,
  persistActiveRoom,
  resetLiveSushiCounts,
  saveLiveGolfScore,
  saveLiveRoomRating,
  subscribeLiveGameRoom,
  subscribeMemberRooms,
  updateLiveGameState,
} from './services/liveGameRooms';
import {
  mergeFoodRatings,
  mergeGolfScores,
  mergeSushiCounts,
  roomGameState,
  syncGameRoster,
  type LiveGameRoom,
  type LiveRoomChildDocument,
} from './services/liveRoomLogic';

type AppTab = 'home' | 'food' | 'palshi' | 'golf' | 'gems' | 'sushi';

const STORAGE_CRAWLS_KEY = 'sidequest_crawls_v1';
const STORAGE_PALSHI_KEY = 'sidequest_palshi_v1';
const STORAGE_GOLF_KEY = 'sidequest_golf_v1';
const STORAGE_GEMS_KEY = 'sidequest_gems_v2';
const STORAGE_SUSHI_KEY = 'sidequest_sushi_v1';

function loadCrawls(): FoodCrawl[] {
  try {
    const raw = localStorage.getItem(STORAGE_CRAWLS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return INITIAL_CRAWLS;
}

function loadPalshi(): PalshiNight {
  try {
    const raw = localStorage.getItem(STORAGE_PALSHI_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.players) && parsed.players.length >= 3) return parsed;
    }
  } catch {
    // ignore
  }
  return createDemoNight();
}

function normalizeGolfCourse(course: PubGolfCourse): PubGolfCourse {
  return {
    ...course,
    holes: course.holes.map((hole) => ({ ...hole, par: parForDrink(hole.drink) })),
  };
}

function loadGolf(): PubGolfCourse {
  try {
    const raw = localStorage.getItem(STORAGE_GOLF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.holes) && parsed.holes.length > 0) {
        return normalizeGolfCourse(parsed);
      }
    }
  } catch {
    // ignore
  }
  return normalizeGolfCourse(createDemoPubGolf());
}

function loadGems(): GemCrawl {
  try {
    const raw = localStorage.getItem(STORAGE_GEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.stops) && parsed.stops.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return createDemoGemCrawl();
}

function loadSushi(): SushiSession {
  try {
    const raw = localStorage.getItem(STORAGE_SUSHI_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.players) && parsed.players.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return createSeedSushiSession();
}

function roomTimestampMillis(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value &&
      typeof (value as { toMillis?: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number') return value;
  return Date.now();
}

function liveRoomHistoryEntry(room: LiveGameRoom, playerId: string): HistoryEntry {
  const shared = roomGameState(room);
  const config = room.config;
  const title = room.game === 'food'
    ? (shared as FoodCrawl | null)?.title || String(config.cuisine || 'Two Bites')
    : room.game === 'golf'
      ? (shared as PubGolfCourse | null)?.title || String(config.golfArea || 'Pub Golf')
      : (shared as SushiSession | null)?.restaurant || String(config.restaurant || 'Roll Call');
  const subtitle = room.game === 'food'
    ? (shared as FoodCrawl | null)?.city || String(config.city || '')
    : room.game === 'golf'
      ? (shared as PubGolfCourse | null)?.city || String(config.golfArea || '')
      : (shared as SushiSession | null)?.neighborhood || 'Sushi table';
  const summaryStat = room.game === 'food'
    ? `${(shared as FoodCrawl | null)?.stops.length || 0} stops`
    : room.game === 'golf'
      ? `${(shared as PubGolfCourse | null)?.holes.length || 0} holes`
      : `$${(shared as SushiSession | null)?.pricePerPerson || Number(config.sushiPrice) || 0} AYCE`;
  const updatedAt = roomTimestampMillis(room.updatedAt);
  return {
    id: room.code,
    roomCode: room.code,
    game: room.game,
    title,
    subtitle,
    dateLabel: formatHistoryDate(updatedAt),
    status: room.status,
    summaryStat,
    immortalized: room.status === 'ended',
    isHost: room.hostId === playerId,
    hostName: room.players.find((player) => player.id === room.hostId)?.name || 'Host',
    updatedAt,
  };
}

function resizeRatingPhoto(photoDataUrl?: string): Promise<{
  photoDataUrl?: string;
  tooLarge: boolean;
}> {
  if (!photoDataUrl) return Promise.resolve({ tooLarge: false });
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 800 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        resolve({ tooLarge: true });
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve({ tooLarge: true });
          return;
        }
        if (blob.size > 200 * 1024) {
          resolve({ tooLarge: true });
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve({
          photoDataUrl: typeof reader.result === 'string' ? reader.result : undefined,
          tooLarge: false,
        });
        reader.onerror = () => resolve({ tooLarge: true });
        reader.readAsDataURL(blob);
      }, 'image/jpeg', 0.7);
    };
    image.onerror = () => resolve({ tooLarge: true });
    image.src = photoDataUrl;
  });
}

export function App() {
  const [user, setUser] = useState<SidequestUser | null>(() => loadUser());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !loadUser());
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [tab, setTab] = useState<AppTab>('home');
  const [lobbyGame, setLobbyGame] = useState<LobbyGameId | null>(() => {
    try {
      if (localStorage.getItem('sidequest_active_room_v1')) return null;
    } catch {
      // ignore
    }
    return findRestorableSetupDraftGame();
  });
  const activeTab = !PALSHI_ENABLED && tab === 'palshi' ? 'home' : tab;
  const activeLobbyGame =
    !PALSHI_ENABLED && lobbyGame === 'palshi' ? null : lobbyGame;
  const [lobbyInitialMode, setLobbyInitialMode] = useState<'host' | 'join'>('host');
  const [crawls, setCrawls] = useState<FoodCrawl[]>(loadCrawls);
  const deferredCrawlPersistRef = useRef<FoodCrawl[] | null>(null);
  const [activeCrawlId, setActiveCrawlId] = useState<string>(() => loadCrawls()[0].id);
  const [palshiNight, setPalshiNight] = useState<PalshiNight>(loadPalshi);
  const [golfCourse, setGolfCourse] = useState<PubGolfCourse>(loadGolf);
  const [gemCrawl, setGemCrawl] = useState<GemCrawl>(loadGems);
  const [sushiSession, setSushiSession] = useState<SushiSession>(loadSushi);
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadHistory([
      {
        id: loadCrawls()[0].id,
        game: 'food',
        title: loadCrawls()[0].title,
        subtitle: loadCrawls()[0].city,
        dateLabel: 'Today',
        summaryStat: `${loadCrawls()[0].stops.length} stops`,
        immortalized: false,
        isHost: true,
        hostName: 'Aron',
      },
      {
        id: loadGolf().id,
        game: 'golf',
        title: loadGolf().title,
        subtitle: loadGolf().city,
        dateLabel: 'Today',
        summaryStat: `${loadGolf().holes.length} holes`,
        immortalized: false,
        isHost: false,
        hostName: 'Josh',
      },
      {
        id: loadSushi().id,
        game: 'sushi',
        title: loadSushi().restaurant,
        subtitle: loadSushi().neighborhood,
        dateLabel: 'Today',
        summaryStat: `$${loadSushi().pricePerPerson} AYCE`,
        immortalized: false,
        isHost: true,
        hostName: 'Aron',
      },
    ])
  );
  const [toast, setToast] = useState<string | null>(null);
  const [toastClosing, setToastClosing] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(() => firebaseAuth.currentUser?.uid || null);
  const [liveRoomCode, setLiveRoomCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem('sidequest_active_room_v1');
    } catch {
      return null;
    }
  });
  const [liveRoom, setLiveRoom] = useState<LiveGameRoom | null>(null);
  const rosterReconcileKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!liveRoom || liveRoom.status !== 'active' || liveRoom.hostId !== firebaseUid) return;
    const shared = roomGameState(liveRoom);
    const roster = liveRoom.game === 'food'
      ? (shared as FoodCrawl | null)?.crew
      : liveRoom.game === 'golf'
        ? (shared as PubGolfCourse | null)?.players
        : (shared as SushiSession | null)?.players;
    const missing = liveRoom.players.filter((player) => !roster?.some((member) => member.id === player.id));
    if (!missing.length) {
      rosterReconcileKeyRef.current = null;
      return;
    }
    const key = `${liveRoom.code}:${missing.map((player) => player.id).sort().join(',')}`;
    if (rosterReconcileKeyRef.current === key) return;
    rosterReconcileKeyRef.current = key;
    const synced = syncGameRoster(liveRoom.game, liveRoom.state, liveRoom.players, true);
    const stateKey = liveRoom.game === 'food' ? 'crawl' : liveRoom.game === 'golf' ? 'course' : 'session';
    void updateLiveGameState(liveRoom.code, liveRoom.game, synced[stateKey])
      .catch((error) => {
        rosterReconcileKeyRef.current = null;
        showToast(liveRoomErrorMessage(error));
      });
  }, [liveRoom, firebaseUid]);
  const [initialLiveRoom, setInitialLiveRoom] = useState<LiveGameRoom | null>(null);
  const [cloudHistory, setCloudHistory] = useState<HistoryEntry[]>([]);
  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(firebaseAuth.currentUser));
  const pendingAuthResumeRef = useRef<((verified: boolean) => void) | null>(null);
  const pendingActionUidRef = useRef<string | null>(null);
  const resumeActionVersionRef = useRef(0);
  const resumeAttemptedRef = useRef<string | null>(null);

  const mergedHistory = [...cloudHistory, ...history].reduce<HistoryEntry[]>((entries, entry) => {
    const key = entry.roomCode ? `room:${entry.roomCode}` : `entry:${entry.id}`;
    if (!entries.some((current) =>
      (current.roomCode ? `room:${current.roomCode}` : `entry:${current.id}`) === key
    )) entries.push(entry);
    return entries;
  }, []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 20);

  useEffect(() => {
    if (!PALSHI_ENABLED && tab === 'palshi') setTab('home');
    if (!PALSHI_ENABLED && lobbyGame === 'palshi') {
      setLobbyGame(null);
      setLobbyInitialMode('host');
    }
    document.body.classList.toggle('theme-palshi', PALSHI_ENABLED && activeTab === 'palshi');
    document.body.classList.toggle('theme-golf', activeTab === 'golf');
    document.body.classList.toggle('theme-gems', activeTab === 'gems');
    document.body.classList.toggle('theme-sushi', activeTab === 'sushi');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [tab, lobbyGame, activeTab]);

  useEffect(() => {
    if (deferredCrawlPersistRef.current === crawls) {
      deferredCrawlPersistRef.current = null;
      return;
    }
    try {
      localStorage.setItem(STORAGE_CRAWLS_KEY, JSON.stringify(crawls));
    } catch {
      // ignore
    }
  }, [crawls]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALSHI_KEY, JSON.stringify(palshiNight));
    } catch {
      // ignore
    }
  }, [palshiNight]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GOLF_KEY, JSON.stringify(golfCourse));
    } catch {
      // ignore
    }
  }, [golfCourse]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GEMS_KEY, JSON.stringify(gemCrawl));
    } catch {
      // ignore
    }
  }, [gemCrawl]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SUSHI_KEY, JSON.stringify(sushiSession));
    } catch {
      // ignore
    }
  }, [sushiSession]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  const activeCrawl = crawls.find((c) => c.id === activeCrawlId) || crawls[0];

  const applyLiveRoomSnapshot = (room: LiveGameRoom, children: LiveRoomChildDocument[]) => {
    setLiveRoom(room);
    const shared = roomGameState(room);
    if (shared && room.game === 'food') {
      const crawl = shared as FoodCrawl;
      const palette = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#74a846', '#9b5de5'];
      const rostered = {
        ...crawl,
        crew: room.players.map((player, index) => ({
          id: player.id,
          name: player.name,
          color: crawl.crew.find((member) => member.id === player.id)?.color ||
            palette[index % palette.length],
        })),
      };
      const merged = mergeFoodRatings(rostered, children);
      startTransition(() => setCrawls((previous) => previous.some((item) => item.id === merged.id)
        ? previous.map((item) => item.id === merged.id ? merged : item)
        : [merged, ...previous]));
      setActiveCrawlId(merged.id);
    } else if (shared && room.game === 'golf') {
      const course = normalizeGolfCourse(shared as PubGolfCourse);
      const palette = ['#13294b', '#5da9cf', '#3a7ca5', '#8ecae6', '#486581', '#7b8794'];
      const rostered = {
        ...course,
        players: room.players.map((player, index) => ({
          id: player.id,
          name: player.name,
          initials: player.name.slice(0, 2).toUpperCase(),
          color: course.players.find((member) => member.id === player.id)?.color ||
            palette[index % palette.length],
        })),
      };
      setGolfCourse(mergeGolfScores(rostered, children));
    } else if (shared && room.game === 'sushi') {
      const session = shared as SushiSession;
      const rostered = {
        ...session,
        players: room.players.map((player, index) => ({
          ...makeSushiPlayer(player.name, index, 0),
          ...session.players.find((member) => member.id === player.id),
          id: player.id,
          name: player.name,
        })),
      };
      setSushiSession(mergeSushiCounts(rostered, children));
    }
    if (room.status === 'ended' && firebaseUid) {
      try {
        if (localStorage.getItem('sidequest_active_room_v1') === room.code) {
          void clearPersistedActiveRoom(firebaseUid).catch(() => {});
        }
      } catch {
        // Ignore unavailable storage.
      }
    }
  };

  useEffect(() => subscribeFirebaseAuth((authUser) => {
    setFirebaseUid(authUser?.uid || null);
    setAuthReady(true);
  }), []);

  const finishAuthGate = (verified: boolean) => {
    const resume = pendingAuthResumeRef.current;
    pendingAuthResumeRef.current = null;
    if (verified && resume && firebaseAuth.currentUser) {
      pendingActionUidRef.current = firebaseAuth.currentUser.uid;
    }
    resume?.(verified);
  };

  const requestLiveAuth = (
    resume: (verified: boolean) => void,
    _allowSinglePhone: boolean
  ) => {
    resumeActionVersionRef.current += 1;
    setLiveRoomCode(null);
    setLiveRoom(null);
    setInitialLiveRoom(null);
    pendingAuthResumeRef.current = resume;
    if (!authReady) return;
    void ensureAnonymousFirebaseUser()
      .then(() => finishAuthGate(true))
      .catch(() => finishAuthGate(false));
  };

  useEffect(() => {
    if (!authReady || !pendingAuthResumeRef.current) return;
    void ensureAnonymousFirebaseUser()
      .then(() => finishAuthGate(true))
      .catch(() => finishAuthGate(false));
  }, [authReady, firebaseUid]);

  useEffect(() => {
    if (authReady && user && !showOnboarding && !firebaseAuth.currentUser) {
      void ensureAnonymousFirebaseUser().catch(() => {});
    }
  }, [authReady, firebaseUid, showOnboarding, user]);

  useEffect(() => {
    if (!firebaseUid) {
      setCloudHistory([]);
      return;
    }
    return subscribeMemberRooms(
      firebaseUid,
      (rooms) => {
        setCloudHistory(rooms.map((room) => liveRoomHistoryEntry(room, firebaseUid)));
      },
      (error) => showToast(liveRoomErrorMessage(error))
    );
  }, [firebaseUid]);

  useEffect(() => {
    if (!liveRoomCode || !firebaseUid || pendingAuthResumeRef.current) return;
    const actionVersion = resumeActionVersionRef.current;
    return subscribeLiveGameRoom(
      liveRoomCode,
      ({ room, children }) => {
        if (actionVersion === resumeActionVersionRef.current && !pendingAuthResumeRef.current) {
          applyLiveRoomSnapshot(room, children);
        }
      },
      (error) => showToast(liveRoomErrorMessage(error))
    );
  }, [liveRoomCode, firebaseUid]);

  useEffect(() => {
    if (
      !firebaseUid ||
      showOnboarding ||
      pendingAuthResumeRef.current ||
      resumeAttemptedRef.current === firebaseUid
    ) return;
    if (pendingActionUidRef.current === firebaseUid) {
      pendingActionUidRef.current = null;
      resumeAttemptedRef.current = firebaseUid;
      return;
    }
    resumeAttemptedRef.current = firebaseUid;
    const actionVersion = resumeActionVersionRef.current;
    let cancelled = false;
    let storedCode: string | null = null;
    try {
      storedCode = localStorage.getItem('sidequest_active_room_v1');
    } catch {
      storedCode = null;
    }
    void (storedCode ? Promise.resolve(storedCode) : getUserActiveRoomCode(firebaseUid))
      .then((code) => code ? getLiveGameRoom(code) : null)
      .then((room) => {
        if (cancelled || actionVersion !== resumeActionVersionRef.current) return;
        if (!room || room.status === 'ended' || !room.memberIds.includes(firebaseUid)) {
          void clearPersistedActiveRoom(firebaseUid).catch(() => {});
          setLiveRoomCode(null);
          return;
        }
        setInitialLiveRoom(room);
        setLiveRoomCode(room.code);
        setLobbyGame(room.game);
        setLobbyInitialMode('join');
        setTab('home');
      }).catch((error) => {
      if (!cancelled && actionVersion === resumeActionVersionRef.current) {
        showToast(liveRoomErrorMessage(error));
      }
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseUid, showOnboarding]);

  const isGameImmortalized = (game: LobbyGameId): boolean => {
    if (liveRoom?.game === game) return liveRoom.status === 'ended';
    const id =
      game === 'food'
        ? activeCrawl.id
        : game === 'palshi'
          ? palshiNight.id
          : game === 'golf'
            ? golfCourse.id
            : sushiSession.id;
    const byId = history.find((h) => h.id === id);
    return byId?.immortalized ?? false;
  };

  const handleToggleImmortalize = (entryId: string) => {
    const liveEntry = mergedHistory.find((entry) => entry.id === entryId);
    if (liveEntry?.roomCode && liveRoom?.code === liveEntry.roomCode) {
      if (liveRoom.status === 'ended') {
        showToast('This live game has already ended.');
        return;
      }
      const playerId = firebaseAuth.currentUser?.uid;
      if (!playerId) {
        showToast('Sign in to end this live game.');
        return;
      }
      void endLiveGameRoom(liveRoom.code).then(() => {
        showToast(`Immortalized "${liveEntry.title}" · all values locked.`);
      }).catch((error) => showToast(liveRoomErrorMessage(error)));
      return;
    }
    const entry = mergedHistory.find((item) => item.id === entryId);
    if (entry?.roomCode) {
      const remoteRoom = cloudHistory.find((item) => item.roomCode === entry.roomCode);
      if (remoteRoom?.immortalized) {
        showToast('This live game has already ended.');
        return;
      }
      void endLiveGameRoom(entry.roomCode).then(() => {
        showToast(`Immortalized "${entry.title}" · all values locked.`);
      }).catch((error) => showToast(liveRoomErrorMessage(error)));
      return;
    }
    setHistory((prev) =>
      prev.map((h) => {
        if (h.id !== entryId) return h;
        if (h.isHost === false) {
          showToast(`Only ${h.hostName || 'the host'} can immortalize this game.`);
          return h;
        }
        const nextVal = !h.immortalized;
        showToast(
          nextVal
            ? `Immortalized "${h.title}" · all values locked.`
            : `Unimmortalized "${h.title}" · editable again.`
        );
        return { ...h, immortalized: nextVal };
      })
    );
  };

  const handleRenameHistory = (entryId: string, newTitle: string) => {
    const clean = newTitle.trim();
    if (!clean) return;
    setHistory((prev) =>
      prev.map((h) => (h.id === entryId && h.isHost !== false ? { ...h, title: clean } : h))
    );
    showToast(`Renamed to "${clean}"`);
  };

  const handleDeleteHistory = (entryId: string) => {
    const target = history.find((h) => h.id === entryId);
    if (!target) return;
    setHistory((prev) => prev.filter((h) => h.id !== entryId));
    showToast(
      target.isHost === false
        ? `Removed "${target.title}" from your history.`
        : `Deleted "${target.title}".`
    );
  };

  const handleShareHistory = (entry: HistoryEntry) => {
    const text = `Sidequest · ${entry.title} (${entry.summaryStat})${entry.roomCode ? ` · Room ${entry.roomCode}` : ''}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast(`Copied recap for "${entry.title}"`);
  };

  const recordHistory = (entry: HistoryEntry) => {
    const enriched: HistoryEntry = {
      isHost: true,
      hostName: 'Aron',
      updatedAt: Date.now(),
      ...entry,
    };
    setHistory((prev) => [
      enriched,
      ...prev.filter((h) => h.id !== enriched.id && h.roomCode !== enriched.roomCode),
    ]);
  };

  useEffect(() => {
    if (!toast) return;
    setToastClosing(false);
    const tOut = setTimeout(() => setToastClosing(true), 2950);
    const tClear = setTimeout(() => {
      setToast(null);
      setToastClosing(false);
    }, 3200);
    return () => {
      clearTimeout(tOut);
      clearTimeout(tClear);
    };
  }, [toast]);

  const handleCreateCrawl = (crawl: FoodCrawl) => {
    setCrawls((prev) => [crawl, ...prev.filter((item) => item.id !== crawl.id)]);
    setActiveCrawlId(crawl.id);
  };

  const handleUpdateCrawl = (updated: FoodCrawl) => {
    if (isGameImmortalized('food')) {
      showToast('This crawl is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    if (liveRoom?.game === 'food' && liveRoomCode) {
      const shared = {
        ...updated,
        stops: updated.stops.map((stop) => ({ ...stop, ratings: {} })),
      };
      setCrawls((prev) => prev.map((crawl) => crawl.id === updated.id ? updated : crawl));
      void updateLiveGameState(liveRoomCode, 'food', shared)
        .catch((error) => showToast(liveRoomErrorMessage(error)));
      return;
    }
    setCrawls((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleSaveRating = (crawlId: string, stopId: string, rating: StopRating): boolean => {
    if (isGameImmortalized('food')) {
      showToast('This crawl is immortalized. Unimmortalize it in Game History to edit.');
      return false;
    }
    let liveSave: {
      code: string;
      reviewerName: string;
    } | null = null;
    if (liveRoom?.game === 'food' && liveRoomCode) {
      const playerId = firebaseAuth.currentUser?.uid;
      const player = liveRoom.players.find((item) => item.id === playerId);
      if (!playerId || !player || player.isGuest) {
        showToast('Sign in to rate this stop.');
        return false;
      }
      const reviewer = liveRoom.players.find((item) => item.id === rating.reviewerId);
      if (
        rating.reviewerId !== playerId &&
        !(liveRoom.hostId === playerId && reviewer?.isGuest)
      ) {
        showToast('You can only rate for yourself or a guest.');
        return false;
      }
      liveSave = {
        code: liveRoomCode,
        reviewerName: reviewer?.name || loadUser()?.firstName || player.name,
      };
    }
    const previousRating = crawls.find((crawl) => crawl.id === crawlId)
      ?.stops.find((stop) => stop.id === stopId)?.ratings[rating.reviewerId];
    let optimisticCrawls: FoodCrawl[] | null = null;

    const persist = async () => {
      if (!optimisticCrawls) return;
      try {
        const photo = await resizeRatingPhoto(rating.photoDataUrl);
        const savedRating = { ...rating, photoDataUrl: photo.photoDataUrl };
        if (liveSave) {
          await saveLiveRoomRating(
            liveSave.code,
            stopId,
            savedRating,
            rating.reviewerId,
            liveSave.reviewerName
          );
        } else {
          const savedCrawls = optimisticCrawls.map((crawl) => crawl.id !== crawlId ? crawl : {
            ...crawl,
            stops: crawl.stops.map((stop) => stop.id === stopId
              ? { ...stop, ratings: { ...stop.ratings, [rating.reviewerId]: savedRating } }
              : stop),
          });
          localStorage.setItem(STORAGE_CRAWLS_KEY, JSON.stringify(savedCrawls));
          deferredCrawlPersistRef.current = savedCrawls;
          setCrawls(savedCrawls);
        }
        if (photo.tooLarge) showToast('Photo too large');
      } catch (error) {
        setCrawls((current) => current.map((crawl) => crawl.id !== crawlId ? crawl : {
          ...crawl,
          stops: crawl.stops.map((stop) => {
            if (stop.id !== stopId) return stop;
            const ratings = { ...stop.ratings };
            if (previousRating) ratings[rating.reviewerId] = previousRating;
            else delete ratings[rating.reviewerId];
            return { ...stop, ratings };
          }),
        }));
        showToast(liveSave ? liveRoomErrorMessage(error) : 'Could not save rating. Try again.');
      }
    };
    const applyOptimisticRating = () => {
      optimisticCrawls = crawls.map((crawl) => crawl.id !== crawlId ? crawl : {
        ...crawl,
        stops: crawl.stops.map((stop) => stop.id === stopId
          ? { ...stop, ratings: { ...stop.ratings, [rating.reviewerId]: rating } }
          : stop),
      });
      deferredCrawlPersistRef.current = optimisticCrawls;
      startTransition(() => setCrawls(optimisticCrawls!));
      requestAnimationFrame(() => {
        const run = () => void persist();
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(run, { timeout: 500 });
        } else {
          window.setTimeout(run, 180);
        }
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(applyOptimisticRating));
    return true;
  };

  const handleStartFromLobby = (cfg: GameLaunchConfig, room?: LiveGameRoom) => {
    if (cfg.game === 'palshi' && !PALSHI_ENABLED) {
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
      return;
    }
    if (room) {
      setLiveRoom(room);
      setLiveRoomCode(room.code);
      setInitialLiveRoom(null);
    }
    if (cfg.game === 'food') {
      const base =
        (room ? roomGameState(room) as FoodCrawl | null : null) ??
        cfg.plannedFoodCrawl ??
        generateAiFoodCrawl({
          cuisine: cfg.cuisine || 'Pizza',
          city: cfg.city || 'NYC',
          stopCount: cfg.stopCount || 5,
          crewNames: cfg.players,
        });
      const foodPalette = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#74a846', '#9b5de5'];
      const created: FoodCrawl = {
        ...base,
        crew: room
          ? room.players.map((player, i) => ({
              id: player.id,
              name: player.name,
              color: foodPalette[i % foodPalette.length],
            }))
          : cfg.players.map((name, i) => ({
              id: `crew-${i}-${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
              name,
              color: foodPalette[i % foodPalette.length],
            })),
        stops: room ? base.stops.map((stop) => ({ ...stop, ratings: {} })) : base.stops,
      };
      handleCreateCrawl(created);
      recordHistory({
        id: room?.code || created.id,
        game: 'food',
        title: created.title,
        subtitle: created.city,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `${created.stops.length} stops`,
        immortalized: false,
        isHost: room ? room.hostId === firebaseUid : true,
        hostName: room?.players.find((player) => player.id === room.hostId)?.name || user?.firstName,
        updatedAt: Date.now(),
      });
      setLobbyGame(null);
      setTab('food');
      return;
    }

    if (cfg.game === 'palshi') {
      const mode = cfg.wagerMode || 'drinks';
      const startBal = WAGER_MODES[mode].startingBankroll;
      const demo = createDemoNight();
      const players = cfg.players.map((name, i) => makePlayer(name, i, startBal));
      const nextNight: PalshiNight = {
        ...demo,
        id: `night-${Date.now()}`,
        title: cfg.nightTitle?.trim() || 'Palshi Night',
        wagerMode: mode,
        players: players.length >= 3 ? players : demo.players,
      };
      setPalshiNight(nextNight);
      recordHistory({
        id: nextNight.id,
        game: 'palshi',
        title: nextNight.title,
        subtitle: nextNight.location,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `${nextNight.markets.length} markets`,
        immortalized: false,
      });
      setLobbyGame(null);
      setTab('palshi');
      return;
    }

    if (cfg.game === 'golf') {
      const palette = ['#13294b', '#5da9cf', '#3a7ca5', '#8ecae6', '#486581', '#7b8794'];
      const base =
        (room ? roomGameState(room) as PubGolfCourse | null : null) ??
        cfg.plannedGolfCourse ??
        planAiPubGolf({
          area: cfg.golfArea || 'West Village to LES',
          holeCount: cfg.holeCount || 9,
          playerNames: cfg.players,
          activityMode: cfg.activityMode || 'constant_random',
        });
      const created: PubGolfCourse = {
        ...base,
        players: room
          ? room.players.map((player, i) => ({
              id: player.id,
              name: player.name,
              initials: player.name.slice(0, 2).toUpperCase(),
              color: palette[i % palette.length],
            }))
          : cfg.players.map((name, i) => ({
              id: `gp-${i}-${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
              name,
              initials: name.slice(0, 2).toUpperCase(),
              color: palette[i % palette.length],
            })),
        holes: base.holes.map((hole) => ({
          ...hole,
          par: parForDrink(hole.drink),
          ...(room ? { scores: {} } : {}),
        })),
      };
      setGolfCourse(created);
      recordHistory({
        id: room?.code || created.id,
        game: 'golf',
        title: created.title,
        subtitle: created.city,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `${created.holes.length} holes`,
        immortalized: false,
        isHost: room ? room.hostId === firebaseUid : true,
        hostName: room?.players.find((player) => player.id === room.hostId)?.name || user?.firstName,
        updatedAt: Date.now(),
      });
      setLobbyGame(null);
      setTab('golf');
      return;
    }

    if (cfg.game === 'sushi') {
      const base = room ? roomGameState(room) as SushiSession | null : null;
      const players = room
        ? room.players.map((player, index) => ({
            ...makeSushiPlayer(player.name, index, 0),
            ...base?.players.find((item) => item.id === player.id),
            id: player.id,
            name: player.name,
          }))
        : cfg.players.map((name, i) => makeSushiPlayer(name, i, 0));
      const nextSushi: SushiSession = base
        ? { ...base, players }
        : {
            id: `sushi-${Date.now()}`,
            restaurant: cfg.restaurant?.trim() || 'Shinju Sushi',
            neighborhood: 'NYC',
            pricePerPerson: cfg.sushiPrice || 38,
            unit: cfg.sushiUnit || 'pieces',
            players,
          };
      setSushiSession(nextSushi);
      recordHistory({
        id: room?.code || nextSushi.id,
        game: 'sushi',
        title: nextSushi.restaurant,
        subtitle: nextSushi.neighborhood,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `$${nextSushi.pricePerPerson} AYCE`,
        immortalized: false,
        isHost: room ? room.hostId === firebaseUid : true,
        hostName: room?.players.find((player) => player.id === room.hostId)?.name || user?.firstName,
        updatedAt: Date.now(),
      });
      setLobbyGame(null);
      setTab('sushi');
    }
  };

  const guardedUpdatePalshi = (next: PalshiNight) => {
    if (isGameImmortalized('palshi')) {
      showToast('This PALSHI night is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    setPalshiNight(next);
  };

  const guardedUpdateGolf = (next: PubGolfCourse) => {
    if (isGameImmortalized('golf')) {
      showToast('This Pub Golf round is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    const normalizedCourse = normalizeGolfCourse(next);
    const normalizedNext = liveRoom?.game === 'golf'
      ? {
          ...normalizedCourse,
          holes: normalizedCourse.holes.map((hole) => {
            const previousScores = golfCourse.holes.find((item) => item.id === hole.id)?.scores || {};
            const scores = { ...hole.scores };
            const scorePlayerIds = new Set([...Object.keys(previousScores), ...Object.keys(scores)]);
            scorePlayerIds.forEach((playerId) => {
              const previous = previousScores[playerId];
              const nextScore = scores[playerId];
              if (JSON.stringify(previous) === JSON.stringify(nextScore)) return;
              const target = liveRoom.players.find((player) => player.id === playerId);
              const mayWrite = playerId === firebaseUid ||
                (liveRoom.hostId === firebaseUid && Boolean(target?.isGuest));
              if (mayWrite) return;
              if (previous) scores[playerId] = previous;
              else delete scores[playerId];
            });
            return { ...hole, scores };
          }),
        }
      : normalizedCourse;
    startTransition(() => setGolfCourse(normalizedNext));
    if (liveRoom?.game === 'golf' && liveRoomCode) {
      const shared = {
        ...normalizedNext,
        holes: normalizedNext.holes.map((hole) => ({ ...hole, scores: {} })),
      };
      const changedScores: Array<{ playerId: string; holeId: string; score: { strokes: number; penalty: number } }> = [];
      normalizedNext.holes.forEach((hole) => {
        Object.entries(hole.scores).forEach(([playerId, score]) => {
          const previous = golfCourse.holes.find((item) => item.id === hole.id)?.scores[playerId];
          if (JSON.stringify(previous) !== JSON.stringify(score)) {
            changedScores.push({ playerId, holeId: hole.id, score });
          }
        });
      });
      void Promise.all([
        updateLiveGameState(liveRoomCode, 'golf', shared),
        ...changedScores.map(({ playerId, holeId, score }) =>
          saveLiveGolfScore(liveRoomCode, playerId, holeId, score)
        ),
      ]).catch((error) => showToast(liveRoomErrorMessage(error)));
    }
  };

  const guardedUpdateSushi = (next: SushiSession) => {
    if (isGameImmortalized('sushi')) {
      showToast('This Roll Call table is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    setSushiSession(next);
    if (liveRoom?.game === 'sushi' && liveRoomCode) {
      const shared = {
        ...next,
        players: next.players.map((player) => ({ ...player, count: 0 })),
      };
      void updateLiveGameState(liveRoomCode, 'sushi', shared)
        .catch((error) => showToast(liveRoomErrorMessage(error)));
    }
  };

  const handleAdjustSushiCount = (playerId: string, delta: number) => {
    if (isGameImmortalized('sushi')) return;
    if (liveRoom?.game === 'sushi' && liveRoomCode) {
      void incrementLiveSushiCount(liveRoomCode, playerId, delta)
        .catch((error) => showToast(liveRoomErrorMessage(error)));
    }
  };

  const handleResetSushiCounts = () => {
    if (isGameImmortalized('sushi')) return;
    if (liveRoom?.game === 'sushi' && liveRoomCode) {
      void resetLiveSushiCounts(liveRoomCode, liveRoom.players.map((player) => player.id))
        .catch((error) => showToast(liveRoomErrorMessage(error)));
    }
  };

  const displayedLiveRoom = liveRoom?.game === activeTab ? liveRoom : null;
  const currentImmortalEntry = displayedLiveRoom
    ? displayedLiveRoom.status === 'ended'
      ? mergedHistory.find((entry) => entry.roomCode === displayedLiveRoom.code) ||
        liveRoomHistoryEntry(displayedLiveRoom, firebaseUid || '')
      : null
    : activeTab === 'food' || activeTab === 'palshi' || activeTab === 'golf' || activeTab === 'sushi'
      ? mergedHistory.find(
          (entry) =>
            entry.immortalized &&
            entry.id ===
              (activeTab === 'food'
                ? activeCrawl.id
                : activeTab === 'palshi'
                  ? palshiNight.id
                  : activeTab === 'golf'
                    ? golfCourse.id
                    : sushiSession.id)
        ) || null
      : null;

  const isHomeScreen = !showOnboarding && !activeLobbyGame && activeTab === 'home';
  const [homeDockFocus, setHomeDockFocus] = useState<'home' | 'history'>('home');
  const [navDir, setNavDir] = useState<'push' | 'pop' | 'none'>('none');
  const backToHomeViewRef = useRef<'home' | 'history'>('home');
  const leaveLiveRoom = () => {
    let isPersistedRoom = false;
    try {
      isPersistedRoom = localStorage.getItem('sidequest_active_room_v1') === liveRoomCode;
    } catch {
      // Ignore unavailable storage.
    }
    if (liveRoomCode && (
      isPersistedRoom ||
      (liveRoom?.code === liveRoomCode && liveRoom.status !== 'ended')
    )) {
      void clearPersistedActiveRoom(firebaseUid || undefined).catch(() => {});
    }
    setLiveRoomCode(null);
    setLiveRoom(null);
    setInitialLiveRoom(null);
  };
  const [dockPulse, setDockPulse] = useState<'idle' | 'compress' | 'expand'>('idle');
  const prevHomeRef = useRef<boolean>(isHomeScreen);

  useEffect(() => {
    const scroller = document.querySelector('.iphone-scroll');
    if (scroller) scroller.scrollTop = 0;
    else window.scrollTo(0, 0);
  }, [tab, lobbyGame]);

  useLayoutEffect(() => {
    if (prevHomeRef.current !== isHomeScreen) {
      setDockPulse(isHomeScreen ? 'expand' : 'compress');
      prevHomeRef.current = isHomeScreen;
      const t = window.setTimeout(() => setDockPulse('idle'), 220);
      return () => window.clearTimeout(t);
    }
  }, [isHomeScreen]);

  const handleDockHome = () => {
    setHomeDockFocus('home');
    if (!isHomeScreen) {
      leaveLiveRoom();
      setNavDir('pop');
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
    }
    window.requestAnimationFrame(() => {
      const scroller = document.querySelector('.iphone-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleDockHistory = () => {
    setHomeDockFocus('history');
    if (!isHomeScreen) {
      leaveLiveRoom();
      setNavDir('pop');
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
    }
    window.requestAnimationFrame(() => {
      const scroller = document.querySelector('.iphone-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleDockJoin = () => {
    setNavDir('push');
    backToHomeViewRef.current = isHomeScreen ? homeDockFocus : 'home';
    setLobbyInitialMode('join');
    setLobbyGame('food');
  };

  const handleBackToRoot = () => {
    leaveLiveRoom();
    setNavDir('pop');
    setLobbyGame(null);
    setLobbyInitialMode('host');
    setHomeDockFocus(backToHomeViewRef.current);
    setTab('home');
  };

  return (
    <div className="iphone-stage">
      <div className="iphone-chassis">
        <span className="iphone-btn-action" aria-hidden="true" />
        <span className="iphone-btn-vol-up" aria-hidden="true" />
        <span className="iphone-btn-vol-down" aria-hidden="true" />
        <span className="iphone-btn-power" aria-hidden="true" />
        <div className={`iphone-screen ${showOnboarding ? 'is-onboarding' : ''}`}>
          <div className="iphone-statusbar" aria-hidden="true">
            <span className="iphone-time">9:41</span>
            <div className="iphone-island">
              <span className="iphone-camera" />
            </div>
            <div className="iphone-status-icons">
              <svg width="16" height="11" viewBox="0 0 18 12" fill="currentColor">
                <rect x="0" y="7.5" width="3" height="4.5" rx="1" />
                <rect x="4.5" y="5" width="3" height="7" rx="1" />
                <rect x="9" y="2.5" width="3" height="9.5" rx="1" />
                <rect x="13.5" y="0" width="3" height="12" rx="1" />
              </svg>
              <svg width="15" height="11" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M1.5 4.2C5.2 0.8 10.8 0.8 14.5 4.2" />
                <path d="M4.2 7C6.4 5 9.6 5 11.8 7" />
                <circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" />
              </svg>
              <svg width="24" height="12" viewBox="0 0 27 13" fill="none">
                <rect x="0.75" y="0.75" width="22.5" height="11.5" rx="3.2" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
                <rect x="2.6" y="2.6" width="18.8" height="7.8" rx="1.7" fill="currentColor" />
                <path d="M25 4.5V8.5C25.9 8.2 26.5 7.4 26.5 6.5C26.5 5.6 25.9 4.8 25 4.5Z" fill="currentColor" fillOpacity="0.45" />
              </svg>
            </div>
          </div>
          <div className="iphone-scroll">
    <div className="app-root">
      {showOnboarding ? (
        <OnboardingChat
          onComplete={(nextUser) => {
            setUser(nextUser);
            setShowOnboarding(false);
            showToast(`Welcome, ${nextUser.firstName}!`);
          }}
        />
      ) : (
      <>
      <div
        key={activeLobbyGame ? `lobby-${activeLobbyGame}-${lobbyInitialMode}` : `tab-${activeTab}`}
        className={`screen-transition ${navDir === 'push' ? 'dir-push' : navDir === 'pop' ? 'dir-pop' : ''}`}
      >
      {activeLobbyGame && (
        <GameLobbyFlow
          game={activeLobbyGame}
          initialMode={lobbyInitialMode}
          initialRoom={initialLiveRoom}
          currentUserName={user?.firstName}
          onSwitchGame={(nextGame, room) => {
            if (nextGame === 'palshi' && !PALSHI_ENABLED) {
              handleBackToRoot();
              return;
            }
            if (room) {
              setInitialLiveRoom(room);
              setLiveRoom(room);
              setLiveRoomCode(room.code);
            }
            setLobbyInitialMode('join');
            setLobbyGame(nextGame);
          }}
          onBackHome={handleBackToRoot}
          onResumeActive={() => {
            const target = lobbyGame;
            setLobbyGame(null);
            setLobbyInitialMode('host');
            backToHomeViewRef.current = 'home';
            setTab(target === 'palshi' && !PALSHI_ENABLED ? 'home' : target || 'home');
          }}
          onStartGame={(payload, room) => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            handleStartFromLobby(payload, room);
          }}
          onLiveRoomChange={(room) => {
            if (!room) return;
            setLiveRoomCode(room.code);
            setLiveRoom(room);
            setInitialLiveRoom(room.status === 'lobby' ? room : null);
          }}
          authReady={authReady}
          authUserId={firebaseUid}
          onRequireAuth={requestLiveAuth}
          onToast={showToast}
        />
      )}

      {!activeLobbyGame && activeTab === 'home' && (
        <HomeScreen
          view={homeDockFocus}
          user={user}
          onOpenAccount={() => setAccountSheetOpen(true)}
          onSelectHome={() => setHomeDockFocus('home')}
          onOpenFood={() => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            setLobbyInitialMode('host');
            setLobbyGame('food');
          }}
          onOpenGolf={() => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            setLobbyInitialMode('host');
            setLobbyGame('golf');
          }}
          onOpenGems={() => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            setTab('gems');
          }}
          onOpenSushi={() => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            setLobbyInitialMode('host');
            setLobbyGame('sushi');
          }}
          activeCrawl={activeCrawl}
          golfCourse={golfCourse}
          gemCrawl={gemCrawl}
          sushiSession={sushiSession}
          history={mergedHistory}
          onOpenHistoryGame={(entry) => {
            if (entry.game === 'palshi' && !PALSHI_ENABLED) {
              setTab('home');
              setHomeDockFocus('home');
              return;
            }
            setNavDir('push');
            backToHomeViewRef.current = 'history';
            setHomeDockFocus('history');
            if (entry.roomCode) {
              void getLiveGameRoom(entry.roomCode).then((room) => {
                if (!room) {
                  if (entry.game === 'food' && crawls.some((crawl) => crawl.id === entry.id)) {
                    setActiveCrawlId(entry.id);
                  }
                  setTab(entry.game);
                  return;
                }
                setLiveRoom(room);
                setLiveRoomCode(room.code);
                setInitialLiveRoom(room.status === 'lobby' ? room : null);
                if (room.status !== 'ended' && firebaseUid) {
                  void persistActiveRoom(room.code, firebaseUid).catch((error) =>
                    showToast(liveRoomErrorMessage(error))
                  );
                }
                if (room.status === 'lobby') {
                  setLobbyInitialMode('join');
                  setLobbyGame(room.game);
                  setTab('home');
                } else {
                  setLobbyGame(null);
                  setTab(room.game);
                }
              }).catch((error) => showToast(liveRoomErrorMessage(error)));
              return;
            }
            if (entry.game === 'food' && crawls.some((c) => c.id === entry.id)) {
              setActiveCrawlId(entry.id);
            }
            setTab(entry.game);
          }}
          onToggleImmortalize={handleToggleImmortalize}
          onRenameHistory={handleRenameHistory}
          onDeleteHistory={handleDeleteHistory}
          onShareHistory={handleShareHistory}
          onPlayAgainHistory={(entry) => {
            if (entry.game === 'palshi' && !PALSHI_ENABLED) {
              setTab('home');
              setHomeDockFocus('home');
              return;
            }
            setNavDir('push');
            backToHomeViewRef.current = 'history';
            setLobbyInitialMode('host');
            setLobbyGame(entry.game);
          }}
        />
      )}

      {!activeLobbyGame && currentImmortalEntry && (
        <div className="immortalized-banner">
          <div className="wrap immortalized-banner-inner">
            <span className="immortalized-label mono">
              <Lock size={13} />
              <span>IMMORTALIZED · ALL VALUES LOCKED</span>
            </span>
            {currentImmortalEntry.isHost !== false && !currentImmortalEntry.roomCode && (
              <button
                type="button"
                className="btn small ghost"
                onClick={() => handleToggleImmortalize(currentImmortalEntry.id)}
              >
                <Unlock size={13} />
                <span>Unimmortalize</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!activeLobbyGame && activeTab === 'food' && (
        <FoodCrawlApp
          crawls={crawls}
          activeCrawlId={activeCrawlId}
          onSelectCrawl={setActiveCrawlId}
          onCreateCrawl={handleCreateCrawl}
          onUpdateCrawl={handleUpdateCrawl}
          onSaveRating={handleSaveRating}
          onBackHome={handleBackToRoot}
          onToast={showToast}
          liveMode={liveRoom?.game === 'food'}
          livePlayerId={firebaseUid || undefined}
          livePlayerIsHost={Boolean(liveRoom && liveRoom.hostId === firebaseUid)}
          liveGuestIds={liveRoom?.players.filter((player) => player.isGuest).map((player) => player.id) || []}
          livePlayerCount={liveRoom?.players.length}
          readOnly={liveRoom?.status === 'ended' && liveRoom.game === 'food'}
        />
      )}

      {!activeLobbyGame && activeTab === 'palshi' && PALSHI_ENABLED && (
        <PalshiApp
          night={palshiNight}
          immortalized={isGameImmortalized('palshi')}
          onUpdateNight={guardedUpdatePalshi}
          onBackHome={handleBackToRoot}
          onToast={showToast}
        />
      )}

      {!activeLobbyGame && activeTab === 'golf' && (
        <PubGolfApp
          course={golfCourse}
          onUpdateCourse={guardedUpdateGolf}
          onBackHome={handleBackToRoot}
          onToast={showToast}
          liveMode={liveRoom?.game === 'golf'}
          livePlayerId={firebaseUid || undefined}
          liveIsHost={Boolean(liveRoom && liveRoom.hostId === firebaseUid)}
          liveGuestIds={liveRoom?.players.filter((player) => player.isGuest).map((player) => player.id) || []}
          livePlayerCount={liveRoom?.players.length}
          readOnly={liveRoom?.status === 'ended' && liveRoom.game === 'golf'}
        />
      )}

      {!activeLobbyGame && activeTab === 'gems' && (
        <GemsCrawlApp
          crawl={gemCrawl}
          onUpdateCrawl={setGemCrawl}
          onBackHome={handleBackToRoot}
          onToast={showToast}
        />
      )}

      {!activeLobbyGame && activeTab === 'sushi' && (
        <SushiApp
          session={sushiSession}
          onUpdateSession={guardedUpdateSushi}
          onBackHome={handleBackToRoot}
          onToast={showToast}
          liveMode={liveRoom?.game === 'sushi'}
          livePlayerCount={liveRoom?.players.length}
          livePlayerId={firebaseUid || undefined}
          liveIsHost={liveRoom?.hostId === firebaseUid}
          liveGuestIds={liveRoom?.players.filter((player) => player.isGuest).map((player) => player.id)}
          readOnly={liveRoom?.status === 'ended' && liveRoom.game === 'sushi'}
          onAdjustCount={handleAdjustSushiCount}
          onResetCounts={handleResetSushiCounts}
        />
      )}
      </div>

      {/* Liquid Water-Droplet Morphing Dock:
          glass pill on Home -> compresses into a
          tiny floating water-droplet Home orb inside any game, and blooms back out on return. */}
      <nav
        className={`liquid-dock ${isHomeScreen ? 'is-pill' : 'is-droplet'} ${
          dockPulse === 'compress'
            ? 'anim-compress'
            : dockPulse === 'expand'
              ? 'anim-expand'
              : ''
        } ${
          !isHomeScreen && activeTab === 'palshi'
            ? 'ld-palshi'
            : !isHomeScreen && activeTab === 'golf'
              ? 'ld-golf'
              : !isHomeScreen && activeTab === 'sushi'
                ? 'ld-sushi'
                : ''
        }`}
        aria-label={isHomeScreen ? 'Home navigation' : 'Return home'}
      >
        <span className="liquid-ripple" aria-hidden="true" />
        <span className="liquid-trail" aria-hidden="true" />
        <span className="liquid-sheen" aria-hidden="true" />

        {isHomeScreen && (
          <div className="liquid-pill-items">
            <button
              type="button"
              className={`ld-btn ${homeDockFocus === 'home' ? 'active' : ''}`}
              onClick={handleDockHome}
              aria-label="Home"
              title="Home"
            >
              <Home size={19} strokeWidth={2.3} />
            </button>
            <button
              type="button"
              className={`ld-btn ${homeDockFocus === 'history' ? 'active' : ''}`}
              onClick={handleDockHistory}
              aria-label="Game History"
              title="Game History"
            >
              <History size={19} strokeWidth={2.3} />
            </button>
            <button
              type="button"
              className="ld-btn"
              onClick={handleDockJoin}
              aria-label="Join a game"
              title="Join"
            >
              <KeyRound size={19} strokeWidth={2.3} />
            </button>
          </div>
        )}
      </nav>

      {toast && (
        <div
          className={`toast-pill ${toastClosing ? 'is-closing' : ''} ${
            activeTab === 'palshi'
              ? 'toast-kalshi'
              : activeTab === 'gems'
                ? 'toast-gems'
                : activeTab === 'golf'
                  ? 'toast-golf'
                  : ''
          }`}
          role="status"
        >
          {toast}
        </div>
      )}
      {accountSheetOpen && (
        <AccountSheet
          user={user}
          onClose={() => setAccountSheetOpen(false)}
          onReplayOnboarding={() => {
            setAccountSheetOpen(false);
            setShowOnboarding(true);
          }}
          onSignOut={() => {
            clearUser();
            leaveLiveRoom();
            void signOutFirebase();
            setUser(null);
            setAccountSheetOpen(false);
            setShowOnboarding(true);
            showToast('Signed out.');
          }}
        />
      )}
      </>
      )}
    </div>
          </div>
          <div className="iphone-home-bar" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
