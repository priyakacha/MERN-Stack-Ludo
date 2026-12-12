const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const app = require('../server');

test('shuffled character assignments survive releases, movement and a fresh GET', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/games`;
  const assignments = [
    ['Captain America', 'green', [1, 8], [2, 8]],
    ['Vision', 'yellow', [8, 13], [8, 12]],
    ['Black Panther', 'red', [6, 1], [6, 2]],
    ['Iron Man', 'blue', [13, 6], [12, 6]],
  ];
  let random = 0.99;
  t.mock.method(Math, 'random', () => random);
  async function request(path, body) {
    const response = await fetch(base + path, body === undefined ? undefined : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.ok(response.ok, JSON.stringify(data));
    return data;
  }
  const initial = await request('', {
    players: 4,
    characters: assignments.map(([name]) => name),
    colors: assignments.map(([, color]) => color),
  });
  const path = '/' + initial.id;
  const frontendRequire = createRequire(require.resolve('../../../frontend/package.json'));
  const { createElement } = frontendRequire('react');
  const { renderToStaticMarkup } = frontendRequire('react-dom/server');
  const { createServer } = await import(frontendRequire.resolve('vite'));
  const vite = await createServer({
    root: require('node:path').dirname(frontendRequire.resolve('./package.json')),
    server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => vite.close());
  const { default: Board } = await vite.ssrLoadModule('/src/LudoBoard.jsx');
  const { default: GameplayScreen } = await vite.ssrLoadModule('/src/GameplayScreen.jsx');
  for (const count of [2, 3, 4]) {
    const gameplay = renderToStaticMarkup(createElement(GameplayScreen, {
      game: { ...initial, players: initial.players.slice(4 - count) },
      validPieces: [0],
      displayedRoll: count + 2,
    }));
    assert.equal([...gameplay.matchAll(/<article class="table-player/g)].length, count);
    assert.equal([...gameplay.matchAll(/class="die-pip"/g)].length, count + 2);
    assert.match(gameplay, /Iron Man’s Turn/);
    assert.match(gameplay, /aria-label="Sound effects"/);
    assert.match(gameplay, /aria-label="Music"/);
    assert.match(gameplay, /aria-label="Settings"/);
    assert.doesNotMatch(gameplay, /OFFLINE LUDO|Game Board|>Bot</);
  }
  function checkRenderedCoordinates(snapshot) {
    const html = renderToStaticMarkup(createElement(Board, { game: snapshot }));
    const cells = new Map(Array.from(html.matchAll(/data-cell="([^"]+)">([\s\S]*?)(?=data-cell="|$)/g),
      ([, cell, contents]) => [cell, contents]));
    for (const player of snapshot.players) {
      player.pieceCoordinates.forEach((coordinate, index) => {
        assert.ok(cells.get(coordinate.join(',')).includes(`data-player="${player.id}" data-piece="${index}"`));
      });
    }
  }
  checkRenderedCoordinates(initial);
  const boardMarkup = renderToStaticMarkup(createElement(Board, { game: initial }));
  assert.equal([...boardMarkup.matchAll(/data-cell=/g)].length, 225);
  assert.equal([...boardMarkup.matchAll(/class="board-yard-well"/g)].length, 16);
  assert.equal([...boardMarkup.matchAll(/class="board-safe-star"/g)].length, 8);
  assert.equal([...boardMarkup.matchAll(/class="board-finish"/g)].length, 1);
  for (const [, color, start] of assignments) {
    assert.ok(boardMarkup.includes(`class="path-cell ${color}-path" data-cell="${start.join(',')}"`));
  }
  for (const [color, laneCell] of [['red', '7,1'], ['green', '1,7'], ['yellow', '7,13'], ['blue', '13,7']]) {
    assert.ok(boardMarkup.includes(`class="path-cell ${color}-path" data-cell="${laneCell}"`));
  }

  const stacked = structuredClone(initial);
  const active = stacked.players[stacked.currentPlayer];
  active.pieceCoordinates[1] = active.pieceCoordinates[0];
  const clicked = [];
  const board = Board({ game: stacked, validPieces: [1], onPieceClick: (piece) => clicked.push(piece) });
  const cell = board.props.children.props.children.at(-1)
    .find((element) => element.props['data-cell'] === active.pieceCoordinates[0].join(','));
  const buttons = cell.props.children.at(-1).props.children;
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].props.disabled, true);
  assert.equal(buttons[0].props.onClick, undefined);
  assert.equal(buttons[1].props.disabled, false);
  buttons[1].props.onClick();
  assert.deepEqual(clicked, [1]);
  const turnOrder = [3, 2, 0, 1];
  assert.equal(initial.currentPlayer, turnOrder[0]);
  for (const [index, playerId] of turnOrder.entries()) {
    random = 0;
    const skipped = await request(path + '/roll', {});
    assert.deepEqual(skipped.validMoves, []);
    assert.equal(skipped.game.currentPlayer, turnOrder[(index + 1) % turnOrder.length]);
  }
  for (const playerId of turnOrder) {
    const [, , start, next] = assignments[playerId];
    random = 0.99;
    const roll = await request(path + '/roll', {});
    assert.equal(roll.value, 6);
    assert.equal(roll.game.currentPlayer, playerId);
    assert.deepEqual((await request(path)).validMoves, [0, 1, 2, 3]);
    const released = await request(path + '/move', { playerId, pieceIndex: 0 });
    assert.equal(released.players[playerId].pieces[0], 0);
    assert.deepEqual(released.players[playerId].pieceCoordinates[0], start);
    checkRenderedCoordinates(released);
    random = 0;
    assert.equal((await request(path + '/roll', {})).value, 1);
    const moved = await request(path + '/move', { playerId, pieceIndex: 0 });
    assert.equal(moved.players[playerId].pieces[0], 1);
    assert.deepEqual(moved.players[playerId].pieceCoordinates[0], next);
    checkRenderedCoordinates(moved);
  }
  const restored = await request(path);
  assert.equal(restored.currentPlayer, turnOrder[0]);
  checkRenderedCoordinates(restored);
  assert.deepEqual(restored.players.map(({ name, color, pieceCoordinates }) =>
    [name, color, pieceCoordinates[0]]), assignments.map(([name, color, , next]) => [name, color, next]));
});
