import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAdvanceEstimate,
  canAdvanceVote,
  chooseWinningQuestion,
  getWriteProgress,
  replayPalshiTrades,
} from './liveLogic.ts';

const players = [
  { id: 'a', name: 'Alex' },
  { id: 'b', name: 'Blair' },
  { id: 'c', name: 'Casey' },
];
const questions = [
  { id: 'q1', aboutId: 'a', byId: 'b', text: 'Question one', createdAt: 1 },
  { id: 'q2', aboutId: 'a', byId: 'c', text: 'Question two', createdAt: 2 },
];

test('winner selection handles a clear winner, ties, and zero votes', () => {
  assert.equal(
    chooseWinningQuestion(questions, [{ subjectId: 'a', voterId: 'b', questionId: 'q2' }], () => 0)?.id,
    'q2'
  );
  assert.equal(
    chooseWinningQuestion(questions, [
      { subjectId: 'a', voterId: 'b', questionId: 'q1' },
      { subjectId: 'a', voterId: 'c', questionId: 'q2' },
    ], () => 0.99)?.id,
    'q2'
  );
  assert.equal(chooseWinningQuestion(questions, [], () => 0)?.id, 'q1');
  assert.equal(chooseWinningQuestion([], []), null);
});

test('write progress and phase advancement honor completion and timers', () => {
  const complete = players.flatMap((about) =>
    players.filter((by) => by.id !== about.id).map((by) => ({
      id: `${about.id}-${by.id}`,
      aboutId: about.id,
      byId: by.id,
      text: 'Q',
      createdAt: 1,
    }))
  );
  assert.deepEqual(getWriteProgress({ players, questions: complete, votes: [], estimates: [] }), {
    submitted: 6,
    total: 6,
    complete: true,
    canStartVoting: true,
  });
  assert.equal(canAdvanceVote(players, 'a', questions, [], 1000, 999), false);
  assert.equal(canAdvanceVote(players, 'a', questions, [
    { subjectId: 'a', voterId: 'b', questionId: 'q1' },
    { subjectId: 'a', voterId: 'c', questionId: 'q2' },
  ], 1000, 999), true);
  assert.equal(canAdvanceVote(players, 'a', [questions[0]], [], 1000, 999), false);
  assert.equal(canAdvanceVote(players, 'a', [questions[0]], [], 1000, 1000), true);
  assert.equal(canAdvanceVote(players, 'a', [], [], 1000, 999), true);
  assert.equal(canAdvanceEstimate(players, 'a', [{ subjectId: 'a', voterId: 'b', text: 'guess' }], 1000, 999), false);
  assert.equal(canAdvanceEstimate(players, 'a', [
    { subjectId: 'a', voterId: 'b', text: 'guess' },
    { subjectId: 'a', voterId: 'c', text: 'guess' },
  ], 1000, 999), true);
});

test('trade replay derives LMSR prices, positions, and available balances', () => {
  const replayed = replayPalshiTrades({
    players: [{ id: 'a', name: 'Alex' }, { id: 'b', name: 'Blair' }],
    markets: [{
      id: 'market-a',
      subjectId: 'a',
      questionId: 'q',
      sourceText: 'Will Alex dance?',
      title: 'Will Alex dance?',
      ticker: 'ALE-DAN',
      yesProb: 0.5,
      createdAt: 1,
    }],
    trades: [
      { id: 'trade-2', marketId: 'market-a', playerId: 'b', side: 'NO', amount: 1, createdAt: 20 },
      { id: 'trade-1', marketId: 'market-a', playerId: 'b', side: 'YES', amount: 2, createdAt: 10 },
    ],
    settles: [],
    wagerMode: 'drinks',
  });
  assert.equal(replayed.players.find((player) => player.id === 'b')?.balance, 9);
  assert.equal(replayed.markets[0].positions.b.yesStake, 2);
  assert.equal(replayed.markets[0].positions.b.noStake, 1);
  assert.equal(replayed.trades.length, 2);
  assert.equal(replayed.trades[0].id, 'trade-2');
  assert.ok(replayed.markets[0].qYes > 0);
  assert.ok(replayed.markets[0].qNo > 0);
  assert.ok(replayed.markets[0].history.at(-1).probYes > 0.5);
});
