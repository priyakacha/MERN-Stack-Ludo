const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createApp } = require('../server');
const { createGameStore } = require('./gameStore');

test('GET restores the saved game and pending move through a fresh backend instance', async (t) => {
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
  function request(path, body) {
    return fetch(`http://127.0.0.1:${server.address().port}/api/games${path}`, body === undefined ? undefined : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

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

  assert.deepEqual(await (await request(path)).json(), pending.game);
  await stop();
  await start();
  const restored = await (await request(path)).json();
  assert.deepEqual(restored, pending.game);
  assert.equal(restored.displayedRoll, 4);
  assert.equal((await request(path + '/roll', {})).status, 400);
  const moved = await (await request(path + '/move', { playerId: 1, pieceIndex: 0 })).json();
  assert.equal(moved.players[1].pieces[0], 4);
  assert.equal(moved.currentPlayer, 0);

  const passed = await (await request(path + '/roll', {})).json();
  assert.equal(passed.game.lastRoll, null);
  assert.equal(passed.game.displayedRoll, 4);
  assert.deepEqual(passed.game.validMoves, []);
  await stop();
  await start();
  assert.deepEqual(await (await request(path)).json(), passed.game);
  assert.equal((await request('/0-missing')).status, 404);
});
