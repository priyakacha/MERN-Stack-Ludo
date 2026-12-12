const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, createGame, movePiece } = require('./ludoGame');

const turnColors = ['blue', 'red', 'green', 'yellow'];

function setup(color, roll) {
  const game = createGame({
    players: 4,
    colors: ['green', 'yellow', 'red', 'blue'],
    characters: ['Captain America', 'Vision', 'Black Panther', 'Iron Man'],
  });
  const player = game.players.find((entry) => entry.color === color);
  game.currentPlayer = player.id;
  game.status = 'playing';
  game.lastRoll = roll;
  return { game, player, opponents: game.players.filter((entry) => entry.id !== player.id) };
}

function progressAt(color, coordinate) {
  const progress = BOARD.routeFor(color).slice(0, BOARD.TRACK_LENGTH)
    .findIndex(([row, col]) => row === coordinate[0] && col === coordinate[1]);
  assert.notEqual(progress, -1);
  return progress;
}

for (const [index, color] of turnColors.entries()) {
  test(`${color} captures an opponent at the same board coordinate and passes the turn`, () => {
    const { game, player, opponents: [opponent] } = setup(color, 1);
    player.pieces[0] = 0;
    const target = BOARD.trackCoordinate(color, 1);
    opponent.pieces[2] = progressAt(opponent.color, target);
    assert.notEqual(opponent.pieces[2], 1);
    const identity = { id: opponent.id, color: opponent.color, name: opponent.name };
    movePiece(game, player.id, 0);
    assert.deepEqual(BOARD.trackCoordinate(color, player.pieces[0]), target);
    assert.deepEqual(opponent, { ...identity, type: 'human', rank: null, pieces: Array(4).fill('yard') });
    assert.equal(game.players[game.currentPlayer].color, turnColors[(index + 1) % turnColors.length]);
  });
}

test('every designated safe coordinate protects stacked opposing tokens', () => {
  for (const safeIndex of BOARD.safeSquares) {
    const target = BOARD.track[safeIndex];
    const color = turnColors.find((entry) => progressAt(entry, target) > 0);
    const { game, player, opponents } = setup(color, 1);
    player.pieces[0] = progressAt(color, target) - 1;
    for (const opponent of opponents) opponent.pieces.fill(progressAt(opponent.color, target), 0, 2);
    const before = opponents.map((opponent) => [...opponent.pieces]);
    movePiece(game, player.id, 0);
    assert.deepEqual(opponents.map((opponent) => opponent.pieces), before);
  }
});

test('a six captures all opponents in an unsafe stack and preserves friendly tokens', () => {
  const { game, player, opponents } = setup('blue', 6);
  player.pieces = [0, 6, 'yard', 'yard'];
  const target = BOARD.trackCoordinate(player.color, 6);
  for (const opponent of opponents) {
    const progress = progressAt(opponent.color, target);
    opponent.pieces = [progress, progress, 'home', (progress + 1) % BOARD.TRACK_LENGTH];
  }
  movePiece(game, player.id, 0);
  assert.deepEqual(player.pieces, [6, 6, 'yard', 'yard']);
  for (const opponent of opponents) {
    assert.deepEqual(opponent.pieces, ['yard', 'yard', 'home', (progressAt(opponent.color, target) + 1) % BOARD.TRACK_LENGTH]);
  }
  assert.equal(game.currentPlayer, player.id);
  assert.equal(game.lastRoll, null);
});
