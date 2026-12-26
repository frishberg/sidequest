import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Crown,
  Fish,
  Flag,
  KeyRound,
  MapPin,
  Minus,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { TransitLeg } from './TransitLeg';
import type { Criterion, FoodCrawl } from '../food/types';
import { generateAiFoodCrawl, getCriteriaForCuisine, tweakFoodCrawl } from '../food/planner';
import type { ActivityMode, PubGolfCourse } from '../golf/types';
import { ACTIVITY_MODES } from '../golf/types';
import { planAiPubGolf, tweakGolfCourse } from '../golf/seedData';
import type { WagerModeId } from '../palshi/types';
import { WAGER_MODES } from '../palshi/types';
import type { SushiUnit } from '../sushi/types';
import { RouteTweakerBar } from './RouteTweakerBar';
import { CrawlRouteMap } from './RouteMap';
import { findRoom, saveRoom } from '../utils/roomStore';
import { PALSHI_ENABLED } from '../services/featureFlags';
import { firebaseAuth } from '../services/firebase';
import { loadUser } from '../services/userIdentity';
import {
  createGuestRoomPlayer,
  createLiveGameRoom,
  joinLiveGameRoom,
  liveRoomErrorMessage,
  persistActiveRoom,
  replaceLiveRoomPlayers,
  startLiveGameRoom,
  subscribeLiveLobby,
} from '../services/liveGameRooms';
import { generateLiveRoomCode, type LiveGameRoom, type LiveRoomPlayer } from '../services/liveRoomLogic';
import { createSeedSushiSession, makeSushiPlayer } from '../sushi/types';
import {
  aiResponseToFoodCrawl,
  aiResponseToPubGolf,
  generateCriteriaWithGemini,
  generateRouteWithGemini,
  hasLiveAiConfigured,
  logSidequestEvent,
  tweakRouteWithGemini,
  type AiChatTurn,
} from '../services/geminiPlanner';

export type LobbyGameId = 'food' | 'palshi' | 'golf' | 'sushi';

export interface GameLaunchConfig {
  game: LobbyGameId;
  roomCode: string;
  players: string[];
  // Food Crawl
  cuisine?: string;
  city?: string;
  stopCount?: number;
  plannedFoodCrawl?: FoodCrawl;
  // Palshi
  nightTitle?: string;
  wagerMode?: WagerModeId;
  // Pub Golf
  golfArea?: string;
  holeCount?: number;
  activityMode?: ActivityMode;
  plannedGolfCourse?: PubGolfCourse;
  // Roll Call
  restaurant?: string;
  sushiPrice?: number;
  sushiUnit?: SushiUnit;
}

interface GameLobbyFlowProps {
  game: LobbyGameId;
  initialMode?: 'host' | 'join';
  initialRoom?: LiveGameRoom | null;
  currentUserName?: string;
  onSwitchGame?: (game: LobbyGameId, room?: LiveGameRoom) => void;
  onBackHome: () => void;
  onResumeActive: () => void;
  onStartGame: (config: GameLaunchConfig, room?: LiveGameRoom) => void;
  onLiveRoomChange?: (room: LiveGameRoom | null) => void;
  onToast: (msg: string) => void;
}

function generateRoomCode(): string {
  return generateLiveRoomCode();
}

const AVATAR_COLORS = ['#f26a4b', '#00c874', '#3a7ca5', '#e09f3e', '#d94f4f', '#74a846'];

const GAME_META: Record<
  Exclude<LobbyGameId, 'palshi'>,
  {
    name: string;
    eyebrow: string;
    accentClass: string;
    icon: React.ReactNode;
    ctaLabel: string;
  }
> = {
  food: {
    name: 'Two Bites',
    eyebrow: 'SETUP · FOOD DAY',
    accentClass: 'lobby-theme-food',
    icon: <Utensils size={22} strokeWidth={2.4} />,
    ctaLabel: 'Start Two Bites',
  },
  golf: {
    name: 'Pub Golf',
    eyebrow: 'SETUP · BAR SCORECARD',
    accentClass: 'lobby-theme-golf',
    icon: <Flag size={22} strokeWidth={2.4} />,
    ctaLabel: 'Tee Off',
  },
  sushi: {
    name: 'Roll Call',
    eyebrow: 'SETUP · AYCE SUSHI',
    accentClass: 'lobby-theme-sushi',
    icon: <Fish size={22} strokeWidth={2.4} />,
    ctaLabel: 'Start Counting',
  },
};

function initialLiveGameState(config: GameLaunchConfig, players: LiveRoomPlayer[]): Record<string, unknown> {
  if (config.game === 'food') {
    const crawl = config.plannedFoodCrawl || generateAiFoodCrawl({
      cuisine: config.cuisine || 'Pizza',
      city: config.city || 'NYC',
      stopCount: config.stopCount || 5,
      crewNames: players.map((player) => player.name),
    });
    return {
      crawl: {
        ...crawl,
        crew: players.map((player, index) => ({
          id: player.id,
          name: player.name,
          color: AVATAR_COLORS[index % AVATAR_COLORS.length],
        })),
        stops: crawl.stops.map((stop) => ({ ...stop, ratings: {} })),
      },
    };
  }
  if (config.game === 'golf') {
    const course = config.plannedGolfCourse || planAiPubGolf({
      area: config.golfArea || 'West Village to LES',
      holeCount: config.holeCount || 9,
      playerNames: players.map((player) => player.name),
      activityMode: config.activityMode || 'constant_random',
    });
    return {
      course: {
        ...course,
        players: players.map((player, index) => ({
          id: player.id,
          name: player.name,
          initials: player.name.slice(0, 2).toUpperCase(),
          color: AVATAR_COLORS[index % AVATAR_COLORS.length],
        })),
        holes: course.holes.map((hole) => ({ ...hole, scores: {} })),
      },
    };
  }
  const seed = createSeedSushiSession();
  return {
    session: {
      ...seed,
      id: `sushi-${Date.now()}`,
      restaurant: config.restaurant || 'Shinju Sushi',
      pricePerPerson: config.sushiPrice || 38,
      unit: config.sushiUnit || 'pieces',
      players: players.map((player, index) => ({
        ...makeSushiPlayer(player.name, index, 0),
        id: player.id,
        name: player.name,
      })),
    },
  };
}

