const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, createGame, getValidMoves, movePiece } = require('./ludoGame');

function gameWithRoll(roll) {
  const game = createGame({ players: 2, colors: ['red', 'green'], characters: ['Iron Man', 'Captain America'] });
  game.status = 'playing';
  game.lastRoll = roll;
  return game;
}

for (const [colors, expectedIds] of [
  [['green', 'yellow'], [0, 1]],
  [['green', 'blue', 'red'], [1, 2, 0]],
  [['yellow', 'green', 'blue', 'red'], [2, 3, 1, 0]],
]) {
  test(`${colors.length} active players cycle by color and keep their turn on a six`, () => {
    const game = createGame({ players: colors.length, colors });
    game.status = 'playing';
    for (const [index, playerId] of expectedIds.entries()) {
      assert.equal(game.currentPlayer, playerId);
      game.lastRoll = 6;
      movePiece(game, playerId, 0);
      assert.equal(game.currentPlayer, playerId);
      game.lastRoll = 1;
      movePiece(game, playerId, 0);
      assert.equal(game.currentPlayer, expectedIds[(index + 1) % expectedIds.length]);
    }
  });
}

test('a six makes a yard token legal and moves it to relative position zero', () => {
  const game = gameWithRoll(6);
  assert.deepEqual(getValidMoves(game, 0), [0, 1, 2, 3]);
  movePiece(game, 0, 0);
  assert.equal(game.players[0].pieces[0], 0);
  assert.equal(game.currentPlayer, 0);
});

test('an existing track token moves exactly the next rolled number', () => {
  const game = gameWithRoll(6);
  movePiece(game, 0, 0);
  game.lastRoll = 4;
  assert.deepEqual(getValidMoves(game, 0), [0]);
  movePiece(game, 0, 0);
  assert.equal(game.players[0].pieces[0], 4);
  assert.equal(game.currentPlayer, 1);
});

test('illegal selections are rejected without changing the piece', () => {
  const game = gameWithRoll(5);
  assert.deepEqual(getValidMoves(game, 0), []);
  assert.throws(() => movePiece(game, 0, 0), /6 is required/);
  assert.equal(game.players[0].pieces[0], 'yard');
});

test('a token can reach the exact finish and cannot overshoot it', () => {
  const game = gameWithRoll(6);
  game.players[0].pieces[0] = BOARD.FINISH_PROGRESS - 6;
  game.players[0].pieces[1] = 'home';
  game.players[0].pieces[2] = 'home';
  game.players[0].pieces[3] = 'home';
  assert.deepEqual(getValidMoves(game, 0), [0]);
  movePiece(game, 0, 0);
  assert.equal(game.players[0].pieces[0], 'home');
  game.lastRoll = 1;
  game.players[0].pieces[1] = BOARD.FINISH_PROGRESS;
  assert.deepEqual(getValidMoves(game, 0), []);
});
