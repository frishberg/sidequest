import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Unlock,
  TrendingUp,
  CheckCircle2,
  Vote,
  Sparkles,
  Trophy,
  ChevronDown,
  Activity,
  X,
  Users,
} from 'lucide-react';
import { WAGER_MODES } from './types';
import type {
  BetProposal,
  PalshiMarket,
  PalshiNight,
  WagerModeId,
} from './types';
import {
  computeParimutuelPayouts,
  lmsrProbYes,
  probToCents,
  requiredResolutionVotes,
  sharesForStake,
} from './lmsr';
import { formatWager, makePlayer, PROPOSAL_IDEAS } from './seedData';
import { ProbChart } from './ProbChart';
import { TradeDrawer } from './TradeDrawer';
import { MarketDetailView } from './MarketDetailView';
import { firebaseAuth } from '../services/firebase';
import {
  advancePalshiRoom,
  savePalshiEstimate,
  savePalshiMarket,
  savePalshiQuestion,
  savePalshiVote,
  startPalshiVoting,
  subscribePalshiRoom,
  submitPalshiSettlementVote,
  submitPalshiTrade,
  togglePalshiSettlementLock,
  type PalshiRoomSnapshot,
  serializePalshiRoomError,
} from '../services/palshiRooms';
import {
  canAdvanceEstimate,
  canAdvanceVote,
  getWriteProgress,
  replayPalshiTrades,
} from './liveLogic';
import { getAiProxyUrl } from '../services/geminiPlanner';