export const GameLobbyFlow: React.FC<GameLobbyFlowProps> = ({
  game,
  initialMode = 'host',
  initialRoom = null,
  currentUserName,
  onSwitchGame,
  onBackHome,
  onStartGame,
  onLiveRoomChange,
  onToast,
}) => {
  const meta = game === 'palshi' ? undefined : GAME_META[game];
  const hasRoutePlanner = game === 'food' || game === 'golf';
  const [step, setStep] = useState<'setup' | 'criteria' | 'plan' | 'lobby'>(
    initialRoom ? 'lobby' : 'setup'
  );
  const [entryMode, setEntryMode] = useState<'host' | 'join'>(initialMode);
  const [roomCode, setRoomCode] = useState<string>(() => generateRoomCode());
  const [liveRoom, setLiveRoom] = useState<LiveGameRoom | null>(initialRoom);
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState(currentUserName || '');
  const [joinedAs, setJoinedAs] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Saved AI-planned routes (for Food Crawl & Pub Golf)
  const [plannedFood, setPlannedFood] = useState<FoodCrawl | null>(null);
  const [plannedGolf, setPlannedGolf] = useState<PubGolfCourse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<AiChatTurn[]>([]);
  const [routeBump, setRouteBump] = useState(0);
  const [confirmReplan, setConfirmReplan] = useState(false);
  const planReqRef = useRef(0);
  const [foodCriteria, setFoodCriteria] = useState<Criterion[]>(() => getCriteriaForCuisine('Pizza').criteria);
  const [criteriaCuisineLoaded, setCriteriaCuisineLoaded] = useState<string>('');
  const [criteriaLoading, setCriteriaLoading] = useState(false);
  const [newCritLabel, setNewCritLabel] = useState('');
  const [newCritHint, setNewCritHint] = useState('');
  const criteriaReqRef = useRef(0);

  // Shared Lobby Roster
  const [players, setPlayers] = useState<string[]>(() => {
    const base = ['Aron', 'Josh', 'Ken', 'Brandon', 'Maya'];
    if (!currentUserName) return base;
    if (firebaseAuth.currentUser) return [currentUserName];
    const rest = base.filter((p) => p.toLowerCase() !== currentUserName.toLowerCase());
    return [currentUserName, ...rest.slice(0, 4)];
  });
  const [newPlayer, setNewPlayer] = useState('');

  // Food Crawl Setup
  const [cuisine, setCuisine] = useState('Pizza');
  const [city, setCity] = useState('NYC');
  const [stopCount, setStopCount] = useState(5);

  // Palshi Setup
  const [nightTitle, setNightTitle] = useState('Friday in West Village');
  const [wagerMode, setWagerMode] = useState<WagerModeId>('drinks');

  // Pub Golf Setup
  const [golfArea, setGolfArea] = useState('West Village to LES');
  const [holeCount, setHoleCount] = useState(9);
  const [activityMode, setActivityMode] = useState<ActivityMode>('constant_random');

  // Roll Call Setup (no hardcoded price presets - clean numeric input)
  const [restaurant, setRestaurant] = useState('Shinju Sushi');
  const [sushiPriceInput, setSushiPriceInput] = useState('38');
  const [sushiUnit, setSushiUnit] = useState<SushiUnit>('pieces');
  const sushiPrice = Math.max(1, Number(sushiPriceInput) || 0);

  useEffect(() => {
    if (!meta) onBackHome();
  }, [meta, onBackHome]);

  const handlersRef = useRef({ onStartGame, onLiveRoomChange, onToast });
  useEffect(() => {
    handlersRef.current = { onStartGame, onLiveRoomChange, onToast };
  }, [onStartGame, onLiveRoomChange, onToast]);

  const startedRoomRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialRoom) return;
    setLiveRoom(initialRoom);
    setRoomCode(initialRoom.code);
    setPlayers(initialRoom.players.map((player) => player.name));
    setStep('lobby');
  }, [initialRoom?.code]);

  useEffect(() => {
    if (!liveRoom?.code) return;
    return subscribeLiveLobby(
      liveRoom.code,
      (room) => {
        if (!room) {
          handlersRef.current.onToast('This room no longer exists.');
          return;
        }
        setLiveRoom(room);
        setRoomCode(room.code);
        setPlayers(room.players.map((player) => player.name));
        handlersRef.current.onLiveRoomChange?.(room);
        if (
          (room.status === 'active' || room.status === 'ended') &&
          startedRoomRef.current !== room.code
        ) {
          startedRoomRef.current = room.code;
          handlersRef.current.onStartGame(room.config as unknown as GameLaunchConfig, room);
        }
      },
      (error) => handlersRef.current.onToast(liveRoomErrorMessage(error))
    );
  }, [liveRoom?.code]);

  const summaryPills = useMemo(() => {
    if (game === 'food') {
      const count = plannedFood ? plannedFood.stops.length : stopCount;
      return [cuisine, city, `${count} stops locked`];
    }
    if (game === 'palshi') return [WAGER_MODES[wagerMode].label, nightTitle];
    if (game === 'golf') {
      const count = plannedGolf ? plannedGolf.holes.length : holeCount;
      return [golfArea, `${count} holes locked`, ACTIVITY_MODES[activityMode].shortLabel];
    }
    return [restaurant, `$${sushiPrice} AYCE`, sushiUnit === 'pieces' ? 'Pieces' : 'Plates'];
  }, [game, cuisine, city, stopCount, plannedFood, wagerMode, nightTitle, golfArea, holeCount, activityMode, plannedGolf, restaurant, sushiPrice, sushiUnit]);

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(roomCode).catch(() => {});
    }
    setCopied(true);
    onToast(`Room code ${roomCode} copied!`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayer.trim().slice(0, 25);
    if (!clean) return;
    if ((liveRoom?.players || []).some((player) => player.name.toLowerCase() === clean.toLowerCase()) ||
        (!liveRoom && players.some((player) => player.toLowerCase() === clean.toLowerCase()))) {
      setNewPlayer('');
      return;
    }
    if (liveRoom) {
      const currentUserId = firebaseAuth.currentUser?.uid;
      if (currentUserId !== liveRoom.hostId || liveRoom.status !== 'lobby') return;
      const nextPlayers = [...liveRoom.players, createGuestRoomPlayer(clean)];
      void replaceLiveRoomPlayers(liveRoom.code, currentUserId, nextPlayers).catch((error) => {
        handlersRef.current.onToast(liveRoomErrorMessage(error));
      });
      setNewPlayer('');
      return;
    }
    setPlayers((prev) => [...prev, clean]);
    setNewPlayer('');
  };

  const handleRemovePlayer = (name: string) => {
    const minPlayers = game === 'sushi' ? 1 : 2;
    if (players.length <= minPlayers) return;
    setPlayers((prev) => prev.filter((p) => p !== name));
  };

  const handleRemoveLiveGuest = (player: LiveRoomPlayer) => {
    const currentUserId = firebaseAuth.currentUser?.uid;
    if (!liveRoom || !player.isGuest || currentUserId !== liveRoom.hostId) return;
    const nextPlayers = liveRoom.players.filter((item) => item.id !== player.id);
    void replaceLiveRoomPlayers(liveRoom.code, currentUserId, nextPlayers).catch((error) => {
      handlersRef.current.onToast(liveRoomErrorMessage(error));
    });
  };

  const openRoomLobby = async () => {
    const config = buildCurrentConfig();
    const authUser = firebaseAuth.currentUser;
    if (!authUser) {
      saveRoom(config);
      setLiveRoom(null);
      setStep('lobby');
      return;
    }
    const identity = loadUser();
    if (!identity?.firstName) {
      onToast('Finish signing in before creating a live room.');
      return;
    }
    const hostName = identity.firstName.slice(0, 25);
    const roomPlayers: LiveRoomPlayer[] = [
      { id: authUser.uid, name: hostName },
      ...players
        .filter((name) => name.toLowerCase() !== hostName.toLowerCase())
        .map((name) => createGuestRoomPlayer(name)),
    ];
    const liveConfig: GameLaunchConfig = {
      ...config,
      roomCode,
      players: roomPlayers.map((player) => player.name),
    };
    try {
      const room = await createLiveGameRoom({
        game: config.game as LiveGameRoom['game'],
        hostId: authUser.uid,
        hostName,
        players: roomPlayers,
        config: liveConfig as unknown as Record<string, unknown>,
        state: initialLiveGameState(liveConfig, roomPlayers),
      });
      setRoomCode(room.code);
      setLiveRoom(room);
      setPlayers(room.players.map((player) => player.name));
      setStep('lobby');
      handlersRef.current.onLiveRoomChange?.(room);
      void persistActiveRoom(room.code, authUser.uid).catch((error) => {
        handlersRef.current.onToast(liveRoomErrorMessage(error));
      });
    } catch (error) {
      onToast(liveRoomErrorMessage(error));
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    const name = joinName.trim();
    if (code.length < 4 || code.length > 5) {
      onToast('Enter a 4–5 character room code to join.');
      return;
    }
    const authUser = firebaseAuth.currentUser;
    if (authUser) {
      const identity = loadUser();
      if (!identity?.firstName) {
        onToast('Finish signing in before joining a live room.');
        return;
      }
      try {
        const joinedRoom = await joinLiveGameRoom(code, {
          id: authUser.uid,
          name: identity.firstName.slice(0, 25),
        });
        void persistActiveRoom(joinedRoom.code, authUser.uid).catch((error) => {
          handlersRef.current.onToast(liveRoomErrorMessage(error));
        });
        if (joinedRoom.game !== game) {
          onSwitchGame?.(joinedRoom.game, joinedRoom);
          return;
        }
        setLiveRoom(joinedRoom);
        setRoomCode(joinedRoom.code);
        setJoinedAs(identity.firstName);
        setStep('lobby');
        handlersRef.current.onLiveRoomChange?.(joinedRoom);
        return;
      } catch (error) {
        onToast(liveRoomErrorMessage(error));
        return;
      }
    }
    if (!name) {
      onToast('Enter your name first.');
      return;
    }
    const existing = findRoom(code);
    if (existing) {
      const cfg = existing.config;
      if (!PALSHI_ENABLED && cfg.game === 'palshi') {
        onBackHome();
        return;
      }
      const gameMeta = GAME_META[cfg.game as Exclude<LobbyGameId, 'palshi'>];
      if (!gameMeta) {
        onBackHome();
        return;
      }
      if (cfg.game !== game && onSwitchGame) {
        onSwitchGame(cfg.game);
      }
      if (cfg.cuisine) setCuisine(cfg.cuisine);
      if (cfg.city) setCity(cfg.city);
      if (cfg.stopCount) setStopCount(cfg.stopCount);
      if (cfg.plannedFoodCrawl) setPlannedFood(cfg.plannedFoodCrawl);
      if (cfg.nightTitle) setNightTitle(cfg.nightTitle);
      if (cfg.wagerMode) setWagerMode(cfg.wagerMode);
      if (cfg.golfArea) setGolfArea(cfg.golfArea);
      if (cfg.holeCount) setHoleCount(cfg.holeCount);
      if (cfg.activityMode) setActivityMode(cfg.activityMode);
      if (cfg.plannedGolfCourse) setPlannedGolf(cfg.plannedGolfCourse);
      if (cfg.restaurant) setRestaurant(cfg.restaurant);
      if (cfg.sushiPrice) setSushiPriceInput(String(cfg.sushiPrice));
      if (cfg.sushiUnit) setSushiUnit(cfg.sushiUnit);
      const nextPlayers = cfg.players.some((p) => p.toLowerCase() === name.toLowerCase())
        ? cfg.players
        : [...cfg.players, name];
      setPlayers(nextPlayers);
      setRoomCode(code);
      setJoinedAs(name);
      setStep('lobby');
      onToast(`Joined ${gameMeta.name} room ${code} as ${name}!`);
      return;
    }
    setRoomCode(code);
    setJoinedAs(name);
    setPlayers((prev) =>
      prev.some((p) => p.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]
    );
    setStep('lobby');
    onToast(`Joined room ${code} as ${name}!`);
  };

  const loadAiCriteria = async (force = false) => {
    const activeCuisine = cuisine.trim() || 'Pizza';
    const key = activeCuisine.toLowerCase();
    if (!force && criteriaCuisineLoaded === key && foodCriteria.length >= 2) {
      return;
    }
    const reqId = ++criteriaReqRef.current;
    setCriteriaLoading(true);
    try {
      const aiList = hasLiveAiConfigured()
        ? await generateCriteriaWithGemini({ cuisine: activeCuisine, area: city.trim() || 'NYC' })
        : null;
      if (reqId !== criteriaReqRef.current) return;
      if (aiList && aiList.length >= 2) {
        setFoodCriteria(aiList);
      } else {
        setFoodCriteria(getCriteriaForCuisine(activeCuisine).criteria);
      }
      setCriteriaCuisineLoaded(key);
    } catch {
      if (reqId !== criteriaReqRef.current) return;
      setFoodCriteria(getCriteriaForCuisine(activeCuisine).criteria);
      setCriteriaCuisineLoaded(key);
    } finally {
      if (reqId === criteriaReqRef.current) setCriteriaLoading(false);
    }
  };

  const adjustCriterionWeight = (key: string, delta: number) => {
    setFoodCriteria((prev) =>
      prev.map((c) => {
        if (c.key !== key) return c;
        const nextMax = Math.max(2, Math.min(60, c.max + delta));
        const nextStep = nextMax >= 20 ? 0.5 : 0.1;
        return { ...c, max: nextMax, step: nextStep, nudge: nextStep };
      })
    );
  };

  const removeCriterion = (key: string) => {
    if (key === 'overall') return;
    setFoodCriteria((prev) => prev.filter((c) => c.key !== key));
  };

  const addCustomCriterion = () => {
    const label = newCritLabel.trim().slice(0, 28);
    if (!label) return;
    const key =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `custom_${Date.now()}`;
    if (foodCriteria.some((c) => c.key === key || c.label.toLowerCase() === label.toLowerCase())) {
      onToast(`${label} is already in the rubric.`);
      return;
    }
    const added: Criterion = {
      key,
      label,
      max: 8,
      step: 0.1,
      nudge: 0.1,
      hint: newCritHint.trim().slice(0, 60) || 'Taste & execution',
    };
    setFoodCriteria((prev) => {
      const overallIdx = prev.findIndex((c) => c.key === 'overall');
      if (overallIdx === -1) return [...prev, added];
      return [...prev.slice(0, overallIdx), added, ...prev.slice(overallIdx)];
    });
    setNewCritLabel('');
    setNewCritHint('');
  };

  const buildFreshPlan = async (bypassCache = false) => {
    const reqId = ++planReqRef.current;
    if (game === 'food') setPlannedFood(null);
    else if (game === 'golf') setPlannedGolf(null);
    setAiWarning(null);
    setAiHistory([]);

    const runFallback = () => {
      if (reqId !== planReqRef.current) return;
      if (game === 'food') {
        const draft = generateAiFoodCrawl({
          cuisine: cuisine.trim() || 'Pizza',
          city: city.trim() || 'NYC',
          stopCount,
          crewNames: players,
        });
        setPlannedFood({ ...draft, criteria: foodCriteria.length ? foodCriteria : draft.criteria });
        setRouteBump((n) => n + 1);
      } else if (game === 'golf') {
        const draft = planAiPubGolf({
          area: golfArea.trim() || 'West Village to LES',
          holeCount,
          playerNames: players,
          activityMode,
        });
        setPlannedGolf(draft);
        setRouteBump((n) => n + 1);
      }
    };

    if (!hasLiveAiConfigured() || (game !== 'food' && game !== 'golf')) {
      runFallback();
      return;
    }

    setAiLoading(true);
    try {
      const res = await generateRouteWithGemini({
        game,
        category: game === 'food' ? cuisine.trim() || 'Pizza' : 'Bars & Pubs',
        area: game === 'food' ? city.trim() || 'NYC' : golfArea.trim() || 'West Village to LES',
        count: game === 'food' ? stopCount : holeCount,
        bypassCache,
      });
      if (reqId !== planReqRef.current) return;
      if (!res) {
        runFallback();
        return;
      }
      setAiWarning(res.warning?.trim() || null);
      if (!res.stops?.length) {
        if (res.warning?.trim()) {
          if (game === 'food') {
            setPlannedFood(aiResponseToFoodCrawl(res, cuisine.trim() || 'Pizza', city.trim() || 'NYC', players, foodCriteria));
          } else {
            setPlannedGolf(aiResponseToPubGolf(res, golfArea.trim() || 'West Village to LES', players));
          }
          setRouteBump((n) => n + 1);
          return;
        }
        runFallback();
        return;
      }
      if (game === 'food') {
        setPlannedFood(aiResponseToFoodCrawl(res, cuisine.trim() || 'Pizza', city.trim() || 'NYC', players, foodCriteria));
      } else {
        setPlannedGolf(aiResponseToPubGolf(res, golfArea.trim() || 'West Village to LES', players));
      }
      const planSummary = (res.stops || [])
        .map((s, i) => `${i + 1}. ${s.name} (${s.neighborhood}) - ${s.order}`)
        .join('\n');
      setAiHistory([
        {
          role: 'user',
          text:
            game === 'food'
              ? `Plan a ${stopCount}-stop ${cuisine.trim() || 'Pizza'} crawl in ${city.trim() || 'NYC'}.`
              : `Plan a ${holeCount}-hole Pub Golf bar crawl in ${golfArea.trim() || 'West Village to LES'}.`,
        },
        {
          role: 'model',
          text: `${res.title || 'Planned Route'}:\n${planSummary}`,
        },
      ]);
      setRouteBump((n) => n + 1);
    } catch (err) {
      if (reqId !== planReqRef.current) return;
      const msg = err instanceof Error ? err.message : '';
      if (/daily ai limit/i.test(msg)) {
        onToast(msg);
      }
      runFallback();
    } finally {
      if (reqId === planReqRef.current) {
        setAiLoading(false);
      }
    }
  };

  const buildCurrentConfig = (): GameLaunchConfig => ({
    game,
    roomCode,
    players,
    cuisine: cuisine.trim() || 'Pizza',
    city: city.trim() || 'NYC',
    stopCount,
    plannedFoodCrawl: plannedFood ?? undefined,
    nightTitle: nightTitle.trim() || 'Palshi Night',
    wagerMode,
    golfArea: golfArea.trim() || 'West Village to LES',
    holeCount,
    activityMode,
    plannedGolfCourse: plannedGolf ?? undefined,
    restaurant: restaurant.trim() || 'AYCE Sushi',
    sushiPrice: sushiPrice > 0 ? sushiPrice : 35,
    sushiUnit,
  });

  const handleSetupContinue = () => {
    if (game === 'sushi' && (!sushiPriceInput.trim() || Number(sushiPriceInput) <= 0)) {
      onToast('Enter the AYCE price per person.');
      return;
    }
    if (game === 'food') {
      setStep('criteria');
      void loadAiCriteria(false);
    } else if (hasRoutePlanner) {
      setStep('plan');
      void buildFreshPlan(false);
    } else {
      void openRoomLobby();
    }
  };

  const handleTweakPlannedRoute = async (prompt: string): Promise<string> => {
    // Use live Gemini AI for ALL route tweaks (Add a stop, Closer walk, Swap stop, custom prompts)
    if (hasLiveAiConfigured() && (game === 'food' || game === 'golf')) {
      try {
        const currentStops =
          game === 'food' && plannedFood
            ? plannedFood.stops.map((s) => ({
                name: s.name,
                address: s.address,
                neighborhood: s.neighborhood,
                order: s.order,
              }))
            : game === 'golf' && plannedGolf
            ? plannedGolf.holes.map((h) => ({
                name: h.barName,
                neighborhood: h.neighborhood,
                order: h.drink,
                par: h.par,
              }))
            : [];

        if (currentStops.length > 0) {
          const aiRes = await tweakRouteWithGemini({
            game,
            category: game === 'food' ? cuisine.trim() || 'Pizza' : 'Bars & Pubs',
            area: game === 'food' ? city.trim() || 'NYC' : golfArea.trim() || 'West Village to LES',
            currentStops,
            instruction: prompt,
            history: aiHistory,
          });
          if (aiRes && (aiRes.stops?.length || aiRes.warning?.trim())) {
            setAiWarning(aiRes.warning?.trim() || null);
            const nextSummary = (aiRes.stops || [])
              .map((s, i) => `${i + 1}. ${s.name} (${s.neighborhood}) - ${s.order}`)
              .join('\n');
            setAiHistory((prev) => [
              ...prev.slice(-10),
              { role: 'user', text: prompt },
              { role: 'model', text: `${aiRes.reply || aiRes.warning || 'Updated route.'}\n${nextSummary}` },
            ]);
            if (!aiRes.stops?.length) {
              if (game === 'food' && plannedFood) {
                setPlannedFood({ ...plannedFood, stops: [] });
              } else if (game === 'golf' && plannedGolf) {
                setPlannedGolf({ ...plannedGolf, holes: [] });
              }
              setRouteBump((n) => n + 1);
              return aiRes.warning?.trim() || aiRes.reply || 'Not enough verified spots found.';
            }
            if (game === 'food' && plannedFood) {
              const nextStops = aiRes.stops.map((s, idx) => {
                const prev = plannedFood.stops.find((p) => p.name.toLowerCase() === s.name.toLowerCase());
                return {
                  id: `stop_${Date.now()}_${idx}`,
                  number: idx + 1,
                  time: `${5 + Math.floor(idx * 0.7)}:${idx % 2 === 0 ? '00' : '30'} PM`,
                  name: s.name,
                  neighborhood: s.neighborhood || plannedFood.city,
                  address: (s.address || '').trim() || prev?.address || '',
                  ...(typeof s.lat === 'number' && typeof s.lng === 'number'
                    ? { lat: s.lat, lng: s.lng }
                    : prev?.lat != null && prev?.lng != null
                    ? { lat: prev.lat, lng: prev.lng }
                    : {}),
                  order: s.order,
                  vibeNote: '',
                  transitToNext:
                    idx < aiRes.stops.length - 1
                      ? [{ mode: 'walk' as const, text: `${Math.max(2, s.walkToNextMins || 6)} min walk` }]
                      : [],
                  ratings: {},
                };
              });
              setPlannedFood({
                ...plannedFood,
                title: aiRes.title?.trim() || plannedFood.title,
                stops: nextStops,
              });
              setRouteBump((n) => n + 1);
              return aiRes.reply || 'Route updated.';
            }
            if (game === 'golf' && plannedGolf) {
              const nextHoles = aiRes.stops.map((s, idx) => ({
                id: `hole_${Date.now()}_${idx}`,
                number: idx + 1,
                barName: s.name,
                neighborhood: s.neighborhood || plannedGolf.city,
                drink: s.order,
                par: s.par && s.par >= 2 && s.par <= 4 ? s.par : idx % 3 === 0 ? 4 : 3,
                randomActivity: plannedGolf.holes[idx]?.randomActivity || 'Cheers the whole table before the first sip.',
                presetActivity: '',
                scores: {},
              }));
              setPlannedGolf({ ...plannedGolf, holes: nextHoles });
              setRouteBump((n) => n + 1);
              return aiRes.reply || 'Course updated.';
            }
          }
        }
      } catch {
        // Gracefully fall through to local tweak only if AI proxy is unreachable
      }
    }

    if (game === 'food' && plannedFood) {
      const { updated, reply } = tweakFoodCrawl(plannedFood, prompt);
      setPlannedFood(updated);
      setRouteBump((n) => n + 1);
      return reply;
    }
    if (game === 'golf' && plannedGolf) {
      const { updated, reply } = tweakGolfCourse(plannedGolf, prompt);
      setPlannedGolf(updated);
      setRouteBump((n) => n + 1);
      return reply;
    }
    return 'Route updated.';
  };

  const handleLaunch = async () => {
    if (liveRoom) {
      const playerId = firebaseAuth.currentUser?.uid;
      if (!playerId || liveRoom.hostId !== playerId) {
        onToast('Waiting for the host to start the game.');
        return;
      }
      try {
        await startLiveGameRoom(liveRoom.code, playerId);
      } catch (error) {
        onToast(liveRoomErrorMessage(error));
      }
      return;
    }
    const cfg = buildCurrentConfig();
    saveRoom(cfg);
    logSidequestEvent({
      event: 'game_start',
      game,
      playersCount: players.length,
      meta: {
        roomCode,
        ...(game === 'food' ? { cuisine, city, stopCount: plannedFood?.stops.length || stopCount } : {}),
        ...(game === 'palshi' ? { wagerMode } : {}),
        ...(game === 'golf' ? { golfArea, holeCount: plannedGolf?.holes.length || holeCount } : {}),
        ...(game === 'sushi' ? { restaurant, sushiUnit } : {}),
      },
    });
    onStartGame(cfg);
  };

  const isStandaloneJoin = initialMode === 'join' && step === 'setup';
  const isLiveHost = Boolean(liveRoom && firebaseAuth.currentUser?.uid === liveRoom.hostId);
  const lobbyPlayers: LiveRoomPlayer[] = liveRoom?.players || players.map((name, index) => ({
    id: `local-${index}-${name}`,
    name,
  }));
  const canManageRoster = !liveRoom || isLiveHost;

  if (!meta) return null;

  return (
    <div className={`lobby-shell ${isStandaloneJoin ? 'lobby-theme-join' : meta.accentClass} fade-in`}>
      <header className="lobby-topbar">
        <div className="lobby-nav-grid">
          <button
            type="button"
            className="lobby-back-circle"
            aria-label={
              step === 'lobby'
                ? hasRoutePlanner && entryMode === 'host'
                  ? 'Back to Edit Route'
                  : 'Back to Settings'
                : step === 'plan'
                ? game === 'food'
                  ? 'Back to Scoring Rubric'
                  : 'Back to Settings'
                : step === 'criteria'
                ? 'Back to Settings'
                : 'Back to Sidequest Home'
            }
            onClick={() => {
              if (step === 'lobby') {
                setStep(hasRoutePlanner && entryMode === 'host' ? 'plan' : 'setup');
              } else if (step === 'plan') {
                setStep(game === 'food' ? 'criteria' : 'setup');
              } else if (step === 'criteria') {
                setStep('setup');
              } else {
                onBackHome();
              }
            }}
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
          </button>

          <div className="lobby-brand-center">
            {isStandaloneJoin ? (
              <>
                <span className="sq-logo-mark" style={{ width: 24, height: 24, borderRadius: 7 }} aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="15" height="15" fill="none">
                    <path d="M20 52V13" stroke="currentColor" strokeOpacity="0.34" strokeWidth="6" strokeLinecap="round" />
                    <path d="M20 52C20 33 44 34 44 17" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                    <circle cx="44" cy="14" r="5" fill="currentColor" />
                  </svg>
                </span>
                <span>Join Room</span>
              </>
            ) : (
              <>
                <span className="lobby-mark">{meta.icon}</span>
                <span>{meta.name}</span>
              </>
            )}
          </div>

          <span className="lobby-topbar-spacer" aria-hidden="true" />
        </div>
      </header>

      <main className={`wrap lobby-main ${step === 'setup' ? 'is-setup' : ''}`}>
        {step === 'setup' ? (
          <section key={`step-${entryMode}`} className="lobby-stage tab-panel-enter">
            <div className="lobby-head">
              <span className="lobby-eyebrow mono">{isStandaloneJoin ? 'SIDEQUEST · ROOM CODE' : meta.eyebrow}</span>
              <h1>
                {isStandaloneJoin
                  ? 'Join a Game'
                  : entryMode === 'host'
                  ? `Set up ${meta.name}`
                  : `Join ${meta.name}`}
              </h1>
            </div>

            {!isStandaloneJoin && (
            <div className="lobby-mode-toggle" role="tablist" aria-label="Host or Join">
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'host'}
                className={entryMode === 'host' ? 'active' : ''}
                onClick={() => setEntryMode('host')}
              >
                <Crown size={15} strokeWidth={2.3} />
                <span>Host Game</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'join'}
                className={entryMode === 'join' ? 'active' : ''}
                onClick={() => setEntryMode('join')}
              >
                <KeyRound size={15} strokeWidth={2.3} />
                <span>Join Code</span>
              </button>
            </div>
            )}

            {entryMode === 'join' ? (
              <form onSubmit={handleJoinByCode} className="lobby-stage">
                <div className="lobby-card">
                  <div className="setup-stack">
                    <div className="setup-group">
                      <label htmlFor="join-code-input">4–5 Character Room Code</label>
                      <input
                        id="join-code-input"
                        type="text"
                        maxLength={5}
                        className="text-input join-code-input mono"
                        value={joinCode}
                        onChange={(e) =>
                          setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                        }
                        placeholder="WXYZ2"
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="setup-group">
                      <label htmlFor="join-name-input">Your Name</label>
                      <input
                        id="join-name-input"
                        type="text"
                        className="text-input setup-big-input"
                        value={joinName}
                        onChange={(e) => setJoinName(e.target.value)}
                        placeholder="e.g. Alex"
                        disabled={Boolean(firebaseAuth.currentUser)}
                        required
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn big full-width lobby-primary-cta"
                  disabled={
                    joinCode.trim().length < 4 ||
                    joinCode.trim().length > 5 ||
                    (!firebaseAuth.currentUser && !joinName.trim())
                  }
                >
                  <KeyRound size={18} />
                  <span>Join Lobby</span>
                  <ArrowRight size={18} />
                </button>
              </form>
            ) : (
            <>
            <div className="lobby-card">
              {/* FOOD CRAWL SETTINGS */}
              {game === 'food' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Cuisine</label>
                    <div className="big-choice-row">
                      {['Pizza', 'Thai', 'Tacos', 'Ramen', 'Bagels'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`big-chip ${cuisine === c ? 'active' : ''}`}
                          onClick={() => setCuisine(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={cuisine}
                      onChange={(e) => setCuisine(e.target.value)}
                      placeholder="Or type any cuisine..."
                    />
                  </div>

                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label>City / Area</label>
                      <input
                        type="text"
                        className="text-input setup-big-input"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="NYC, Chicago, Brooklyn..."
                      />
                    </div>
                    <div className="setup-group">
                      <label>Stops</label>
                      <div className="setup-stepper" role="group" aria-label="Number of stops">
                        <button
                          type="button"
                          className="setup-step-btn"
                          onClick={() => setStopCount((n) => Math.max(2, n - 1))}
                          disabled={stopCount <= 2}
                          aria-label="Fewer stops"
                        >
                          <Minus size={18} strokeWidth={2.6} />
                        </button>
                        <strong className="mono setup-step-val">{stopCount}</strong>
                        <button
                          type="button"
                          className="setup-step-btn"
                          onClick={() => setStopCount((n) => Math.min(12, n + 1))}
                          disabled={stopCount >= 12}
                          aria-label="More stops"
                        >
                          <Plus size={18} strokeWidth={2.6} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PALSHI SETTINGS */}
              {game === 'palshi' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Wager Currency</label>
                    <div className="big-choice-grid-2">
                      {(Object.keys(WAGER_MODES) as WagerModeId[]).map((id) => {
                        const m = WAGER_MODES[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`big-tile-choice ${wagerMode === id ? 'active' : ''}`}
                            onClick={() => setWagerMode(id)}
                          >
                            <strong>{m.label}</strong>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="setup-group">
                    <label>Night Name</label>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={nightTitle}
                      onChange={(e) => setNightTitle(e.target.value)}
                      placeholder="Friday in West Village"
                    />
                  </div>
                </div>
              )}

              {/* PUB GOLF SETTINGS (Bar Rules live cleanly here!) */}
              {game === 'golf' && (
                <div className="setup-stack">
                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label>Area</label>
                      <input
                        type="text"
                        className="text-input setup-big-input"
                        value={golfArea}
                        onChange={(e) => setGolfArea(e.target.value)}
                        placeholder="West Village, Williamsburg..."
                      />
                    </div>
                    <div className="setup-group">
                      <label>Holes</label>
                      <div className="setup-stepper" role="group" aria-label="Number of holes">
                        <button
                          type="button"
                          className="setup-step-btn"
                          onClick={() => setHoleCount((n) => Math.max(3, n - 1))}
                          disabled={holeCount <= 3}
                          aria-label="Fewer holes"
                        >
                          <Minus size={18} strokeWidth={2.6} />
                        </button>
                        <strong className="mono setup-step-val">{holeCount}</strong>
                        <button
                          type="button"
                          className="setup-step-btn"
                          onClick={() => setHoleCount((n) => Math.min(18, n + 1))}
                          disabled={holeCount >= 18}
                          aria-label="More holes"
                        >
                          <Plus size={18} strokeWidth={2.6} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="setup-group">
                    <label>Bar Rules</label>
                    <div className="big-choice-grid-2">
                      {(Object.keys(ACTIVITY_MODES) as ActivityMode[]).map((id) => {
                        const m = ACTIVITY_MODES[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`big-tile-choice ${activityMode === id ? 'active' : ''}`}
                            onClick={() => setActivityMode(id)}
                          >
                            <strong>{m.label}</strong>
                            <span>{m.description}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ROLL CALL SETTINGS */}
              {game === 'sushi' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Sushi Spot</label>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={restaurant}
                      onChange={(e) => setRestaurant(e.target.value)}
                      placeholder="Shinju Sushi"
                    />
                  </div>

                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label htmlFor="ayce-price-input">AYCE Price / Person</label>
                      <div className="currency-input-wrap">
                        <span className="currency-prefix mono">$</span>
                        <input
                          id="ayce-price-input"
                          type="number"
                          inputMode="decimal"
                          min="1"
                          step="1"
                          className="text-input setup-big-input currency-input mono"
                          value={sushiPriceInput}
                          onChange={(e) => setSushiPriceInput(e.target.value)}
                          placeholder="38"
                          required
                        />
                      </div>
                    </div>
                    <div className="setup-group">
                      <label>Count By</label>
                      <div className="big-choice-row">
                        <button
                          type="button"
                          className={`big-chip ${sushiUnit === 'pieces' ? 'active' : ''}`}
                          onClick={() => setSushiUnit('pieces')}
                        >
                          Pieces
                        </button>
                        <button
                          type="button"
                          className={`big-chip ${sushiUnit === 'plates' ? 'active' : ''}`}
                          onClick={() => setSushiUnit('plates')}
                        >
                          Plates
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

              <button
                type="button"
                className="btn big full-width lobby-primary-cta"
                onClick={handleSetupContinue}
            >
              <Sparkles size={18} />
              <span>
                {game === 'food'
                  ? 'Customize Scoring Rubric'
                  : hasRoutePlanner
                  ? 'Plan Route with AI'
                  : 'Create Room Lobby'}
              </span>
              <ArrowRight size={18} />
            </button>
            </>
            )}
          </section>
        ) : step === 'criteria' ? (() => {
          const totalPts = foodCriteria.reduce((sum, c) => sum + c.max, 0) || 1;
          return (
            <section key="step-criteria" className="lobby-stage tab-panel-enter">
              <div className="lobby-stage-head">
                <span className="lobby-eyebrow mono">
                  SCORING RUBRIC · {(cuisine.trim() || 'Pizza').toUpperCase()}
                </span>
                <h1>How are we judging?</h1>
              </div>

              <div className="lobby-card">
                <div className="lobby-roster-head">
                  <div className="lobby-roster-title">
                    <Sparkles size={16} />
                    <strong>{totalPts} pts</strong>
                    <span className="criteria-scale-note mono">→ 10.0 scale</span>
                  </div>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => void loadAiCriteria(true)}
                    disabled={criteriaLoading}
                  >
                    <RefreshCw size={13} className={criteriaLoading ? 'spin' : ''} />
                    <span>{criteriaLoading ? 'Generating...' : 'Regenerate'}</span>
                  </button>
                </div>

                {criteriaLoading ? (
                  <div className="criteria-loading-list">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div key={n} className="criteria-skeleton-row" />
                    ))}
                  </div>
                ) : (
                  <div className="criteria-editor-list">
                    {foodCriteria.map((c) => {
                      const isOverall = c.key === 'overall';
                      const pct = Math.round((c.max / totalPts) * 100);
                      return (
                        <div
                          key={c.key}
                          className={`criteria-editor-row ${isOverall ? 'is-overall' : ''}`}
                        >
                          <div className="criteria-editor-info">
                            <div className="criteria-editor-title-line">
                              <strong>{c.label}</strong>
                              <span className="criteria-pct-pill mono">{pct}%</span>
                              {isOverall && <span className="criteria-lock-pill mono">Always on</span>}
                            </div>
                            <span className="criteria-editor-hint">{c.hint}</span>
                          </div>

                          <div className="criteria-editor-controls">
                            <button
                              type="button"
                              className="criteria-step-btn"
                              aria-label={`Decrease ${c.label} weight`}
                              onClick={() => adjustCriterionWeight(c.key, -2)}
                              disabled={c.max <= 2}
                            >
                              <Minus size={13} />
                            </button>
                            <span className="criteria-weight-val mono">{c.max}</span>
                            <button
                              type="button"
                              className="criteria-step-btn"
                              aria-label={`Increase ${c.label} weight`}
                              onClick={() => adjustCriterionWeight(c.key, 2)}
                              disabled={c.max >= 60}
                            >
                              <Plus size={13} />
                            </button>
                            {!isOverall ? (
                              <button
                                type="button"
                                className="criteria-del-btn"
                                aria-label={`Remove ${c.label}`}
                                onClick={() => removeCriterion(c.key)}
                              >
                                <X size={13} />
                              </button>
                            ) : (
                              <span className="criteria-del-spacer" aria-hidden="true" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="criteria-add-form">
                  <input
                    type="text"
                    className="text-input criteria-add-input"
                    value={newCritLabel}
                    onChange={(e) => setNewCritLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomCriterion();
                      }
                    }}
                    placeholder="Add category (e.g. Char, Heat, Portion)..."
                    maxLength={28}
                  />
                  <button
                    type="button"
                    className="btn small"
                    onClick={addCustomCriterion}
                    disabled={!newCritLabel.trim()}
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="btn big full-width lobby-primary-cta"
                disabled={criteriaLoading}
                onClick={() => {
                  setStep('plan');
                  void buildFreshPlan(false);
                }}
              >
                <Sparkles size={18} />
                <span>Plan Route with AI</span>
                <ArrowRight size={18} />
              </button>
            </section>
          );
        })() : step === 'plan' ? (() => {
          const resolveBorough = (neighborhoods: string[], fallbackCity: string) => {
            const joined = neighborhoods.join(' ').toLowerCase();
            if (/williamsburg|bushwick|greenpoint|brooklyn|park slope|dumbo|cobble|carroll|bed-stuy|fort greene|red hook|crown heights|boerum/.test(joined)) return 'Brooklyn';
            if (/astoria|flushing|long island city|lic|jackson heights|sunnyside|queens/.test(joined)) return 'Queens';
            if (/bronx|arthur ave|mott haven/.test(joined)) return 'The Bronx';
            if (/staten/.test(joined)) return 'Staten Island';
            if (/village|soho|noho|les|lower east|east village|chelsea|midtown|tribeca|chinatown|nolita|upper east|upper west|harlem|flatiron|gramercy|hell|meatpacking|fidi|bowery|murray hill|manhattan/.test(joined)) return 'Manhattan';
            return fallbackCity || 'Manhattan';
          };
          const planBorough =
            game === 'food'
              ? resolveBorough(
                  (plannedFood?.stops || []).map((s) => s.neighborhood),
                  plannedFood?.city || city
                )
              : resolveBorough(
                  (plannedGolf?.holes || []).map((h) => h.neighborhood),
                  plannedGolf?.city || 'NYC'
                );
          const planCount =
            game === 'food'
              ? `${plannedFood?.stops.length || 0} stops`
              : `${plannedGolf?.holes.length || 0} holes`;

          return (
          <section key="step-plan" className="lobby-stage tab-panel-enter">
            <div className="lobby-head">
              <span className="lobby-eyebrow mono">{planBorough.toUpperCase()} · {planCount.toUpperCase()}</span>
              <h1>{game === 'food' ? plannedFood?.title || 'Your Two Bites Route' : plannedGolf?.title || 'Your Pub Golf Route'}</h1>
            </div>

            <RouteTweakerBar
              accent={game === 'golf' ? 'golf' : 'warm'}
              defaultOpen
              placeholder="Ask AI to tweak route..."
              suggestions={
                game === 'food'
                  ? ['Swap stop 2', 'Closer walk', 'Add a stop']
                  : ['Swap hole 2', 'Closer bars', 'Add a hole']
              }
              onSubmitPrompt={handleTweakPlannedRoute}
            />

            <div className="lobby-card">
              {aiWarning && (
                <div className="ai-route-warning" role="alert">
                  <div className="ai-route-warning-text">
                    <strong>Heads up — not enough verified spots</strong>
                    <p>{aiWarning}</p>
                  </div>
                  <button
                    type="button"
                    className="btn small ghost"
                    onClick={() => setStep('setup')}
                  >
                    Edit Setup
                  </button>
                </div>
              )}
              <div className="lobby-roster-head">
                <div className="lobby-roster-title">
                  <MapPin size={16} />
                  <strong>{planBorough} Route</strong>
                </div>
                <button
                  type="button"
                  className={`btn small ghost ${confirmReplan ? 'btn-confirm-armed' : ''}`}
                  onClick={() => {
                    if (!confirmReplan) {
                      setConfirmReplan(true);
                      onToast('Tap Re-plan again to replace this route');
                      window.setTimeout(() => setConfirmReplan(false), 4000);
                      return;
                    }
                    setConfirmReplan(false);
                    void buildFreshPlan(true);
                  }}
                  disabled={aiLoading}
                  title="Generate a fresh route"
                >
                  <RefreshCw size={13} className={aiLoading ? 'spin' : ''} />
                  <span>{aiLoading ? 'Planning...' : confirmReplan ? 'Confirm?' : 'Re-plan'}</span>
                </button>
              </div>

              {game === 'food' && plannedFood && plannedFood.stops.length > 0 && (
                <CrawlRouteMap
                  compact
                  theme="food"
                  city={plannedFood.city || city}
                  stops={plannedFood.stops.map((s) => ({
                    id: s.id,
                    number: s.number,
                    name: s.name,
                    address: s.address,
                    neighborhood: s.neighborhood,
                    subtitle: `Rec: ${s.order}`,
                    lat: s.lat,
                    lng: s.lng,
                  }))}
                />
              )}
              {game === 'golf' && plannedGolf && plannedGolf.holes.length > 0 && (
                <CrawlRouteMap
                  compact
                  theme="golf"
                  city={plannedGolf.city || 'NYC'}
                  stops={plannedGolf.holes.map((h) => ({
                    id: h.id,
                    number: h.number,
                    name: h.barName,
                    address: h.address,
                    neighborhood: h.neighborhood,
                    subtitle: `${h.drink} · Par ${h.par}`,
                    lat: h.lat,
                    lng: h.lng,
                  }))}
                />
              )}

              <div key={routeBump} className="plan-route-list">
                {aiLoading && ((game === 'food' && !plannedFood) || (game === 'golf' && !plannedGolf)) && (
                  <div className="plan-stop-row" style={{ opacity: 0.65 }}>
                    <span className="plan-stop-num mono">·</span>
                    <div className="plan-stop-info">
                      <strong>Planning your route...</strong>
                      <span className="plan-stop-order">Finding the best walkable spots nearby</span>
                    </div>
                  </div>
                )}
                {game === 'food' &&
                  plannedFood?.stops.map((stop, idx) => {
                    const isLast = idx === plannedFood.stops.length - 1;
                    const legs =
                      stop.transitToNext && stop.transitToNext.length > 0
                        ? stop.transitToNext
                        : [
                            {
                              mode: 'walk' as const,
                              text: `${4 + ((idx * 3) % 7)} min walk`,
                            },
                          ];
                    return (
                      <React.Fragment key={stop.id}>
                        <div
                          className="plan-stop-row"
                          style={{ animationDelay: `${idx * 35}ms` }}
                        >
                          <span className="plan-stop-num mono">{stop.number}</span>
                          <div className="plan-stop-info">
                            <strong>{stop.name}</strong>
                            <span className="plan-stop-order">{stop.order}</span>
                          </div>
                        </div>
                        {!isLast && <TransitLeg legs={legs} compact />}
                      </React.Fragment>
                    );
                  })}

                {game === 'golf' &&
                  plannedGolf?.holes.map((hole, idx) => {
                    const isLast = idx === plannedGolf.holes.length - 1;
                    const mins = 3 + ((idx * 2) % 6);
                    return (
                      <React.Fragment key={hole.id}>
                        <div
                          className="plan-stop-row"
                          style={{ animationDelay: `${idx * 35}ms` }}
                        >
                          <span className="plan-stop-num mono">{hole.number}</span>
                          <div className="plan-stop-info">
                            <strong>{hole.barName}</strong>
                            <span className="plan-stop-order">{hole.drink}</span>
                          </div>
                          <span className="plan-par-pill mono">Par {hole.par}</span>
                        </div>
                        {!isLast && (
                          <TransitLeg
                            legs={[{ mode: 'walk', text: `${mins} min walk` }]}
                            compact
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
              </div>
            </div>

            {(game === 'food' ? plannedFood?.stops.length || 0 : plannedGolf?.holes.length || 0) > 0 ? (
              <button
                type="button"
                className="btn big full-width lobby-primary-cta"
                onClick={() => void openRoomLobby()}
              >
                <Check size={18} />
                <span>Save Route &amp; Open Lobby</span>
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                type="button"
                className="btn big full-width lobby-primary-cta"
                onClick={() => setStep('setup')}
              >
                <ArrowLeft size={18} />
                <span>Edit Cuisine or Area</span>
              </button>
            )}
          </section>
          );
        })() : (
          /* STEP 2: JACKBOX-STYLE ROOM CODE LOBBY */
          <section key="step-lobby" className="lobby-stage tab-panel-enter">
            <div className="room-code-hero">
              <span className="lobby-eyebrow mono">JOIN AT SIDEQUEST · ROOM CODE</span>
              <button
                type="button"
                className="room-code-tiles"
                onClick={handleCopyCode}
                title="Tap to copy room code"
              >
                {roomCode.split('').map((ch, idx) => (
                  <span
                    key={`${ch}-${idx}`}
                    className="code-tile mono"
                    style={{ animationDelay: `${idx * 65}ms` }}
                  >
                    {ch}
                  </span>
                ))}
              </button>
              <button type="button" className="copy-code-pill" onClick={handleCopyCode}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Code Copied' : 'Tap to Copy Code'}</span>
              </button>

              <div className="lobby-summary-pills">
                {summaryPills.map((pill) => (
                  <span key={pill} className="lobby-summary-pill mono">
                    {pill}
                  </span>
                ))}
              </div>
            </div>

            <div className="lobby-card">
              <div className="lobby-roster-head">
                <h2>
                  <Users size={18} /> Crew Ready ({players.length})
                </h2>
                <span className="mono waiting-dot">
                  <span className="dot" />
                  {liveRoom && !isLiveHost ? 'Waiting for host' : 'Lobby Open'}
                </span>
              </div>

              <div className="lobby-player-grid">
                {lobbyPlayers.map((player, idx) => {
                  const initials = player.name
                    .split(/\s+/)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('')
                    .slice(0, 2);
                  return (
                    <div
                      key={player.id}
                      className="lobby-player-chip"
                      style={{ animationDelay: `${idx * 45}ms` }}
                    >
                      <span
                        className="avatar-dot"
                        style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}
                      >
                        {initials}
                      </span>
                      <strong>{player.name}</strong>
                      {joinedAs && joinedAs.toLowerCase() === player.name.toLowerCase() && (
                        <span className="you-badge mono">YOU</span>
                      )}
                      {liveRoom
                        ? isLiveHost && player.isGuest && (
                        <button
                          type="button"
                          className="lobby-remove-player"
                          onClick={() => handleRemoveLiveGuest(player)}
                          aria-label={`Remove ${player.name}`}
                        >
                          <X size={13} />
                        </button>
                        )
                        : players.length > 2 && (
                        <button
                          type="button"
                          className="lobby-remove-player"
                          onClick={() => handleRemovePlayer(player.name)}
                          aria-label={`Remove ${player.name}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {canManageRoster && (
                <form onSubmit={handleAddPlayer} className="lobby-add-form">
                  <input
                    type="text"
                    className="text-input setup-big-input"
                    value={newPlayer}
                    onChange={(e) => setNewPlayer(e.target.value)}
                    placeholder="Add friend's name..."
                    maxLength={25}
                  />
                  <button type="submit" className="btn ghost lobby-add-btn">
                    <Plus size={16} />
                    <span>Add</span>
                  </button>
                </form>
              )}
            </div>

            {!firebaseAuth.currentUser && (
              <p className="live-room-note">Sign in to play live across phones.</p>
            )}

            <button
              type="button"
              className="btn big full-width lobby-primary-cta"
              onClick={handleLaunch}
              disabled={Boolean(liveRoom && (!isLiveHost || liveRoom.players.length < 2))}
            >
              <Play size={18} />
              <span>
                {liveRoom && !isLiveHost ? 'Waiting for host' : meta.ctaLabel}
              </span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
