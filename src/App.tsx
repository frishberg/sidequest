import { useEffect, useState } from 'react';
import { Compass, Utensils, TrendingUp } from 'lucide-react';
import { HomeScreen } from './components/HomeScreen';
import { FoodCrawlApp } from './food/FoodCrawlApp';
import type { FoodCrawl, StopRating } from './food/types';
import { INITIAL_CRAWLS } from './food/seedData';
import { PalshiApp } from './palshi/PalshiApp';
import type { PalshiNight } from './palshi/types';
import { createDemoNight } from './palshi/seedData';

type AppTab = 'home' | 'food' | 'palshi';

const STORAGE_CRAWLS_KEY = 'sidequest_crawls_v1';
const STORAGE_PALSHI_KEY = 'sidequest_palshi_v1';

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

export function App() {
  const [tab, setTab] = useState<AppTab>('home');
  const [crawls, setCrawls] = useState<FoodCrawl[]>(loadCrawls);
  const [activeCrawlId, setActiveCrawlId] = useState<string>(() => loadCrawls()[0].id);
  const [palshiNight, setPalshiNight] = useState<PalshiNight>(loadPalshi);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.toggle('theme-palshi', tab === 'palshi');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [tab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CRAWLS_KEY, JSON.stringify(crawls));
    } catch {
      // ignore quota errors
    }
  }, [crawls]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALSHI_KEY, JSON.stringify(palshiNight));
    } catch {
      // ignore
    }
  }, [palshiNight]);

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
          activeCrawl={activeCrawl}
          palshiNight={palshiNight}
        />
      )}

      {tab === 'food' && (
        <FoodCrawlApp
          crawls={crawls}
          activeCrawlId={activeCrawlId}
          onSelectCrawl={setActiveCrawlId}
          onCreateCrawl={handleCreateCrawl}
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

      {/* iOS-style Floating Bottom Dock */}
      <nav
        className={`ios-dock ${tab === 'palshi' ? 'dock-kalshi' : ''}`}
        aria-label="App switcher"
      >
        <button
          type="button"
          className={`dock-item ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <Compass size={19} strokeWidth={2.4} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'food' ? 'active' : ''}`}
          onClick={() => setTab('food')}
        >
          <Utensils size={19} strokeWidth={2.4} />
          <span>Food Crawl</span>
        </button>
        <button
          type="button"
          className={`dock-item ${tab === 'palshi' ? 'active' : ''}`}
          onClick={() => setTab('palshi')}
        >
          <TrendingUp size={19} strokeWidth={2.5} />
          <span>Palshi</span>
        </button>
      </nav>

      {toast && (
        <div className={`toast-pill ${tab === 'palshi' ? 'toast-kalshi' : ''}`} role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
