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
  const { default: FinalResults } = await vite.ssrLoadModule('/src/FinalResults.jsx');
  const portraits = {
    'Iron Man': 'ironmen.png',
    'Black Panther': 'black.png',
    'Captain America': 'captain%20america.png',
    Vision: 'vision.png',
  };
  const { BOARD, advanceTurn, createGame, movePiece } = require('./ludoGame');
  for (const count of [2, 3, 4]) {
    const names = ['Iron Man', 'Black Panther', 'Captain America', 'Vision'].slice(0, count);
    const colors = ['blue', 'red', 'green', 'yellow'].slice(0, count);
    const ranked = createGame({ players: count, colors, characters: names });
    ranked.status = 'playing';
    advanceTurn(ranked); // Blue did not finish on the first turn.
    for (let position = 1; position < count; position += 1) {
      const player = ranked.players[ranked.currentPlayer];
      player.pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 1];
      ranked.lastRoll = 1;
      movePiece(ranked, player.id, 3);
    }
    assert.equal(ranked.status, 'finished');
    assert.deepEqual(ranked.rankings, Array.from({ length: count }, (_, index) => (index + 1) % count));
    assert.deepEqual(ranked.players[0].pieces, Array(4).fill('yard'));
    const html = renderToStaticMarkup(createElement(FinalResults, { game: ranked }));
    const rows = [...html.matchAll(/<li class="results-row result-(\w+)">([\s\S]*?)<\/li>/g)];
    assert.equal(rows.length, count);
    for (const [index, [, color, row]] of rows.entries()) {
      const player = ranked.players[ranked.rankings[index]];
      assert.equal(player.rank, index + 1);
      assert.equal(color, player.color);
      assert.ok(row.includes(`<h2>${player.name}</h2>`));
      assert.ok(row.includes(`src="/ludo%20token/${portraits[player.name]}"`));
      assert.ok(row.includes(`medal-${player.rank}`));
    }
    assert.match(html, /Final Results/);
    assert.match(html, /Main Menu/);
    assert.match(html, /Play Again/);
  }
  function checkCards(snapshot) {
    const html = renderToStaticMarkup(createElement(GameplayScreen, { game: snapshot, validPieces: [] }));
    for (const { name, color, pieces } of snapshot.players) {
      const seat = html.split(`class="table-seat seat-${color}">`)[1]?.split('</article>')[0];
      assert.ok(seat, `Missing ${color} seat`);
      assert.ok(seat.includes(`table-player team-${color}`));
      assert.ok(seat.includes(`<h2>${name}</h2>`));
      assert.ok(seat.includes(`${color} · Human`));
      assert.equal(seat.split(`src="/ludo%20token/${portraits[name]}"`).length - 1, 5);
      for (const [index, piece] of pieces.entries()) {
        const state = piece === 'home' ? 'Finished' : piece === 'yard' ? 'In yard' : 'On board';
        assert.ok(seat.includes(`aria-label="Token ${index + 1}: ${state}"`));
      }
    }
  }
  checkCards(initial);
  random = 0.5;
  const alternate = await request('', {
    players: 3,
    colors: ['yellow', 'red', 'blue'],
    characters: ['Captain America', 'Iron Man', 'Vision'],
  });
  checkCards(await request('/' + alternate.id));
  for (const count of [2, 3, 4]) {
    const gameplay = renderToStaticMarkup(createElement(GameplayScreen, {
      game: { ...initial, players: initial.players.slice(4 - count) },
      validPieces: [0],
      displayedRoll: count + 2,
      settings: createElement('button', { 'aria-label': 'Settings' }, '⚙'),
    }));
    assert.equal([...gameplay.matchAll(/<article class="table-player/g)].length, count);
    assert.equal([...gameplay.matchAll(/class="die-pip"/g)].length, count + 2);
    assert.match(gameplay, /Iron Man’s Turn/);
    assert.match(gameplay, /<button type="button" class="table-die"[^>]*aria-label="Roll dice\. Last result:/);
    assert.doesNotMatch(gameplay, /class="table-roll"/);
    assert.match(gameplay, /class="selection-back">Back</);
    assert.match(gameplay, /aria-label="Settings"/);
    assert.doesNotMatch(gameplay, /aria-label="(?:Sound effects|Music)"|Main Menu/);
    assert.doesNotMatch(gameplay, /OFFLINE LUDO|Game Board|>Bot</);
  }
  function checkRenderedCoordinates(snapshot) {
    const html = renderToStaticMarkup(createElement(Board, { game: snapshot }));
    const cells = new Map(Array.from(html.matchAll(/data-((?:yard-)?cell)="([^"]+)">([\s\S]*?)(?=data-(?:yard-)?cell="|$)/g),
      ([, kind, cell, contents]) => [`${kind}:${cell}`, contents]));
    for (const player of snapshot.players) {
      player.pieceCoordinates.forEach((coordinate, index) => {
        const kind = player.pieces[index] === 'yard' ? 'yard-cell' : 'cell';
        assert.ok(cells.get(`${kind}:${coordinate.join(',')}`).includes(`data-player="${player.id}" data-piece="${index}"`));
      });
    }
  }
  checkRenderedCoordinates(initial);
  const boardMarkup = renderToStaticMarkup(createElement(Board, { game: initial }));
  assert.equal([...boardMarkup.matchAll(/data-cell=/g)].length, 225);
  assert.equal([...boardMarkup.matchAll(/class="board-cell-slot board-yard-well"/g)].length, 16);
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
  active.pieces[0] = active.pieces[1] = 0;
  active.pieceCoordinates[0] = active.pieceCoordinates[1] = [13, 6];
  const clicked = [];
  const board = Board({ game: stacked, validPieces: [1], onPieceClick: (piece) => clicked.push(piece) });
  const grid = board.props.children.find((element) => element.props?.className === 'board-grid');
  const cell = grid.props.children.at(-1)
    .find((element) => element.props['data-cell'] === active.pieceCoordinates[0].join(','));
  const slot = cell.props.children.at(-1);
  assert.equal(slot.props.className, 'board-cell-slot');
  const group = slot.props.children;
  const buttons = group.props.children;
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].props.disabled, true);
  assert.equal(buttons[0].props.onClick, undefined);
  assert.equal(buttons[1].props.disabled, false);
  buttons[1].props.onClick();
  assert.deepEqual(clicked, [1]);

  const stale = structuredClone(initial);
  stale.players[initial.currentPlayer].pieceCoordinates[0] = [11, 1];
  const yardBoard = Board({ game: stale, validPieces: [0], onPieceClick: (piece) => clicked.push(piece) });
  const yardGrid = yardBoard.props.children.find((element) => element.props?.className === 'board-grid');
  const bluePanel = yardGrid.props.children[0].find((panel) => panel.props.className === 'board-home-panel blue is-active-home');
  const blueSlots = bluePanel.props.children.props.children;
  const firstSlot = blueSlots[0];
  assert.equal(firstSlot.props['data-yard-cell'], '10,1');
  const yardButton = firstSlot.props.children.props.children[0];
  assert.equal(yardButton.props['aria-label'], 'Iron Man piece 1');
  assert.equal(yardButton.props.disabled, false);
  yardButton.props.onClick();
  assert.deepEqual(clicked, [1, 0]);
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
    assert.deepEqual(released.movementPath, [start]);
    checkRenderedCoordinates(released);
    random = 0;
    assert.equal((await request(path + '/roll', {})).value, 1);
    const moved = await request(path + '/move', { playerId, pieceIndex: 0 });
    assert.equal(moved.players[playerId].pieces[0], 1);
    assert.deepEqual(moved.players[playerId].pieceCoordinates[0], next);
    assert.deepEqual(moved.movementPath, [next]);
    checkRenderedCoordinates(moved);
  }
  const restored = await request(path);
  checkCards(restored);
  assert.equal(restored.currentPlayer, turnOrder[0]);
  checkRenderedCoordinates(restored);
  assert.deepEqual(restored.players.map(({ name, color, pieceCoordinates }) =>
    [name, color, pieceCoordinates[0]]), assignments.map(([name, color, , next]) => [name, color, next]));

  random = 0.55;
  assert.equal((await request(path + '/roll', {})).value, 4);
  const blueMove = await request(path + '/move', { playerId: restored.currentPlayer, pieceIndex: 0 });
  assert.deepEqual(blueMove.movementPath, [[11, 6], [10, 6], [9, 6], [8, 5]]);
  const markup = renderToStaticMarkup(createElement(Board, { game: blueMove }));
  assert.equal([...markup.matchAll(/is-active-home/g)].length, 1);
  assert.match(markup, /board-home-panel red is-active-home/);
});
