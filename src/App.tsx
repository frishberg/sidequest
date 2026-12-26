import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Home, History, KeyRound, Lock, Unlock } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen';
import { loadHistory, saveHistory } from './utils/historyStore';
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
import { signOutFirebase } from './services/firebase';
import { PALSHI_ENABLED } from './services/featureFlags';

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

function loadGolf(): PubGolfCourse {
  try {
    const raw = localStorage.getItem(STORAGE_GOLF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.holes) && parsed.holes.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return createDemoPubGolf();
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

export function App() {
  const [user, setUser] = useState<SidequestUser | null>(() => loadUser());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !loadUser());
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [tab, setTab] = useState<AppTab>('home');
  const [lobbyGame, setLobbyGame] = useState<LobbyGameId | null>(null);
  const activeTab = !PALSHI_ENABLED && tab === 'palshi' ? 'home' : tab;
  const activeLobbyGame =
    !PALSHI_ENABLED && lobbyGame === 'palshi' ? null : lobbyGame;
  const [lobbyInitialMode, setLobbyInitialMode] = useState<'host' | 'join'>('host');
  const [crawls, setCrawls] = useState<FoodCrawl[]>(loadCrawls);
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
        dateLabel: 'Tonight',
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
        dateLabel: 'Tonight',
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
        dateLabel: 'Tonight',
        summaryStat: `$${loadSushi().pricePerPerson} AYCE`,
        immortalized: false,
        isHost: true,
        hostName: 'Aron',
      },
    ])
  );
  const [toast, setToast] = useState<string | null>(null);
  const [toastClosing, setToastClosing] = useState(false);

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

  const isGameImmortalized = (game: LobbyGameId): boolean => {
    const id =
      game === 'food'
        ? activeCrawl.id
        : game === 'palshi'
          ? palshiNight.id
          : game === 'golf'
            ? golfCourse.id
            : sushiSession.id;
    const byId = history.find((h) => h.id === id);
    if (byId) return byId.immortalized;
    const latest = history.find((h) => h.game === game);
    return latest?.immortalized ?? false;
  };

  const handleToggleImmortalize = (entryId: string) => {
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
      ...entry,
    };
    setHistory((prev) => [enriched, ...prev.filter((h) => h.id !== enriched.id)]);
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
    setCrawls((prev) => [crawl, ...prev]);
    setActiveCrawlId(crawl.id);
  };

  const handleUpdateCrawl = (updated: FoodCrawl) => {
    if (isGameImmortalized('food')) {
      showToast('This crawl is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    setCrawls((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleSaveRating = (crawlId: string, stopId: string, rating: StopRating) => {
    if (isGameImmortalized('food')) {
      showToast('This crawl is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    setCrawls((prev) =>
      prev.map((c) => {
        if (c.id !== crawlId) return c;
        return {
          ...c,
          stops: c.stops.map((s) =>
            s.id === stopId
              ? { ...s, ratings: { ...s.ratings, [rating.reviewerId]: rating } }
              : s
          ),
        };
      })
    );
  };

  const handleStartFromLobby = (cfg: GameLaunchConfig) => {
    if (cfg.game === 'palshi' && !PALSHI_ENABLED) {
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
      return;
    }
    if (cfg.game === 'food') {
      const base =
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
        crew: cfg.players.map((name, i) => ({
          id: `crew-${i}-${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          name,
          color: foodPalette[i % foodPalette.length],
        })),
      };
      handleCreateCrawl(created);
      recordHistory({
        id: created.id,
        game: 'food',
        title: created.title,
        subtitle: created.city,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `${created.stops.length} stops`,
        immortalized: false,
      });
      setLobbyGame(null);
      setTab('food');
      showToast(`Room ${cfg.roomCode} live · ${created.title}`);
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
      showToast(`Room ${cfg.roomCode} live · PALSHI Floor Open`);
      return;
    }

    if (cfg.game === 'golf') {
      const palette = ['#13294b', '#d94f4f', '#3a7ca5', '#e09f3e', '#2a7b4c', '#745296'];
      const base =
        cfg.plannedGolfCourse ??
        planAiPubGolf({
          area: cfg.golfArea || 'West Village to LES',
          holeCount: cfg.holeCount || 9,
          playerNames: cfg.players,
          activityMode: cfg.activityMode || 'constant_random',
        });
      const created: PubGolfCourse = {
        ...base,
        players: cfg.players.map((name, i) => ({
          id: `gp-${i}-${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          name,
          initials: name.slice(0, 2).toUpperCase(),
          color: palette[i % palette.length],
        })),
      };
      setGolfCourse(created);
      recordHistory({
        id: created.id,
        game: 'golf',
        title: created.title,
        subtitle: created.city,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `${created.holes.length} holes`,
        immortalized: false,
      });
      setLobbyGame(null);
      setTab('golf');
      showToast(`Room ${cfg.roomCode} live · ${created.title}`);
      return;
    }

    if (cfg.game === 'sushi') {
      const players = cfg.players.map((name, i) => makeSushiPlayer(name, i, 0));
      const nextSushi: SushiSession = {
        id: `sushi-${Date.now()}`,
        restaurant: cfg.restaurant?.trim() || 'Shinju Sushi',
        neighborhood: 'NYC',
        pricePerPerson: cfg.sushiPrice || 38,
        unit: cfg.sushiUnit || 'pieces',
        players,
      };
      setSushiSession(nextSushi);
      recordHistory({
        id: nextSushi.id,
        game: 'sushi',
        title: nextSushi.restaurant,
        subtitle: nextSushi.neighborhood,
        dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
        roomCode: cfg.roomCode,
        summaryStat: `$${nextSushi.pricePerPerson} AYCE`,
        immortalized: false,
      });
      setLobbyGame(null);
      setTab('sushi');
      showToast(`Room ${cfg.roomCode} live · Roll Call Started`);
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
    setGolfCourse(next);
  };

  const guardedUpdateSushi = (next: SushiSession) => {
    if (isGameImmortalized('sushi')) {
      showToast('This Roll Call table is immortalized. Unimmortalize it in Game History to edit.');
      return;
    }
    setSushiSession(next);
  };

  const currentImmortalEntry =
    activeTab === 'food' || activeTab === 'palshi' || activeTab === 'golf' || activeTab === 'sushi'
      ? history.find(
          (h) =>
            h.immortalized &&
            (h.id ===
              (activeTab === 'food'
                ? activeCrawl.id
                : activeTab === 'palshi'
                  ? palshiNight.id
                  : activeTab === 'golf'
                    ? golfCourse.id
                    : sushiSession.id) ||
              h.game === activeTab)
        ) || null
      : null;

  const isHomeScreen = !showOnboarding && !activeLobbyGame && activeTab === 'home';
  const [homeDockFocus, setHomeDockFocus] = useState<'home' | 'history'>('home');
  const [navDir, setNavDir] = useState<'push' | 'pop' | 'none'>('none');
  const backToHomeViewRef = useRef<'home' | 'history'>('home');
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
      const t = window.setTimeout(() => setDockPulse('idle'), 660);
      return () => window.clearTimeout(t);
    }
  }, [isHomeScreen]);

  const handleDockHome = () => {
    setHomeDockFocus('home');
    if (!isHomeScreen) {
      setNavDir('pop');
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
    }
    window.setTimeout(() => {
      const scroller = document.querySelector('.iphone-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  };

  const handleDockHistory = () => {
    setHomeDockFocus('history');
    if (!isHomeScreen) {
      setNavDir('pop');
      setLobbyGame(null);
      setLobbyInitialMode('host');
      setTab('home');
    }
    window.setTimeout(() => {
      const scroller = document.querySelector('.iphone-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  };

  const handleDockJoin = () => {
    setNavDir('push');
    backToHomeViewRef.current = isHomeScreen ? homeDockFocus : 'home';
    setLobbyInitialMode('join');
    setLobbyGame('food');
  };

  const handleBackToRoot = () => {
    setNavDir('pop');
    setLobbyGame(null);
    setLobbyInitialMode('host');
    setHomeDockFocus(backToHomeViewRef.current);
    setTab('home');
    window.setTimeout(() => {
      const scroller = document.querySelector('.iphone-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'auto' });
    }, 10);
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
          onSkipGuest={() => {
            setShowOnboarding(false);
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
          currentUserName={user?.firstName}
          onSwitchGame={(nextGame) => {
            if (nextGame === 'palshi' && !PALSHI_ENABLED) {
              handleBackToRoot();
              return;
            }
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
          onStartGame={(payload) => {
            setNavDir('push');
            backToHomeViewRef.current = 'home';
            handleStartFromLobby(payload);
          }}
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
          onQuickJoin={handleDockJoin}
          activeCrawl={activeCrawl}
          golfCourse={golfCourse}
          gemCrawl={gemCrawl}
          sushiSession={sushiSession}
          history={history}
          onOpenHistoryGame={(entry) => {
            if (entry.game === 'palshi' && !PALSHI_ENABLED) {
              setTab('home');
              setHomeDockFocus('home');
              return;
            }
            setNavDir('push');
            backToHomeViewRef.current = 'history';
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
            {currentImmortalEntry.isHost !== false && (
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
        />
      )}
      </div>

      {/* Liquid Water-Droplet Morphing Dock:
          3-item glass pill on Home (Home · History · Join) -> compresses into a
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
              aria-label="Join with Code"
              title="Join with Code"
            >
              <KeyRound size={18} strokeWidth={2.3} />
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
