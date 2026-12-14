const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, getTrackPosition } = require('./ludoGame');

test('defines exactly 52 valid outer-track cells', () => {
  assert.equal(BOARD.track.length, 52);
  assert.equal(new Set(BOARD.track.map(([r, c]) => `${r},${c}`)).size, 52);
  assert.ok(BOARD.track.every(BOARD.isCoordinate));
});

test('uses the four traditional starting offsets', () => {
  assert.deepEqual(BOARD.startOffsets, [0, 13, 26, 39]);
  assert.deepEqual(BOARD.colorOrder, ['red', 'green', 'yellow', 'blue']);
  assert.deepEqual(BOARD.colorOrder.map((color) => getTrackPosition(0, 0, color)), [0, 13, 26, 39]);
});

test('each color route begins at its own start and has six home-lane cells', () => {
  BOARD.colorOrder.forEach((color, colorIndex) => {
    const route = BOARD.routeFor(color);
    assert.equal(route.length, BOARD.FINISH_PROGRESS + 1);
    assert.deepEqual(route[0], BOARD.track[BOARD.startOffsets[colorIndex]]);
    assert.deepEqual(route[BOARD.TRACK_LENGTH], BOARD.homeLanes[colorIndex][0]);
    assert.deepEqual(route[BOARD.FINISH_PROGRESS - 2], BOARD.homeLanes[colorIndex][BOARD.LANE_LENGTH - 2]);
    assert.deepEqual(route[BOARD.FINISH_PROGRESS], BOARD.finish);
  });
});

test('safe squares are valid outer-track coordinates', () => {
  assert.equal(BOARD.safeSquares.length, 8);
  BOARD.safeSquares.forEach((index) => assert.ok(Number.isInteger(index) && index >= 0 && index < 52));
});

test('yards and finish contain only valid board coordinates', () => {
  assert.equal(BOARD.yards.length, 4);
  BOARD.yards.flat().forEach((cell) => assert.ok(BOARD.isCoordinate(cell)));
  assert.ok(BOARD.isCoordinate(BOARD.finish));
});

test('each four-token yard is symmetric about the center of its home quadrant', () => {
  const quadrantOrigins = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] };
  for (const [index, color] of BOARD.colorOrder.entries()) {
    const [row, col] = quadrantOrigins[color];
    const yard = BOARD.yards[index];
    assert.deepEqual(yard, [[row + 1, col + 1], [row + 1, col + 4],
      [row + 4, col + 1], [row + 4, col + 4]], color);
    for (const axis of [0, 1]) {
      const localCenter = yard.reduce((sum, cell) => sum + cell[axis] + 0.5 - quadrantOrigins[color][axis], 0) / 4;
      assert.equal(localCenter, 3, color);
    }
  }
});

test('route transitions from outer track into the green home lane', () => {
  assert.deepEqual(BOARD.coordinateFor('green', 51), BOARD.track[(13 + 51) % 52]);
  assert.deepEqual(BOARD.coordinateFor('green', 52), BOARD.homeLanes[1][0]);
  assert.deepEqual(BOARD.coordinateFor('green', 57), BOARD.homeLanes[1][5]);
  assert.deepEqual(BOARD.coordinateFor('green', 'home'), BOARD.finish);
});

test('character identity does not change the selected color route', () => {
  const game = require('./ludoGame').createGame({
    players: 3,
    colors: ['blue', 'red', 'yellow'],
    characters: ['Captain America', 'Black Panther', 'Vision'],
  });
  assert.deepEqual(game.players.map((player) => player.color), ['blue', 'red', 'yellow']);
  assert.deepEqual(game.players.map((player) => BOARD.coordinateFor(player.color, 0)), [
    BOARD.track[39], BOARD.track[0], BOARD.track[26],
  ]);
});
