import { useEffect, useState } from 'react';
import { Compass, Utensils, TrendingUp, Flag, Wand2, Fish } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen';
import { FoodCrawlApp } from './food/FoodCrawlApp';
import type { FoodCrawl, StopRating } from './food/types';
import { INITIAL_CRAWLS } from './food/seedData';
import { PalshiApp } from './palshi/PalshiApp';
import type { PalshiNight } from './palshi/types';
import { createDemoNight } from './palshi/seedData';
import { PubGolfApp } from './golf/PubGolfApp';
import type { PubGolfCourse } from './golf/types';
import { createDemoPubGolf } from './golf/seedData';
import { GemsCrawlApp } from './gems/GemsCrawlApp';
import type { GemCrawl } from './gems/types';
import { createDemoGemCrawl } from './gems/planner';
import { SushiApp } from './sushi/SushiApp';
import type { SushiSession } from './sushi/types';
import { createSeedSushiSession } from './sushi/types';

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
  const [tab, setTab] = useState<AppTab>('home');
  const [crawls, setCrawls] = useState<FoodCrawl[]>(loadCrawls);
  const [activeCrawlId, setActiveCrawlId] = useState<string>(() => loadCrawls()[0].id);
  const [palshiNight, setPalshiNight] = useState<PalshiNight>(loadPalshi);
  const [golfCourse, setGolfCourse] = useState<PubGolfCourse>(loadGolf);
  const [gemCrawl, setGemCrawl] = useState<GemCrawl>(loadGems);
  const [sushiSession, setSushiSession] = useState<SushiSession>(loadSushi);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.toggle('theme-palshi', tab === 'palshi');
    document.body.classList.toggle('theme-golf', tab === 'golf');
    document.body.classList.toggle('theme-gems', tab === 'gems');
    document.body.classList.toggle('theme-sushi', tab === 'sushi');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [tab]);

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

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleCreateCrawl = (crawl: FoodCrawl) => {
    setCrawls((prev) => [crawl, ...prev]);
    setActiveCrawlId(crawl.id);
  };

  const handleUpdateCrawl = (updated: FoodCrawl) => {
    setCrawls((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleSaveRating = (crawlId: string, stopId: string, rating: StopRating) => {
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

  const activeCrawl = crawls.find((c) => c.id === activeCrawlId) || crawls[0];

  return (
    <div className="app-root">
      {tab === 'home' && (
        <HomeScreen
          onOpenFood={() => setTab('food')}
          onOpenPalshi={() => setTab('palshi')}
          onOpenGolf={() => setTab('golf')}
          onOpenGems={() => setTab('gems')}
          onOpenSushi={() => setTab('sushi')}
          activeCrawl={activeCrawl}
          palshiNight={palshiNight}
          golfCourse={golfCourse}
          gemCrawl={gemCrawl}
          sushiSession={sushiSession}
        />
      )}

      {tab === 'food' && (
        <FoodCrawlApp
          crawls={crawls}
          activeCrawlId={activeCrawlId}
          onSelectCrawl={setActiveCrawlId}
          onCreateCrawl={handleCreateCrawl}
          onUpdateCrawl={handleUpdateCrawl}
          onSaveRating={handleSaveRating}
          onBackHome={() => setTab('home')}
          onToast={showToast}
        />
      )}

      {tab === 'palshi' && (
        <PalshiApp
          night={palshiNight}
          onUpdateNight={setPalshiNight}
          onBackHome={() => setTab('home')}
          onToast={showToast}
        />
      )}

      {tab === 'golf' && (
        <PubGolfApp
          course={golfCourse}
          onUpdateCourse={setGolfCourse}
          onBackHome={() => setTab('home')}
          onToast={showToast}
        />
      )}

      {tab === 'gems' && (
        <GemsCrawlApp
          crawl={gemCrawl}
          onUpdateCrawl={setGemCrawl}
          onBackHome={() => setTab('home')}
          onToast={showToast}
        />
      )}

      {tab === 'sushi' && (
        <SushiApp
          session={sushiSession}
          onUpdateSession={setSushiSession}
          onBackHome={() => setTab('home')}
          onToast={showToast}
        />
      )}

      {/* iOS-style Floating Bottom Dock */}
      <nav
        className={`ios-dock ${
          tab === 'palshi'
            ? 'dock-kalshi'
            : tab === 'golf'
              ? 'dock-golf'
              : tab === 'gems'
                ? 'dock-gems'
                : tab === 'sushi'
                  ? 'dock-sushi'
                  : ''
        }`}
        aria-label="App switcher"
      >
        <button
          type="button"
          className={`dock-item ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <Compass size={17} strokeWidth={2.4} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'food' ? 'active' : ''}`}
          onClick={() => setTab('food')}
        >
          <Utensils size={17} strokeWidth={2.4} />
          <span>Food</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'palshi' ? 'active' : ''}`}
          onClick={() => setTab('palshi')}
        >
          <TrendingUp size={17} strokeWidth={2.5} />
          <span>Palshi</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'golf' ? 'active' : ''}`}
          onClick={() => setTab('golf')}
        >
          <Flag size={17} strokeWidth={2.4} />
          <span>Golf</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'gems' ? 'active' : ''}`}
          onClick={() => setTab('gems')}
        >
          <Wand2 size={17} strokeWidth={2.4} />
          <span>Gems</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'sushi' ? 'active' : ''}`}
          onClick={() => setTab('sushi')}
        >
          <Fish size={17} strokeWidth={2.4} />
          <span>Sushi</span>
        </button>
      </nav>

      {toast && (
        <div
          className={`toast-pill ${
            tab === 'palshi'
              ? 'toast-kalshi'
              : tab === 'gems'
                ? 'toast-gems'
                : tab === 'golf'
                  ? 'toast-golf'
                  : ''
          }`}
          role="status"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
