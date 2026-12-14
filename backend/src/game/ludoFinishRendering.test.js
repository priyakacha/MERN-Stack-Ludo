const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { dirname } = require('node:path');
const { test } = require('node:test');
const { createGame, BOARD } = require('./ludoGame');
const { gameSnapshot, moveCommand } = require('../../../shared/ludoSession.mjs');

test('the renderer keeps every finished token in its own triangle after traversing its full home lane', async (t) => {
  const frontendRequire = createRequire(require.resolve('../../../frontend/package.json'));
  const { createElement } = frontendRequire('react');
  const { renderToStaticMarkup } = frontendRequire('react-dom/server');
  const { createServer } = await import(frontendRequire.resolve('vite'));
  const vite = await createServer({
    root: dirname(frontendRequire.resolve('./package.json')),
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => vite.close());
  const { default: LudoBoard } = await vite.ssrLoadModule('/src/LudoBoard.jsx');

  const colors = ['blue', 'red', 'green', 'yellow'];
  const lanes = [
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  ];
  const game = createGame({
    players: 4, colors, characters: ['Iron Man', 'Black Panther', 'Captain America', 'Vision'],
  });
  game.status = 'playing';
  for (const [id, color] of colors.entries()) {
    game.currentPlayer = id;
    game.players[id].pieces = [BOARD.TRACK_LENGTH - 1, 'home', 'home', 'yard'];
    game.lastRoll = 6;
    assert.deepEqual(moveCommand(game, { playerId: id, pieceIndex: 0 }).movementPath, lanes[id], color);
    assert.deepEqual(gameSnapshot(game).players[id].pieceCoordinates[0], lanes[id].at(-1));

    game.lastRoll = 1;
    assert.deepEqual(moveCommand(game, { playerId: id, pieceIndex: 0 }).movementPath, [[7, 7]], color);
    assert.equal(game.players[id].pieces[0], 'home');
  }
  // A fresh snapshot follows the same rendering path as a restored or offline game.
  const snapshot = gameSnapshot(game);
  const html = renderToStaticMarkup(createElement(LudoBoard, { game: snapshot, validPieces: [0, 1, 2] }));
  const [yardMarkup, finishMarkup] = html.split('<div class="board-finish">');
  assert.doesNotMatch(yardMarkup, /is-finished/);
  const groups = finishMarkup.split('class="board-finish-tokens finish-').slice(1);
  for (const [id, color] of colors.entries()) {
    const group = groups.find((entry) => entry.startsWith(color + '"'));
    assert.ok(group, color);
    const tokens = [...group.matchAll(new RegExp(`<button[^>]*${color}-piece is-finished[^>]*>`, 'g'))];
    assert.equal(tokens.length, 3, color);
    for (const [index, [token]] of tokens.entries()) {
      assert.match(token, / disabled/);
      assert.ok(token.includes(`data-player="${id}" data-piece="${index}"`));
    }
    assert.match(yardMarkup, new RegExp(`data-player="${id}" data-piece="3"`));
  }
});
