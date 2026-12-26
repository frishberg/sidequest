import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateFoodStandings,
  calculateGolfTotals,
  calculateSushiTotals,
  cleanFirestoreData,
  generateLiveRoomCode,
  isValidRoomCode,
  mergeSushiCounts,
  roomGameState,
} from './liveRoomLogic.ts';

test('room codes use the unambiguous alphabet and supported lengths', () => {
  const code = generateLiveRoomCode(() => 0);
  assert.equal(code.length, 5);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(isValidRoomCode('A0BC'), false);
  assert.equal(isValidRoomCode('ABCI'), false);
  assert.equal(isValidRoomCode('ABC'), false);
  assert.equal(isValidRoomCode('ABCDEF'), false);
});

test('serializable room config removes functions and undefined values', () => {
  assert.deepEqual(cleanFirestoreData({
    keep: 'value',
    skip: undefined,
    callback: () => undefined,
    nested: { keep: true, skip: undefined },
  }), { keep: 'value', nested: { keep: true } });
});

test('room game-state mapping selects the game-specific shared value', () => {
  assert.deepEqual(roomGameState({ game: 'food', state: { crawl: { id: 'c' } } }), { id: 'c' });
  assert.deepEqual(roomGameState({ game: 'golf', state: { course: { id: 'g' } } }), { id: 'g' });
  assert.deepEqual(roomGameState({ game: 'sushi', state: { session: { id: 's' } } }), { id: 's' });
});

test('food standings are sorted from synchronized ratings', () => {
  const crawl = {
    stops: [
      { id: 'a', ratings: { one: { score10: 6 }, two: { score10: 8 } } },
      { id: 'b', ratings: { one: { score10: 9 } } },
      { id: 'c', ratings: {} },
    ],
  };
  assert.deepEqual(calculateFoodStandings(crawl).map(({ stop, average }) => [stop.id, average]), [
    ['b', 9],
    ['a', 7],
  ]);
});

test('golf totals include penalty strokes and score by relative par', () => {
  const course = {
    players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
    holes: [
      { id: 'h1', par: 3, scores: { a: { strokes: 3, penalty: 1 } } },
      { id: 'h2', par: 4, scores: { a: { strokes: 4, penalty: 0 }, b: { strokes: 2, penalty: 0 } } },
    ],
  };
  assert.deepEqual(calculateGolfTotals(course).map(({ player, holesPlayed, totalStrokes, toPar }) =>
    [player.id, holesPlayed, totalStrokes, toPar]), [
    ['b', 1, 2, -2],
    ['a', 2, 8, 1],
  ]);
});

test('sushi totals aggregate and rank synced counts', () => {
  const totals = calculateSushiTotals({
    players: [{ id: 'a', count: 4 }, { id: 'b', count: 7 }],
  });
  assert.equal(totals.total, 11);
  assert.deepEqual(totals.players.map((player) => player.id), ['b', 'a']);
});

test('missing sushi count documents default to zero', () => {
  const session = mergeSushiCounts(
    { players: [{ id: 'a', count: 4 }, { id: 'b', count: 6 }] },
    [{ id: 'a', data: { pieces: 2 } }]
  );
  assert.deepEqual(session.players.map(({ id, count }) => [id, count]), [
    ['a', 2],
    ['b', 0],
  ]);
});
