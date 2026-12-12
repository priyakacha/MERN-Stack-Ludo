const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, createGame, movePiece, rollDice } = require('./ludoGame');

function setup(t, values) {
  const game = createGame({ players: 3, colors: ['yellow', 'blue', 'red'] });
  t.mock.method(Math, 'random', () => {
    const value = values.shift();
    assert.ok(value >= 1 && value <= 6, 'unexpected dice generation');
    return (value - 0.5) / 6;
  });
  return game;
}

test('the first two sixes allow moves and the third cancels only that roll', (t) => {
  const game = setup(t, [6, 6, 6, 6]);
  const blue = game.currentPlayer;
  for (const count of [1, 2]) {
    const result = rollDice(game);
    assert.equal(result.value, 6);
    assert.deepEqual(result.validMoves, [0, 1, 2, 3]);
    assert.equal(game.consecutiveSixes, count);
    movePiece(game, blue, 0);
    assert.equal(game.currentPlayer, blue);
    assert.equal(game.lastRoll, null);
    assert.equal(game.players[blue].pieces[0], (count - 1) * 6);
  }

  const before = game.players.map((player) => [...player.pieces]);
  assert.deepEqual(rollDice(game), { value: 6, validMoves: [], thirdSix: true });
  assert.deepEqual(game.players.map((player) => player.pieces), before);
  assert.equal(game.lastRoll, null);
  assert.equal(game.consecutiveSixes, 0);
  assert.equal(game.players[game.currentPlayer].color, 'red');
  assert.throws(() => movePiece(game, game.currentPlayer, 0), /Roll the dice/);
  assert.equal(rollDice(game).thirdSix, false);
  assert.equal(game.consecutiveSixes, 1);
});

test('a pending move blocks rerolls and a non-six resets the counter immediately', (t) => {
  const game = setup(t, [6, 3]);
  const blue = game.currentPlayer;
  rollDice(game);
  assert.throws(() => rollDice(game), /Move a token/);
  assert.equal(game.lastRoll, 6);
  assert.equal(game.consecutiveSixes, 1);
  movePiece(game, blue, 0);
  assert.deepEqual(rollDice(game).validMoves, [0]);
  assert.equal(game.lastRoll, 3);
  assert.equal(game.consecutiveSixes, 0);
  movePiece(game, blue, 0);
  assert.equal(game.players[game.currentPlayer].color, 'red');
});

test('rolls with no legal move pass automatically and clear pending state', (t) => {
  const game = setup(t, [2, 6, 1]);
  assert.deepEqual(rollDice(game).validMoves, []);
  assert.equal(game.players[game.currentPlayer].color, 'red');
  const red = game.players[game.currentPlayer];
  red.pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 1];
  assert.deepEqual(rollDice(game), { value: 6, validMoves: [], thirdSix: false });
  assert.equal(game.lastRoll, null);
  assert.equal(game.consecutiveSixes, 0);
  assert.equal(game.players[game.currentPlayer].color, 'yellow');
  assert.equal(rollDice(game).value, 1);
  assert.equal(game.players[game.currentPlayer].color, 'blue');
});