interface PalshiAppProps {
  night: PalshiNight;
  liveRoomCode?: string | null;
  playerId?: string;
  immortalized?: boolean;
  onUpdateNight: (next: PalshiNight) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

interface LivePalshiRoundProps {
  code: string;
  playerId: string;
  snapshot: PalshiRoomSnapshot;
  onToast: (msg: string) => void;
}

const LivePalshiRound: React.FC<LivePalshiRoundProps> = ({ code, playerId, snapshot, onToast }) => {
  const { room, questions, votes, estimates, markets, players } = snapshot;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [guess, setGuess] = useState('');
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  const writeProgress = useMemo(
    () => getWriteProgress({ players, questions, votes, estimates }),
    [players, questions, votes, estimates]
  );
  const subjectId = room.subjectOrder[room.subjectIdx];
  const subject = players.find((player) => player.id === subjectId);
  const isSubject = playerId === subjectId;
  const subjectQuestions = questions.filter((question) => question.aboutId === subjectId);
  const winningQuestion = questions.find((question) => question.id === room.selectedQuestionId);
  const myVote = votes.find((vote) => vote.subjectId === subjectId && vote.voterId === playerId);
  const myEstimate = estimates.find(
    (estimate) => estimate.subjectId === subjectId && estimate.voterId === playerId
  );
  const remainingSeconds = Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000));
  const currentMarketExists = markets.some((market) => market.subjectId === subjectId);
  const phaseDuration = room.phase === 'vote' && subjectQuestions.length === 1
    ? 3000
    : room.phase === 'market'
      ? currentMarketExists ? 2500 : 10000
      : 20000;
  const progress = room.phaseEndsAt > 0
    ? Math.max(0, Math.min(100, ((phaseDuration - Math.max(0, room.phaseEndsAt - now)) / phaseDuration) * 100))
    : 100;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (room.stage === 'write' && writeProgress.complete && !running.current) {
      running.current = true;
      void startPalshiVoting(code, playerId)
        .catch((error) => onToast(serializePalshiRoomError(error)))
        .finally(() => { running.current = false; });
    }
  }, [code, onToast, playerId, room.stage, writeProgress.complete]);

  useEffect(() => {
    if (room.stage !== 'reveal' || running.current) return;
    const timer = window.setInterval(() => {
      if (running.current) return;
      const currentTime = Date.now();
      const hasMarket = markets.some((market) => market.subjectId === subjectId);
      const shouldAdvance = room.phase === 'vote'
        ? canAdvanceVote(players, subjectId, subjectQuestions, votes, room.phaseEndsAt, currentTime)
        : room.phase === 'estimate'
          ? canAdvanceEstimate(players, subjectId, estimates, room.phaseEndsAt, currentTime)
          : hasMarket
            ? currentTime >= room.phaseEndsAt
            : !room.marketClaimedBy ||
              currentTime >= (room.marketClaimedAt || 0) + 9000;
      if (!shouldAdvance) return;
      running.current = true;
      void advancePalshiRoom(code, playerId, currentTime)
        .then(async (claim) => {
          if (!claim) return;
          const fallbackTicker = `${claim.subjectName.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'PAL'}-Q`;
          const fallback = { title: claim.question.slice(0, 80), ticker: fallbackTicker, yesProb: 0.5 };
          let market = fallback;
          const proxyUrl = getAiProxyUrl();
          if (proxyUrl) {
            const controller = new AbortController();
            const timeout = window.setTimeout(() => controller.abort(), 8000);
            try {
              const response = await fetch(`${proxyUrl.replace(/\/+$/, '')}/market`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  name: claim.subjectName,
                  question: claim.question,
                  guesses: claim.guesses,
                }),
              });
              if (!response.ok) throw new Error('Market generation failed');
              const payload = await response.json();
              market = {
                title: String(payload.title || fallback.title).trim().slice(0, 80) || fallback.title,
                ticker: String(payload.ticker || fallback.ticker).toUpperCase().replace(/[^A-Z0-9.-]/g, '').slice(0, 12) || fallback.ticker,
                yesProb: Math.min(0.95, Math.max(0.05, Number(payload.yesProb) || 0.5)),
              };
            } catch {
              market = fallback;
            } finally {
              window.clearTimeout(timeout);
            }
          }
          await savePalshiMarket(code, {
            subjectId: claim.subjectId,
            questionId: room.selectedQuestionId || '',
            sourceText: claim.question,
            ...market,
            createdAt: Date.now(),
          });
          onToast(`${market.ticker} is ready.`);
        })
        .catch((error) => onToast(serializePalshiRoomError(error)))
        .finally(() => { running.current = false; });
    }, 500);
    return () => window.clearInterval(timer);
  }, [
    code,
    estimates,
    markets,
    onToast,
    playerId,
    players,
    room.phase,
    room.phaseEndsAt,
    room.marketClaimedAt,
    room.marketClaimedBy,
    room.selectedQuestionId,
    room.stage,
    subjectId,
    subjectQuestions,
    votes,
  ]);

  const submitQuestion = async (aboutId: string) => {
    const text = (drafts[aboutId] || '').trim().slice(0, 120);
    if (!text || saving) return;
    setSaving(true);
    try {
      await savePalshiQuestion(code, { aboutId, byId: playerId, text });
      onToast('Question saved.');
    } catch (error) {
      onToast(serializePalshiRoomError(error));
    } finally {
      setSaving(false);
    }
  };

  const submitEstimate = async () => {
    const text = guess.trim().slice(0, 120);
    if (!text || !subjectId || saving) return;
    setSaving(true);
    try {
      await savePalshiEstimate(code, { subjectId, voterId: playerId, text });
      onToast('Guess saved.');
    } catch (error) {
      onToast(serializePalshiRoomError(error));
    } finally {
      setSaving(false);
    }
  };

  const title = room.stage === 'write'
    ? 'Write one question for each friend'
    : room.phase === 'estimate'
      ? 'What’s your guess?'
      : 'Market reveal';

  return (
    <section className="live-palshi-round page-enter">
      <div className="live-round-head">
        <span className="k-eyebrow mono">{room.stage === 'write' ? 'ROUND 1 · WRITE' : 'ROUND 2 · REVEAL'}</span>
        <h1>
          {room.phase === 'vote' ? (
            <>
              Voting on <span className="live-name-ellipsis" title={subject?.name}>{subject?.name || 'your friend'}</span>’s question
            </>
          ) : title}
        </h1>
        {room.stage === 'write' ? (
          <p>Questions stay secret from the person they’re about.</p>
        ) : (
          <div className="live-countdown" aria-label={`${remainingSeconds} seconds remaining`}>
            <span>{remainingSeconds}s</span>
            <div className="live-countdown-track">
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {room.stage === 'write' ? (
        <>
          <div className="live-question-list">
            {players.filter((player) => player.id !== playerId).map((player) => {
              const existing = questions.find((question) =>
                question.aboutId === player.id && question.byId === playerId
              );
              const value = drafts[player.id] ?? existing?.text ?? '';
              return (
                <article className="k-box live-question-card" key={player.id}>
                  <label htmlFor={`question-${player.id}`} className="live-person-name">
                    Ask about <span title={player.name}>{player.name}</span>
                  </label>
                  <textarea
                    id={`question-${player.id}`}
                    maxLength={120}
                    rows={2}
                    value={value}
                    placeholder={`What will ${player.name.split(/\s+/)[0]} do?`}
                    onChange={(event) => setDrafts((current) => ({ ...current, [player.id]: event.target.value }))}
                  />
                  <div className="live-question-foot">
                    <span>{value.length}/120</span>
                    <button
                      type="button"
                      className="btn small kalshi"
                      disabled={!value.trim() || saving}
                      onClick={() => void submitQuestion(player.id)}
                    >
                      {existing ? 'Update' : 'Submit'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="live-round-footer">
            <span className="mono">{writeProgress.submitted}/{writeProgress.total} done</span>
            {room.hostId === playerId && writeProgress.canStartVoting && (
              <button
                type="button"
                className="btn kalshi"
                disabled={running.current}
                onClick={() => {
                  if (running.current) return;
                  running.current = true;
                  void startPalshiVoting(code, playerId)
                    .catch((error) => onToast(serializePalshiRoomError(error)))
                    .finally(() => { running.current = false; });
                }}
              >
                Start voting
              </button>
            )}
          </div>
        </>
      ) : room.phase === 'vote' ? (
        isSubject ? (
          <div className="k-box live-wait-card">They’re picking your question 🤫</div>
        ) : (
          <div className="live-question-list">
            {subjectQuestions.map((question) => {
              const tally = votes.filter((vote) =>
                vote.subjectId === subjectId && vote.questionId === question.id
              ).length;
              return (
                <button
                  type="button"
                  className={`k-box live-vote-card ${myVote?.questionId === question.id ? 'selected' : ''}`}
                  key={question.id}
                  onClick={() => subjectId && void savePalshiVote(code, {
                    subjectId,
                    voterId: playerId,
                    questionId: question.id,
                  }).catch((error) => onToast(serializePalshiRoomError(error)))}
                >
                  <span>{question.text}</span>
                  <span className="live-vote-meter">
                    <span style={{ width: `${votes.filter((vote) => vote.questionId === question.id).length / Math.max(1, players.length - 1) * 100}%` }} />
                  </span>
                  <strong>{tally}</strong>
                </button>
              );
            })}
          </div>
        )
      ) : room.phase === 'estimate' ? (
        isSubject ? (
          <div className="k-box live-wait-card">Your market is taking shape 🤫</div>
        ) : (
          <div className="k-box live-estimate-card">
            <p>{winningQuestion?.text || 'Your friends picked a question.'}</p>
            {myEstimate ? (
              <div className="live-submitted-answer">Guess saved ✓</div>
            ) : (
              <form onSubmit={(event) => { event.preventDefault(); void submitEstimate(); }}>
                <input
                  value={guess}
                  maxLength={120}
                  onChange={(event) => setGuess(event.target.value)}
                  placeholder="6 drinks, texts his ex…"
                />
                <button type="submit" className="btn kalshi" disabled={!guess.trim() || saving}>
                  Submit guess
                </button>
              </form>
            )}
          </div>
        )
      ) : isSubject ? (
        <div className="k-box live-wait-card">Your market is set 🤫</div>
      ) : (
        (() => {
          const market = markets.find((item) => item.subjectId === subjectId);
          return (
            <div className="k-box live-market-reveal">
              {market ? (
                <>
                  <span className="mono">{market.ticker}</span>
                  <h2>{market.title}</h2>
                  <strong>{Math.round(market.yesProb * 100)}% YES</strong>
                </>
              ) : (
                <span>Setting up the market…</span>
              )}
            </div>
          );
        })()
      )}
    </section>
  );
};

export const PalshiApp: React.FC<PalshiAppProps> = ({
  night: initialNight,
  liveRoomCode = null,
  playerId,
  immortalized = false,
  onUpdateNight,
  onBackHome,
  onToast,
}) => {
  const [liveSnapshot, setLiveSnapshot] = useState<PalshiRoomSnapshot | null>(null);
  const [viewerId, setViewerId] = useState<string>(playerId || initialNight.players[0]?.id || '');
  const [viewerMenuOpen, setViewerMenuOpen] = useState(false);
  const [floorTab, setFloorTab] = useState<'markets' | 'tape' | 'portfolio'>('markets');
  const [selectedMarketId, setSelectedMarketId] = useState<string | null>(null);
  const [tradeTarget, setTradeTarget] = useState<{
    marketId: string;
    side: 'YES' | 'NO';
  } | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [armedAction, setArmedAction] = useState<string | null>(null);

  const runWithConfirm = (key: string, label: string, fn: () => void) => {
    if (armedAction !== key) {
      setArmedAction(key);
      onToast(`Tap "${label}" again to confirm`);
      window.setTimeout(() => {
        setArmedAction((curr) => (curr === key ? null : curr));
      }, 4000);
      return;
    }
    setArmedAction(null);
    fn();
  };

  // Proposal drafts keyed by subjectPlayerId
  const [drafts, setDrafts] = useState<
    Record<string, { question: string; lineDetail: string; category: BetProposal['category'] }>
  >({});

  // Setup modal state
  const [newTitle, setNewTitle] = useState('Saturday Night Out');
  const [newLocation, setNewLocation] = useState('Lower East Side');
  const [newWagerMode, setNewWagerMode] = useState<WagerModeId>('drinks');
  const [newRoster, setNewRoster] = useState('Aron, Ken, Brandon, Josh, Maya, Priya');

  useEffect(() => {
    if (!liveRoomCode) {
      setLiveSnapshot(null);
      return;
    }
    return subscribePalshiRoom(
      liveRoomCode,
      setLiveSnapshot,
      (error) => onToast(serializePalshiRoomError(error))
    );
  }, [liveRoomCode, onToast]);

  useEffect(() => {
    if (playerId) setViewerId(playerId);
  }, [playerId]);

  const night = useMemo(() => {
    if (!liveSnapshot) return initialNight;
    const replayed = replayPalshiTrades({
      players: liveSnapshot.players,
      markets: liveSnapshot.markets,
      trades: liveSnapshot.trades,
      settles: liveSnapshot.settles,
      wagerMode: liveSnapshot.room.wagerMode,
    });
    return {
      ...initialNight,
      id: `room-${liveSnapshot.room.code}`,
      title: liveSnapshot.room.nightTitle || 'Palshi Night',
      wagerMode: liveSnapshot.room.wagerMode,
      phase: replayed.phase,
      players: replayed.players,
      markets: replayed.markets,
      trades: replayed.trades,
      proposals: [],
    };
  }, [initialNight, liveSnapshot]);

  const livePlayerId = playerId || firebaseAuth.currentUser?.uid || '';
  const viewer = night.players.find((p) => p.id === (liveRoomCode ? livePlayerId : viewerId)) || night.players[0];
  const wagerMeta = WAGER_MODES[night.wagerMode];
  const quorum = requiredResolutionVotes(night.players.length);

  // Keep viewer valid if roster resets
  React.useEffect(() => {
    if (!night.players.some((p) => p.id === viewerId) && night.players[0]) {
      setViewerId(night.players[0].id);
    }
  }, [night.players, viewerId]);

  const ownMarket = night.markets.find((m) => m.subjectPlayerId === viewer.id);
  const visibleMarkets = night.markets.filter((m) => m.subjectPlayerId !== viewer.id);
  const allResolved =
    night.markets.length > 0 && night.markets.every((m) => m.resolvedOutcome !== null);
  const isRevealed = immortalized || night.phase === 'closed' || allResolved;

  // Compute standings across all players
  const standings = useMemo(() => {
    const startBal = wagerMeta.startingBankroll;
    return night.players
      .map((pl) => {
        let openValue = 0;
        let activePositions = 0;
        night.markets.forEach((m) => {
          const pos = m.positions[pl.id];
          if (!pos) return;
          if (pos.yesShares > 0.01 || pos.noShares > 0.01) activePositions += 1;
          if (!m.resolvedOutcome) {
            const pYes = lmsrProbYes(m.qYes, m.qNo, m.liquidityB);
            openValue += pos.yesShares * pYes + pos.noShares * (1 - pYes);
          }
        });
        const totalEquity = pl.balance + openValue;
        const pnl = totalEquity - startBal;
        return { player: pl, openValue, totalEquity, pnl, activePositions };
      })
      .sort((a, b) => b.totalEquity - a.totalEquity);
  }, [night, wagerMeta.startingBankroll]);

  // --- Handlers ---

  const handleStartNewNight = (e: React.FormEvent) => {
    e.preventDefault();
    const names = newRoster
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length < 3) {
      onToast('Add at least 3 friends to start a Palshi night.');
      return;
    }
    const startBal = WAGER_MODES[newWagerMode].startingBankroll;
    const players = names.map((name, i) => makePlayer(name, i, startBal));
    const fresh: PalshiNight = {
      id: `night-${Date.now()}`,
      title: newTitle.trim() || 'Palshi Night',
      location: newLocation.trim() || 'Tonight',
      wagerMode: newWagerMode,
      phase: 'propose',
      players,
      proposals: [],
      markets: [],
      trades: [],
      createdAt: new Date().toISOString(),
    };
    onUpdateNight(fresh);
    setViewerId(players[0].id);
    setDrafts({});
    setSetupOpen(false);
    onToast(`Started "${fresh.title}"! Phase 1: Propose bets for your friends.`);
  };

  const handleSubmitProposal = (subjectId: string) => {
    const draft = drafts[subjectId];
    if (!draft || !draft.question.trim()) return;
    const nextProposals = night.proposals.filter(
      (p) => !(p.subjectPlayerId === subjectId && p.authorPlayerId === viewer.id)
    );
    nextProposals.push({
      id: `prop-${Date.now()}-${subjectId}`,
      subjectPlayerId: subjectId,
      authorPlayerId: viewer.id,
      question: draft.question.trim(),
      lineDetail: draft.lineDetail.trim() || 'Resolved by majority vote of the crew',
      category: draft.category,
      voterIds: [],
    });
    onUpdateNight({ ...night, proposals: nextProposals });
    onToast(`Proposal locked in!`);
  };

  const handleAutoFillProposals = () => {
    const updated = [...night.proposals];
    night.players.forEach((subject, sIdx) => {
      night.players.forEach((author, aIdx) => {
        if (subject.id === author.id) return;
        const exists = updated.some(
          (p) => p.subjectPlayerId === subject.id && p.authorPlayerId === author.id
        );
        if (!exists) {
          const idea = PROPOSAL_IDEAS[(sIdx * 2 + aIdx) % PROPOSAL_IDEAS.length];
          updated.push({
            id: `prop-auto-${subject.id}-${author.id}`,
            subjectPlayerId: subject.id,
            authorPlayerId: author.id,
            question: idea.question.replace('{name}', subject.name),
            lineDetail: idea.lineDetail,
            category: idea.category,
            voterIds: [],
          });
        }
      });
    });
    onUpdateNight({ ...night, proposals: updated });
    onToast('All friends submitted their secret proposals! Ready for voting.');
  };

  const handleToggleProposalVote = (proposalId: string, subjectId: string) => {
    // 1 vote per viewer per subject
    const updated = night.proposals.map((p) => {
      if (p.subjectPlayerId !== subjectId) return p;
      const withoutMe = p.voterIds.filter((id) => id !== viewer.id);
      if (p.id === proposalId && !p.voterIds.includes(viewer.id)) {
        return { ...p, voterIds: [...withoutMe, viewer.id] };
      }
      return { ...p, voterIds: withoutMe };
    });
    onUpdateNight({ ...night, proposals: updated });
  };

  const handleEnactMarkets = () => {
    const enacted: PalshiMarket[] = [];
    const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    night.players.forEach((subject, idx) => {
      const candidates = night.proposals
        .filter((p) => p.subjectPlayerId === subject.id)
        .sort((a, b) => b.voterIds.length - a.voterIds.length);
      const winner = candidates[0];
      const fallback = PROPOSAL_IDEAS[idx % PROPOSAL_IDEAS.length];
      const question = winner ? winner.question : fallback.question.replace('{name}', subject.name);
      const lineDetail = winner ? winner.lineDetail : fallback.lineDetail;
      const category = winner ? winner.category : fallback.category;

      const tickerPrefix = subject.name.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
      enacted.push({
        id: `mkt-${subject.id}`,
        subjectPlayerId: subject.id,
        ticker: `${tickerPrefix}-${category.slice(0, 3).toUpperCase()}`,
        question,
        lineDetail,
        category,
        liquidityB: wagerMeta.startingBankroll * 0.65,
        qYes: 0,
        qNo: 0,
        volume: 0,
        history: [{ ts: nowTime, probYes: 0.5, label: 'Open' }],
        positions: {},
        resolutionVotes: {},
        resolvedOutcome: null,
      });
    });

    onUpdateNight({
      ...night,
      phase: 'live',
      markets: enacted,
      trades: [],
    });
    onToast(`Enacted ${enacted.length} markets (1 per friend). Trading floor is LIVE!`);
  };

  const handleExecuteBuy = (marketId: string, side: 'YES' | 'NO', stake: number) => {
    const m = night.markets.find((x) => x.id === marketId);
    if (!m || night.phase !== 'live' || m.locked || m.resolvedOutcome || m.subjectPlayerId === viewer.id) return;
    if (stake <= 0 || stake > viewer.balance + 1e-6) return;
    if (liveRoomCode) {
      void submitPalshiTrade(liveRoomCode, {
        marketId,
        playerId: livePlayerId,
        side,
        amount: stake,
        createdAt: Date.now(),
      }).then(() => {
        onToast(`${viewer.name} bet ${formatWager(stake, night.wagerMode)} on ${side}.`);
      }).catch((error) => onToast(serializePalshiRoomError(error)));
      return;
    }

    const shares = sharesForStake(m.qYes, m.qNo, m.liquidityB, side, stake);
    const nextQYes = side === 'YES' ? m.qYes + shares : m.qYes;
    const nextQNo = side === 'NO' ? m.qNo + shares : m.qNo;
    const probAfter = lmsrProbYes(nextQYes, nextQNo, m.liquidityB);
    const ts = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    const prevPos = m.positions[viewer.id] ?? { yesShares: 0, noShares: 0, yesStake: 0, noStake: 0, netSpent: 0 };
    const prevTotal = prevPos.yesShares + prevPos.noShares;
    const prevYesStake =
      prevPos.yesStake !== undefined
        ? prevPos.yesStake
        : prevTotal > 0
          ? prevPos.netSpent * (prevPos.yesShares / prevTotal)
          : 0;
    const prevNoStake =
      prevPos.noStake !== undefined
        ? prevPos.noStake
        : prevTotal > 0
          ? prevPos.netSpent * (prevPos.noShares / prevTotal)
          : 0;
    const nextPos = {
      yesShares: prevPos.yesShares + (side === 'YES' ? shares : 0),
      noShares: prevPos.noShares + (side === 'NO' ? shares : 0),
      yesStake: Math.round((prevYesStake + (side === 'YES' ? stake : 0)) * 100) / 100,
      noStake: Math.round((prevNoStake + (side === 'NO' ? stake : 0)) * 100) / 100,
      netSpent: Math.round((prevPos.netSpent + stake) * 100) / 100,
    };

    const nextMarkets = night.markets.map((x) =>
      x.id === marketId
        ? {
            ...x,
            qYes: nextQYes,
            qNo: nextQNo,
            volume: Math.round((x.volume + stake) * 10) / 10,
            history: [...x.history, { ts, probYes: probAfter }],
            positions: { ...x.positions, [viewer.id]: nextPos },
          }
        : x
    );

    const nextPlayers = night.players.map((p) =>
      p.id === viewer.id
        ? { ...p, balance: Math.max(0, Math.round((p.balance - stake) * 100) / 100) }
        : p
    );

    const trade = {
      id: `tr-${Date.now()}`,
      marketId,
      playerId: viewer.id,
      action: 'buy' as const,
      side,
      shares,
      cost: stake,
      avgPrice: stake / shares,
      probAfter,
      timestamp: ts,
    };

    onUpdateNight({
      ...night,
      markets: nextMarkets,
      players: nextPlayers,
      trades: [trade, ...night.trades],
    });
    onToast(
      `${viewer.name} bet ${formatWager(stake, night.wagerMode)} on ${side} · YES now ${probToCents(probAfter)}%`
    );
  };

  const handleToggleLock = (marketId: string) => {
    const m = night.markets.find((x) => x.id === marketId);
    if (!m || m.resolvedOutcome || m.subjectPlayerId === viewer.id) return;
    if (liveRoomCode) {
      void togglePalshiSettlementLock(liveRoomCode, marketId)
        .catch((error) => onToast(serializePalshiRoomError(error)));
      return;
    }
    const nextLocked = !m.locked;
    onUpdateNight({
      ...night,
      markets: night.markets.map((x) => (x.id === marketId ? { ...x, locked: nextLocked } : x)),
    });
    onToast(
      nextLocked
        ? `Locked ${m.ticker}: no new bets allowed while resolving.`
        : `Re-opened betting on ${m.ticker}.`
    );
  };

  const handleVoteResolve = (marketId: string, outcome: 'YES' | 'NO') => {
    const m = night.markets.find((x) => x.id === marketId);
    if (!m || m.resolvedOutcome || m.subjectPlayerId === viewer.id) return;
    if (liveRoomCode) {
      void submitPalshiSettlementVote(liveRoomCode, marketId, livePlayerId, outcome, quorum)
        .then(() => onToast(`${m.ticker} locked · ${viewer.name} voted ${outcome}.`))
        .catch((error) => onToast(serializePalshiRoomError(error)));
      return;
    }

    const nextVotes = { ...m.resolutionVotes, [viewer.id]: outcome };
    const yesVotes = Object.values(nextVotes).filter((v) => v === 'YES').length;
    const noVotes = Object.values(nextVotes).filter((v) => v === 'NO').length;

    let settled: 'YES' | 'NO' | null = null;
    if (yesVotes >= quorum) settled = 'YES';
    else if (noVotes >= quorum) settled = 'NO';

    let nextPlayers = night.players;
    if (settled) {
      const payouts = computeParimutuelPayouts(m.positions, settled);
      nextPlayers = night.players.map((pl) => {
        const payout = payouts[pl.id] || 0;
        if (payout <= 0) return pl;
        return {
          ...pl,
          balance: Math.round((pl.balance + payout) * 100) / 100,
        };
      });
    }

    const nextMarkets = night.markets.map((x) =>
      x.id === marketId
        ? {
            ...x,
            locked: true,
            resolutionVotes: nextVotes,
            resolvedOutcome: settled,
            resolvedAt: settled
              ? new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
              : undefined,
          }
        : x
    );

    const allSettled = nextMarkets.every((x) => x.resolvedOutcome !== null);

    onUpdateNight({
      ...night,
      phase: allSettled ? 'closed' : night.phase,
      markets: nextMarkets,
      players: nextPlayers,
    });

    if (settled) {
      onToast(`Settled ${m.ticker} ${settled}! Pot split among ${settled} winners.`);
    } else {
      const count = outcome === 'YES' ? yesVotes : noVotes;
      onToast(
        `${m.ticker} locked · ${viewer.name} voted ${outcome} (${count}/${quorum} to settle)`
      );
    }
  };

  const activeTradeMarket = tradeTarget
    ? night.markets.find((m) => m.id === tradeTarget.marketId) || null
    : null;

  return (
    <div className="palshi-shell fade-in">
      {/* Kalshi-inspired Topbar */}
      <header className="palshi-topbar">
        <div className="wrap game-nav-bar">
          <button
            type="button"
            className="game-back-circle"
            aria-label="Back to Sidequest Home"
            onClick={onBackHome}
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
          </button>

          <div className="game-nav-center">
            <span className="palshi-mark">
              <TrendingUp size={15} strokeWidth={2.8} />
            </span>
            <span className="game-nav-title palshi-nav-title">Palshi</span>
          </div>

          <span className="lobby-topbar-spacer" aria-hidden="true" />
        </div>
      </header>

      {/* Night Hero Banner */}
      <section className="palshi-hero">
        <div className="wrap palshi-hero-inner">
          <div style={{ width: '100%' }}>
            <div className="palshi-badges">
              <span className="k-live-pill">
                <span className="k-dot" />
                <span>
            {liveSnapshot?.room.stage === 'write'
              ? 'WRITE QUESTIONS'
              : liveSnapshot?.room.stage === 'reveal'
                ? 'REVEAL ROUND'
                : night.phase === 'propose'
                  ? 'PHASE 1: PROPOSALS'
                  : night.phase === 'vote'
                    ? 'PHASE 2: VOTING'
                    : night.phase === 'live'
                      ? 'LIVE FLOOR'
                      : 'REVEALED'}
                </span>
              </span>
              <span className="k-wager-pill mono">{wagerMeta.label}</span>
              <span className="k-rule-pill">
                {isRevealed ? (
                  <>
                    <Unlock size={12} /> Vaults open
                  </>
                ) : (
                  <>
                    <Lock size={12} /> {viewer.name}&apos;s bet hidden
                  </>
                )}
              </span>
            </div>
            <h1>{night.title}</h1>
            <p className="palshi-sub">
              {night.location} · {night.players.length} pals · {quorum} votes to settle
            </p>

            {/* Clean inline Viewing As switcher */}
            <div className="palshi-viewer-row">
              <div className="palshi-viewer-picker">
                <button
                  type="button"
                  className={`palshi-viewer-trigger ${viewerMenuOpen ? 'is-open' : ''}`}
                  onClick={() => setViewerMenuOpen((o) => !o)}
                  aria-expanded={viewerMenuOpen}
                  disabled={Boolean(liveRoomCode)}
                >
                  <span className="palshi-viewer-prefix">Viewing as</span>
                  <span className="avatar-dot" style={{ background: viewer.color }}>
                    {viewer.initials}
                  </span>
                  <strong>{viewer.name}</strong>
                  {!liveRoomCode && <ChevronDown size={14} strokeWidth={2.4} />}
                </button>

                {viewerMenuOpen && !liveRoomCode && (
                  <div className="palshi-viewer-popover" role="menu">
                    {night.players.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        role="menuitem"
                        className={`palshi-viewer-opt ${pl.id === viewer.id ? 'active' : ''}`}
                        onClick={() => {
                          setViewerId(pl.id);
                          setViewerMenuOpen(false);
                        }}
                        data-testid={`switch-player-${pl.name.toLowerCase()}`}
                      >
                        <span className="avatar-dot" style={{ background: pl.color }}>
                          {pl.initials}
                        </span>
                        <span className="palshi-viewer-opt-name">{pl.name}</span>
                        <span className="palshi-viewer-opt-bal mono">
                          {formatWager(pl.balance, night.wagerMode)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span className="palshi-viewer-balance mono">
                {formatWager(viewer.balance, night.wagerMode)}
              </span>
            </div>
          </div>

          <div className="palshi-hero-actions">
            {isRevealed && (
              <button
                type="button"
                className="btn small kalshi-ghost"
                onClick={onBackHome}
              >
                <span>Back to Home</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="wrap palshi-main">
        {liveRoomCode && !liveSnapshot ? (
          <div className="k-box live-wait-card">Connecting to room {liveRoomCode}…</div>
        ) : liveRoomCode && !liveSnapshot?.players.some((player) => player.id === livePlayerId) ? (
          <div className="k-box live-wait-card">
            {livePlayerId ? 'You are not a player in this room.' : 'Sign in to host or join a live room'}
          </div>
        ) : liveSnapshot?.room.stage === 'lobby' ? (
          <section className="live-palshi-round page-enter">
            <div className="live-round-head">
              <span className="k-eyebrow mono">ROOM {liveSnapshot.room.code}</span>
              <h1>Waiting for the host</h1>
              <p>Everyone’s here? The host can start writing questions.</p>
            </div>
            <div className="live-lobby-players">
              {liveSnapshot.players.map((player) => (
                <span key={player.id} title={player.name}>{player.name}</span>
              ))}
            </div>
          </section>
        ) : liveSnapshot && liveSnapshot.room.stage !== 'play' ? (
          <LivePalshiRound
            code={liveSnapshot.room.code}
            playerId={livePlayerId}
            snapshot={liveSnapshot}
            onToast={onToast}
          />
        ) : (
          <>
        {/* PHASE 1: PROPOSAL ROUND */}
        {night.phase === 'propose' && (
          <section className="phase-section">
            <div className="phase-head">
              <div>
                <span className="k-eyebrow">STEP 1 OF 3</span>
                <h2>Propose 1 Bet For Every Other Friend</h2>
                <p>
                  You&apos;re submitting as <strong>{viewer.name}</strong>. Your friends will
                  secretly propose bets about you too, but you won&apos;t see them!
                </p>
              </div>
              <div className="phase-head-btns">
                <button
                  type="button"
                  className="btn small kalshi-ghost"
                  onClick={handleAutoFillProposals}
                >
                  <Sparkles size={14} />
                  <span>Auto-Fill Remaining Crew</span>
                </button>
                <button
                  type="button"
                  className={`btn small kalshi ${armedAction === 'to-vote' ? 'btn-confirm-armed' : ''}`}
                  onClick={() =>
                    runWithConfirm('to-vote', 'Confirm Voting', () => {
                      onUpdateNight({ ...night, phase: 'vote' });
                      onToast('Moved to Voting Round! Pick the best bet for each friend.');
                    })
                  }
                >
                  <Vote size={14} />
                  <span>
                    {armedAction === 'to-vote'
                      ? 'Confirm Start Voting?'
                      : `Move to Voting (${night.proposals.length} submitted)`}
                  </span>
                </button>
              </div>
            </div>

            <div className="proposal-grid">
              {night.players
                .filter((p) => p.id !== viewer.id)
                .map((subject, idx) => {
                  const existing = night.proposals.find(
                    (pr) => pr.subjectPlayerId === subject.id && pr.authorPlayerId === viewer.id
                  );
                  const draft = drafts[subject.id] ?? {
                    question: existing?.question || '',
                    lineDetail: existing?.lineDetail || '',
                    category: existing?.category || 'Drinks',
                  };
                  const quickIdea = PROPOSAL_IDEAS[idx % PROPOSAL_IDEAS.length];

                  return (
                    <div key={subject.id} className="k-box proposal-card">
                      <div className="proposal-card-head">
                        <div className="subject-row">
                          <span className="avatar-dot lg" style={{ background: subject.color }}>
                            {subject.initials}
                          </span>
                          <div>
                            <strong>Bet on {subject.name}</strong>
                            <span>{subject.name} won&apos;t see this</span>
                          </div>
                        </div>
                        {existing && (
                          <span className="submitted-pill">
                            <CheckCircle2 size={13} /> Submitted
                          </span>
                        )}
                      </div>

                      <input
                        type="text"
                        className="text-input"
                        placeholder={`e.g. Will ${subject.name} have Over 5.5 drinks?`}
                        value={draft.question}
                        onChange={(e) =>
                          setDrafts((d) => ({
                            ...d,
                            [subject.id]: { ...draft, question: e.target.value },
                          }))
                        }
                      />
                      <input
                        type="text"
                        className="text-input small-input"
                        placeholder="Resolution rule / line detail (optional)"
                        value={draft.lineDetail}
                        onChange={(e) =>
                          setDrafts((d) => ({
                            ...d,
                            [subject.id]: { ...draft, lineDetail: e.target.value },
                          }))
                        }
                      />

                      <div className="proposal-card-foot">
                        <button
                          type="button"
                          className="inspire-btn"
                          onClick={() =>
                            setDrafts((d) => ({
                              ...d,
                              [subject.id]: {
                                question: quickIdea.question.replace('{name}', subject.name),
                                lineDetail: quickIdea.lineDetail,
                                category: quickIdea.category,
                              },
                            }))
                          }
                        >
                          <Sparkles size={12} /> Inspire me
                        </button>
                        <button
                          type="button"
                          className="btn small kalshi"
                          onClick={() => handleSubmitProposal(subject.id)}
                          disabled={!draft.question.trim()}
                        >
                          {existing ? 'Update' : 'Submit Bet'}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {/* PHASE 2: VOTING ROUND */}
        {night.phase === 'vote' && (
          <section className="phase-section">
            <div className="phase-head">
              <div>
                <span className="k-eyebrow">STEP 2 OF 3</span>
                <h2>Vote: 1 Enacted Bet Per Friend</h2>
                <p>
                  Tap your favorite bet for each friend below. The top vote-getter becomes
                  tonight&apos;s official Palshi market.
                </p>
              </div>
              <button
                type="button"
                className={`btn kalshi ${armedAction === 'enact' ? 'btn-confirm-armed' : ''}`}
                onClick={() => runWithConfirm('enact', 'Confirm Go Live', handleEnactMarkets)}
              >
                <TrendingUp size={16} />
                <span>
                  {armedAction === 'enact'
                    ? 'Confirm Open Trading Floor?'
                    : 'Enact Winning Slate & Open Floor'}
                </span>
              </button>
            </div>

            <div className="vote-groups">
              {night.players
                .filter((p) => p.id !== viewer.id)
                .map((subject) => {
                  const propsForSub = night.proposals.filter(
                    (pr) => pr.subjectPlayerId === subject.id
                  );
                  return (
                    <div key={subject.id} className="k-box vote-group-card">
                      <div className="subject-row">
                        <span className="avatar-dot lg" style={{ background: subject.color }}>
                          {subject.initials}
                        </span>
                        <div>
                          <strong>Markets for {subject.name}</strong>
                          <span>{propsForSub.length} proposed · pick 1 winner</span>
                        </div>
                      </div>

                      {propsForSub.length === 0 ? (
                        <p className="muted-note">
                          No proposals yet for {subject.name}. A fun default will be enacted if
                          left empty.
                        </p>
                      ) : (
                        <div className="vote-options">
                          {propsForSub.map((pr) => {
                            const voted = pr.voterIds.includes(viewer.id);
                            return (
                              <button
                                key={pr.id}
                                type="button"
                                className={`vote-option-btn ${voted ? 'voted' : ''}`}
                                onClick={() => handleToggleProposalVote(pr.id, subject.id)}
                              >
                                <div>
                                  <strong>{pr.question}</strong>
                                  <span>{pr.lineDetail}</span>
                                </div>
                                <span className="mono vote-count">
                                  {pr.voterIds.length} {pr.voterIds.length === 1 ? 'vote' : 'votes'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {/* PHASE 3 & 4: LIVE EXCHANGE FLOOR & CLOSING BELL */}
        {(night.phase === 'live' || night.phase === 'closed') && (
          <>
            {liveRoomCode && ownMarket && (
              <div className="live-hidden-market">1 market about you is hidden 🤫</div>
            )}
            {/* Floor Sub-tabs */}
            <div className="floor-tabs">
              <button
                type="button"
                className={`floor-tab ${floorTab === 'markets' ? 'active' : ''}`}
                onClick={() => setFloorTab('markets')}
              >
                <TrendingUp size={14} />
                <span>Markets</span>
              </button>
              <button
                type="button"
                className={`floor-tab ${floorTab === 'tape' ? 'active' : ''}`}
                onClick={() => setFloorTab('tape')}
              >
                <Activity size={14} />
                <span>Tape</span>
              </button>
              <button
                type="button"
                className={`floor-tab ${floorTab === 'portfolio' ? 'active' : ''}`}
                onClick={() => setFloorTab('portfolio')}
              >
                <Trophy size={14} />
                <span>Standings</span>
              </button>
            </div>

            {floorTab === 'markets' && (() => {
              const selectedMarket = selectedMarketId
                ? visibleMarkets.find((m) => m.id === selectedMarketId) || null
                : null;
              if (selectedMarket) {
                return (
                  <MarketDetailView
                    night={night}
                    market={selectedMarket}
                    viewer={viewer}
                    quorum={quorum}
                    isRevealed={isRevealed}
                    onBack={() => setSelectedMarketId(null)}
                    onOpenTrade={(marketId, side) => setTradeTarget({ marketId, side })}
                    onVoteResolve={handleVoteResolve}
                    onToggleLock={handleToggleLock}
                  />
                );
              }
              return (
              <div key="panel-markets" className="markets-layout tab-panel-enter">
                {/* Compact Single-Row Classified Vault Strip */}
                {!liveRoomCode && ownMarket && !isRevealed && (
                  <div className="k-box classified-card classified-compact" data-testid="classified-vault">
                    <div className="classified-left">
                      <span className="classified-icon">
                        <Lock size={18} />
                      </span>
                      <div>
                        <span className="classified-eyebrow mono">YOUR SECRET VAULT · LOCKED</span>
                        <h3>Friends are trading on you, {viewer.name}</h3>
                      </div>
                    </div>
                    <div className="classified-stats mono">
                      <div>
                        <span>TRADES</span>
                        <strong>
                          {night.trades.filter((t) => t.marketId === ownMarket.id).length}
                        </strong>
                      </div>
                      <div>
                        <span>VOL</span>
                        <strong>{formatWager(ownMarket.volume, night.wagerMode, true)}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {!liveRoomCode && ownMarket && isRevealed && (
                  <div className="k-box revealed-card">
                    <div className="revealed-head">
                      <span className="revealed-badge mono">
                        <Unlock size={13} /> CLOSING BELL REVEAL · YOUR SECRET MARKET
                      </span>
                      <span className="mono">
                        Final YES Odds:{' '}
                        {probToCents(
                          lmsrProbYes(ownMarket.qYes, ownMarket.qNo, ownMarket.liquidityB)
                        )}
                        %
                      </span>
                    </div>
                    <h3>{ownMarket.question}</h3>
                    <p>{ownMarket.lineDetail}</p>
                  </div>
                )}

                {/* Visible Tradable Markets */}
                <div className="markets-grid">
                  {visibleMarkets.map((market) => {
                    const subject = night.players.find((p) => p.id === market.subjectPlayerId);
                    const probYes = lmsrProbYes(market.qYes, market.qNo, market.liquidityB);
                    const yesCents = probToCents(probYes);
                    const noCents = 100 - yesCents;
                    const openProb = market.history[0]?.probYes ?? 0.5;
                    const delta = Math.round((probYes - openProb) * 100);
                    const myPos = market.positions[viewer.id];
                    const hasPos =
                      myPos && (myPos.yesShares > 0.01 || myPos.noShares > 0.01);

                    const yesVoters = Object.entries(market.resolutionVotes)
                      .filter(([, v]) => v === 'YES')
                      .map(([id]) => night.players.find((p) => p.id === id)?.name || '');
                    const noVoters = Object.entries(market.resolutionVotes)
                      .filter(([, v]) => v === 'NO')
                      .map(([id]) => night.players.find((p) => p.id === id)?.name || '');
                    const myResVote = market.resolutionVotes[viewer.id];
                    const myWinPayout =
                      market.resolvedOutcome && myPos
                        ? market.resolvedOutcome === 'YES'
                          ? myPos.yesShares
                          : myPos.noShares
                        : 0;

                    return (
                      <article
                        key={market.id}
                        className={`k-box market-card market-card-clickable ${market.resolvedOutcome ? 'settled' : ''}`}
                        onClick={() => setSelectedMarketId(market.id)}
                      >
                        <div className="market-card-top">
                          <div className="market-subject-chip">
                            <span
                              className="avatar-dot"
                              style={{ background: subject?.color || '#00c97e' }}
                            >
                              {subject?.initials}
                            </span>
                            <span className="mono ticker">{market.ticker}</span>
                          </div>
                          <span className="mono vol-text">
                            {formatWager(market.volume, night.wagerMode, true)} vol
                          </span>
                        </div>

                        <div className="market-headline-row">
                          <h3 className="market-question">{market.question}</h3>
                          <div className="market-odds-glance">
                            <strong className="mono prob-big">{yesCents}%</strong>
                            <span className={`mono delta-badge ${delta >= 0 ? 'up' : 'down'}`}>
                              {delta >= 0 ? `+${delta}%` : `${delta}%`}
                            </span>
                          </div>
                        </div>

                        <ProbChart history={market.history} />

                        {hasPos && (
                          <div className="my-pos-strip mono">
                            <span>Held:</span>
                            {myPos.yesShares > 0.01 && (
                              <strong className="pos-yes">
                                {myPos.yesShares.toFixed(1)} YES
                              </strong>
                            )}
                            {myPos.noShares > 0.01 && (
                              <strong className="pos-no">{myPos.noShares.toFixed(1)} NO</strong>
                            )}
                          </div>
                        )}

                        {market.resolvedOutcome ? (
                          <div
                            className={`settled-banner ${
                              market.resolvedOutcome === 'YES' ? 'yes' : 'no'
                            }`}
                          >
                            <CheckCircle2 size={16} />
                            <span>
                              Settled <strong>{market.resolvedOutcome}</strong>
                              {myWinPayout > 0.01 && (
                                <>
                                  {' '}
                                  · Won{' '}
                                  <strong className="mono">
                                    +{formatWager(myWinPayout, night.wagerMode)}
                                  </strong>
                                </>
                              )}
                            </span>
                          </div>
                        ) : (
                          <>
                            {isRevealed || market.locked ? (
                              <div className="closed-trading-pill">
                                <Lock size={13} />
                                <span>{isRevealed ? 'Trading Closed' : 'Betting Locked · Vote to Settle'}</span>
                              </div>
                            ) : (
                              <div className="trade-btn-pair" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  className="trade-pill-btn yes"
                                  onClick={() =>
                                    setTradeTarget({ marketId: market.id, side: 'YES' })
                                  }
                                  data-testid={`buy-yes-${market.ticker}`}
                                >
                                  <span>YES</span>
                                  <strong className="mono">{yesCents}¢</strong>
                                </button>
                                <button
                                  type="button"
                                  className="trade-pill-btn no"
                                  onClick={() =>
                                    setTradeTarget({ marketId: market.id, side: 'NO' })
                                  }
                                  data-testid={`buy-no-${market.ticker}`}
                                >
                                  <span>NO</span>
                                  <strong className="mono">{noCents}¢</strong>
                                </button>
                              </div>
                            )}

                            {/* Sleek 1-Line Majority Resolve Bar */}
                            <div className="resolution-inline" onClick={(e) => e.stopPropagation()}>
                              <span className="res-inline-label mono">
                                Settle ({quorum} needed)
                              </span>
                              <div className="res-inline-btns">
                                <button
                                  type="button"
                                  className={`res-mini-btn yes ${myResVote === 'YES' ? 'voted' : ''}`}
                                  onClick={() => handleVoteResolve(market.id, 'YES')}
                                  data-testid={`resolve-yes-${market.ticker}`}
                                >
                                  {myResVote === 'YES' ? '✓ ' : ''}YES {yesVoters.length}/{quorum}
                                </button>
                                <button
                                  type="button"
                                  className={`res-mini-btn no ${myResVote === 'NO' ? 'voted' : ''}`}
                                  onClick={() => handleVoteResolve(market.id, 'NO')}
                                  data-testid={`resolve-no-${market.ticker}`}
                                >
                                  {myResVote === 'NO' ? '✓ ' : ''}NO {noVoters.length}/{quorum}
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
              );
            })()}

            {/* TRADE TAPE TAB */}
            {floorTab === 'tape' && (
              <div key="panel-tape" className="k-box tape-card tab-panel-enter">
                <h3>Live Order Tape</h3>
                <p className="tape-sub">
                  {liveRoomCode
                    ? 'Trades on your own secret market stay hidden from you.'
                    : 'Trades on your own secret market are masked until Closing Bell.'}
                </p>
                <div className="tape-list">
                  {night.trades.map((tr) => {
                    const trader = night.players.find((p) => p.id === tr.playerId);
                    const mkt = night.markets.find((m) => m.id === tr.marketId);
                    const isHidden =
                      mkt?.subjectPlayerId === viewer.id && (liveRoomCode || !isRevealed);
                    return (
                      <div key={tr.id} className="tape-row">
                        <div className="tape-left">
                          <span
                            className="avatar-dot"
                            style={{ background: trader?.color || '#00c97e' }}
                          >
                            {trader?.initials}
                          </span>
                          <div>
                            <strong>
                              {trader?.name}{' '}
                              {isHidden
                                ? 'traded on [CLASSIFIED]'
                                : `${tr.action === 'buy' ? 'bought' : 'sold'} ${tr.side} on ${mkt?.ticker}`}
                            </strong>
                            <span className="tape-meta">
                              {isHidden
                                ? 'Details locked until Closing Bell'
                                : `${tr.shares.toFixed(2)} shares @ ${probToCents(tr.avgPrice)}¢ · YES now ${probToCents(tr.probAfter)}%`}
                            </span>
                          </div>
                        </div>
                        <div className="tape-right mono">
                          <strong>{formatWager(tr.cost, night.wagerMode, true)}</strong>
                          <span>{tr.timestamp}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PORTFOLIO & STANDINGS TAB */}
            {floorTab === 'portfolio' && (
              <div key="panel-portfolio" className="k-box standings-card tab-panel-enter">
                <h3>Night Standings ({wagerMeta.label})</h3>
                <p className="tape-sub">
                  Ranked by total equity (available balance + live mark-to-market open positions).
                </p>
                <div className="standings-list">
                  {standings.map((row, idx) => (
                    <div
                      key={row.player.id}
                      className={`standing-row ${row.player.id === viewer.id ? 'is-me' : ''}`}
                    >
                      <span className="mono standing-rank">#{idx + 1}</span>
                      <span
                        className="avatar-dot lg"
                        style={{ background: row.player.color }}
                      >
                        {row.player.initials}
                      </span>
                      <div className="standing-info">
                        <strong>
                          {row.player.name} {row.player.id === viewer.id ? '(You)' : ''}
                        </strong>
                        <span>
                          Cash: {formatWager(row.player.balance, night.wagerMode, true)} · Open
                          value: {formatWager(row.openValue, night.wagerMode, true)}
                        </span>
                      </div>
                      <div className="standing-equity mono">
                        <strong>{formatWager(row.totalEquity, night.wagerMode, true)}</strong>
                        <span className={row.pnl >= 0 ? 'pnl-up' : 'pnl-down'}>
                          {row.pnl >= 0 ? '+' : ''}
                          {row.pnl.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
          </>
        )}
      </main>

      {/* Trade Drawer */}
      <TradeDrawer
        isOpen={tradeTarget !== null}
        market={activeTradeMarket}
        player={viewer}
        wagerMode={night.wagerMode}
        initialSide={tradeTarget?.side || 'YES'}
        onClose={() => setTradeTarget(null)}
        onExecuteBuy={handleExecuteBuy}
      />

      {/* New Night Setup Modal */}
      {setupOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="setup-title">
          <div className="k-box modal-sheet setup-sheet fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker kalshi-kicker">NEW PALSHI EXCHANGE</span>
                <h3 id="setup-title">Start Tonight&apos;s Market</h3>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setSetupOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleStartNewNight} className="planner-form">
              <div className="field-row-2">
                <div className="field-group">
                  <label htmlFor="night-title">Night Name</label>
                  <input
                    id="night-title"
                    type="text"
                    className="text-input"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="night-loc">Location / Neighborhood</label>
                  <input
                    id="night-loc"
                    type="text"
                    className="text-input"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label>What are you wagering?</label>
                <div className="wager-picker-grid">
                  {(Object.keys(WAGER_MODES) as WagerModeId[]).map((modeId) => {
                    const m = WAGER_MODES[modeId];
                    return (
                      <button
                        key={modeId}
                        type="button"
                        className={`wager-option ${newWagerMode === modeId ? 'selected' : ''}`}
                        onClick={() => setNewWagerMode(modeId)}
                      >
                        <div className="wager-option-top">
                          <span>{m.symbol}</span>
                          <strong>{m.label}</strong>
                        </div>
                        <p>{m.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="roster-input">
                  <Users size={14} /> Friends (comma-separated, min 3)
                </label>
                <input
                  id="roster-input"
                  type="text"
                  className="text-input"
                  value={newRoster}
                  onChange={(e) => setNewRoster(e.target.value)}
                  required
                />
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn kalshi-ghost"
                  onClick={() => setSetupOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn kalshi">
                  Launch Proposal Round
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
