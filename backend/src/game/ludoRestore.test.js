const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createApp } = require('../server');
const { BOARD, createGame } = require('./ludoGame');
const { createGameStore } = require('./gameStore');

async function diskBackend(t) {
  const directory = await mkdtemp(join(tmpdir(), 'ludo-restore-'));
  let server;
  async function stop() {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
  }
  t.after(async () => {
    await stop();
    await rm(directory, { recursive: true, force: true });
  });
  async function start() {
    server = createApp(createGameStore(directory)).listen(0, '127.0.0.1');
    await once(server, 'listening');
  }
  function request(path, body, method = body === undefined ? 'GET' : 'POST') {
    return fetch(`http://127.0.0.1:${server.address().port}/api/games${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  return { start, stop, request, store: () => createGameStore(directory) };
}

test('GET restores the saved game and pending move through a fresh backend instance', async (t) => {
  const { start, stop, request, store } = await diskBackend(t);
  await start();
  const createdResponse = await request('', {
    players: 2, colors: ['red', 'blue'], characters: ['Black Panther', 'Iron Man'],
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  const path = '/' + created.id;
  let random = 0.99;
  t.mock.method(Math, 'random', () => random);
  const firstRoll = await (await request(path + '/roll', {})).json();
  assert.equal(firstRoll.value, 6);
  assert.equal((await request(path + '/move', { playerId: 1, pieceIndex: 0 })).status, 200);
  random = 0.5;
  const pending = await (await request(path + '/roll', {})).json();
  assert.equal(pending.value, 4);
  assert.deepEqual(pending.validMoves, [0]);
  assert.equal(pending.game.players[1].pieces[0], 0);
  const saved = store().get(created.id);
  assert.deepEqual(saved.players[1].pieces, [0, 'yard', 'yard', 'yard']);
  assert.equal(saved.players[1].pieceCoordinates, undefined);

  assert.deepEqual(await (await request(path)).json(), pending.game);
  await stop();
  await start();
  const restored = await (await request(path)).json();
  assert.deepEqual(restored, pending.game);
  assert.equal(restored.displayedRoll, 4);
  assert.deepEqual(restored.players[0].pieceCoordinates, [[1, 1], [1, 4], [4, 1], [4, 4]]);
  assert.deepEqual(restored.players[1].pieceCoordinates, [[13, 6], [10, 4], [13, 1], [13, 4]]);
  assert.equal((await request(path + '/roll', {})).status, 400);
  const moved = await (await request(path + '/move', { playerId: 1, pieceIndex: 0 })).json();
  assert.equal(moved.players[1].pieces[0], 4);
  assert.equal(moved.currentPlayer, 0);
  assert.equal(moved.displayedRoll, 4);

  const passed = await (await request(path + '/roll', {})).json();
  assert.equal(passed.game.lastRoll, null);
  assert.equal(passed.game.displayedRoll, 4);
  assert.deepEqual(passed.game.validMoves, []);
  await stop();
  await start();
  assert.deepEqual(await (await request(path)).json(), passed.game);
  assert.equal((await request('/0-missing')).status, 404);

  const nearFinish = store().get(created.id);
  nearFinish.players[1].pieces[0] = BOARD.FINISH_PROGRESS - 4;
  nearFinish.currentPlayer = 1;
  nearFinish.lastRoll = 4;
  store().set(created.id, nearFinish);
  const finishedPiece = await (await request(path + '/move', { playerId: 1, pieceIndex: 0 })).json();
  assert.deepEqual(finishedPiece.movementPath, [[10, 7], [9, 7], [8, 7], [7, 7]]);
  assert.equal(finishedPiece.players[1].pieces[0], 'home');

  const freshResponse = await request('', {
    players: 2, colors: ['green', 'yellow'], characters: ['Captain America', 'Vision'],
  });
  assert.equal(freshResponse.status, 201);
  const fresh = await freshResponse.json();
  assert.equal(fresh.lastRoll, null);
  assert.ok(fresh.players.every((player) => player.pieces.every((piece) => piece === 'yard')));
  assert.equal((await request(path, undefined, 'DELETE')).status, 204);
  assert.equal(store().get(created.id), undefined);
  assert.equal((await request(path, undefined, 'DELETE')).status, 204);
  await stop();
  await start();
  assert.equal((await request(path)).status, 404);
  assert.deepEqual(await (await request('/' + fresh.id)).json(), fresh);
});

test('a legacy save without a revision resumes and persists its first revision', async (t) => {
  const { start, stop, request, store } = await diskBackend(t);
  const legacy = createGame({ colors: ['red', 'blue'], characters: ['Black Panther', 'Iron Man'] });
  delete legacy.revision;
  legacy.status = 'playing';
  legacy.players[1].pieces[0] = 0;
  legacy.lastRoll = 4;
  legacy.displayedRoll = 4;
  store().set(legacy.id, legacy);
  const path = '/' + legacy.id;

  await start();
  const restored = await (await request(path)).json();
  assert.equal(restored.revision, 0);
  assert.equal(restored.currentPlayer, 1);
  assert.equal(restored.lastRoll, 4);
  assert.deepEqual(restored.validMoves, [0]);
  assert.equal(store().get(legacy.id).revision, undefined);

  const response = await request(path + '/move', { playerId: 1, pieceIndex: 0 });
  assert.equal(response.status, 200);
  const { movementPath, movedPieceIndex, ...snapshot } = await response.json();
  assert.equal(movedPieceIndex, 0);
  assert.deepEqual(movementPath, [1, 2, 3, 4].map((step) => BOARD.coordinateFor('blue', step)));
  assert.equal(snapshot.revision, 1);
  assert.equal(snapshot.currentPlayer, 0);
  await stop();
  await start();
  assert.deepEqual(await (await request(path)).json(), snapshot);
});

test('a disk-backed bot resumes a pending move and rejects duplicate and stale actions across restarts', async (t) => {
  const { start, stop, request, store } = await diskBackend(t);
  const game = createGame({
    colors: ['blue', 'red'], characters: ['Iron Man', 'Black Panther'], playerTypes: ['human', 'bot'],
  });
  store().set(game.id, game);
  const path = '/' + game.id;
  let random = 0;
  t.mock.method(Math, 'random', () => random);

  await start();
  const human = await (await request(path + '/roll', {})).json();
  assert.equal(human.value, 1);
  assert.equal(human.game.currentPlayer, 1);
  assert.equal(human.game.revision, 1);

  random = 0.99;
  const rolls = await Promise.all([
    request(path + '/roll', { botRevision: 1 }),
    request(path + '/roll', { botRevision: 1 }),
  ]);
  assert.deepEqual(rolls.map(({ status }) => status).sort(), [200, 409]);
  const bot = await rolls.find(({ ok }) => ok).json();
  assert.equal(bot.value, 6);
  assert.deepEqual(bot.validMoves, [0, 1, 2, 3]);

  await stop();
  await start();
  const restored = await (await request(path)).json();
  assert.deepEqual(restored, bot.game);
  assert.equal(restored.players[1].type, 'bot');
  assert.equal(restored.lastRoll, 6);
  assert.equal(restored.revision, 2);
  assert.equal((await request(path + '/roll', { botRevision: 1 })).status, 409);
  assert.equal((await request(path + '/move', { botRevision: 1 })).status, 409);
  assert.deepEqual(await (await request(path)).json(), restored);

  const moves = await Promise.all([
    request(path + '/move', { botRevision: 2 }),
    request(path + '/move', { botRevision: 2 }),
  ]);
  assert.deepEqual(moves.map(({ status }) => status).sort(), [200, 409]);
  const { movedPieceIndex, movementPath, ...snapshot } = await moves.find(({ ok }) => ok).json();
  assert.ok(restored.validMoves.includes(movedPieceIndex));
  assert.deepEqual(movementPath, [BOARD.coordinateFor('red', 0)]);
  assert.equal(snapshot.players[1].pieces[movedPieceIndex], 0);
  assert.equal(snapshot.currentPlayer, 1);
  assert.equal(snapshot.lastRoll, null);
  assert.equal(snapshot.revision, 3);
  await stop();
  await start();
  assert.equal((await request(path + '/move', { botRevision: 2 })).status, 409);
  assert.deepEqual(await (await request(path)).json(), snapshot);
});

test('a completed match restores the winner and full rankings and rejects further play', async (t) => {
  const { start, stop, request, store } = await diskBackend(t);
  const game = createGame({
    colors: ['blue', 'red'], characters: ['Iron Man', 'Black Panther'],
  });
  game.status = 'playing';
  game.lastRoll = 1;
  game.players[0].pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 1];
  store().set(game.id, game);
  const path = '/' + game.id;

  await start();
  const response = await request(path + '/move', { playerId: 0, pieceIndex: 3 });
  assert.equal(response.status, 200);
  const { movedPieceIndex, movementPath, ...completed } = await response.json();
  assert.equal(movedPieceIndex, 3);
  assert.deepEqual(movementPath, [BOARD.finish]);
  assert.equal(completed.status, 'finished');
  assert.deepEqual(completed.winner, { id: 0, name: 'Iron Man', color: 'blue' });
  assert.deepEqual(completed.rankings, [0, 1]);
  assert.deepEqual(completed.players.map(({ rank }) => rank), [1, 2]);
  assert.deepEqual(completed.validMoves, []);

  await stop();
  await start();
  assert.deepEqual(await (await request(path)).json(), completed);
  assert.equal((await request(path + '/roll', {})).status, 400);
  assert.equal((await request(path + '/move', { playerId: 0, pieceIndex: 3 })).status, 400);
  assert.deepEqual(await (await request(path)).json(), completed);
});
