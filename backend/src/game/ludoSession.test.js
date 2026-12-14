const assert = require('node:assert/strict');
const { test } = require('node:test');
const { BOARD, createGame } = require('./ludoGame');
const { BotActionConflict, gameSnapshot, moveCommand, rollCommand } = require('../../../shared/ludoSession.mjs');

const players = { colors: ['blue', 'red'], characters: ['Iron Man', 'Black Panther'] };

test('session snapshots restore legacy revisions and human rolls preserve paths and displayed dice', (t) => {
  const game = createGame(players);
  delete game.revision;
  const initial = gameSnapshot(game);
  assert.equal(initial.revision, 0);
  assert.equal(game.revision, undefined);
  assert.deepEqual(initial.players[0].pieceCoordinates, BOARD.yards[BOARD.colorIndex('blue')]);
  assert.equal(game.players[0].pieceCoordinates, undefined);

  const random = t.mock.method(Math, 'random', () => 0.99);
  assert.deepEqual(rollCommand(game), { value: 6, validMoves: [0, 1, 2, 3], thirdSix: false });
  assert.equal(game.displayedRoll, 6);
  assert.equal(game.revision, 1);
  assert.deepEqual(moveCommand(game, { playerId: '0', pieceIndex: '0' }), {
    movementPath: [[13, 6]], movedPieceIndex: 0,
  });
  assert.equal(game.revision, 2);

  random.mock.mockImplementation(() => 0.55);
  assert.deepEqual(rollCommand(game), { value: 4, validMoves: [0], thirdSix: false });
  assert.deepEqual(moveCommand(game, { playerId: 0, pieceIndex: 0 }), {
    movementPath: [[12, 6], [11, 6], [10, 6], [9, 6]], movedPieceIndex: 0,
  });
  const snapshot = gameSnapshot(game);
  assert.equal(snapshot.revision, 4);
  assert.equal(snapshot.displayedRoll, 4);
  assert.equal(snapshot.lastRoll, null);
  assert.equal(snapshot.currentPlayer, 1);
  assert.deepEqual(snapshot.validMoves, []);
  assert.deepEqual(snapshot.players[0].pieceCoordinates[0], [9, 6]);
});

test('session rejects duplicate, stale and unversioned bot actions without mutation', (t) => {
  const game = createGame({ ...players, playerTypes: ['bot', 'human'] });
  t.mock.method(Math, 'random', () => 0.99);
  const conflict = { name: 'Error', message: 'The turn changed or is controlled by a bot' };
  const initial = structuredClone(game);
  assert.throws(() => rollCommand(game), BotActionConflict);
  assert.throws(() => rollCommand(game, { botRevision: '0' }), conflict);
  assert.deepEqual(game, initial);
  rollCommand(game, { botRevision: 0 });
  const pending = structuredClone(game);
  assert.throws(() => rollCommand(game, { botRevision: 0 }), BotActionConflict);
  assert.throws(() => moveCommand(game, { botRevision: 0 }), BotActionConflict);
  assert.deepEqual(game, pending);

  const result = moveCommand(game, { botRevision: 1, playerId: 1, pieceIndex: -1 });
  assert.deepEqual(result, { movementPath: [[13, 6]], movedPieceIndex: 3 });
  assert.equal(game.players[0].pieces[3], 0);
  assert.equal(game.revision, 2);
  const moved = structuredClone(game);
  assert.throws(() => moveCommand(game, { botRevision: 1 }), BotActionConflict);
  assert.deepEqual(game, moved);
});

test('session includes the final cell in the move path and preserves the completed snapshot', () => {
  const game = createGame(players);
  game.status = 'playing';
  game.lastRoll = 4;
  game.players[0].pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 4];

  assert.deepEqual(moveCommand(game, { playerId: 0, pieceIndex: 3 }), {
    movementPath: [[10, 7], [9, 7], [8, 7], [7, 7]], movedPieceIndex: 3,
  });
  const completed = gameSnapshot(game);
  assert.equal(completed.status, 'finished');
  assert.equal(completed.displayedRoll, 4);
  assert.equal(completed.revision, 1);
  assert.deepEqual(completed.rankings, [0, 1]);
  assert.deepEqual(completed.validMoves, []);
  assert.equal(completed.players[0].pieces[3], 'home');
  assert.throws(() => rollCommand(game), /Game is finished/);
  assert.deepEqual(gameSnapshot(game), completed);
});
