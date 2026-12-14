const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createApp } = require('../server');

test('the HTTP and offline clients return the same human and bot game responses', async (t) => {
  // Keep the original HTTP client unchanged and bind its requests to this test's ephemeral server.
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const fetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url, options) => fetch(url.replace('http://localhost:5000', base), options));
  t.mock.method(Date, 'now', () => 123456789);
  let random = 0;
  t.mock.method(Math, 'random', () => random);
  const { httpGameClient } = await import('../../../frontend/src/game/httpGameClient.js');
  const { createLocalGameClient } = await import('../../../frontend/src/game/localGameClient.js');
  let record;
  const transaction = async (mode, operation) => operation(structuredClone(record), {
    save: (game) => { assert.equal(mode, 'readwrite'); record = structuredClone(game); },
    discard: () => { assert.equal(mode, 'readwrite'); record = undefined; },
  });
  const local = createLocalGameClient(transaction);

  async function compare(method, args, status) {
    const responses = await Promise.all([httpGameClient[method](...args), local[method](...args)]);
    assert.deepEqual(responses.map((response) => response.status), [status, status]);
    const [http, offline] = await Promise.all(responses.map((response) => response.text()));
    assert.equal(offline, http);
    return http ? JSON.parse(http) : null;
  }

  const created = await compare('create', [{
    players: 2, colors: ['blue', 'red'], characters: ['Iron Man', 'Black Panther'], playerTypes: ['human', 'bot'],
  }], 201);
  const { id } = created;
  await compare('load', [id], 200);
  const human = await compare('roll', [id], 200);
  assert.equal(human.game.currentPlayer, 1);

  random = 0.99;
  await compare('roll', [id], 409);
  for (const revision of [1, 3]) {
    await compare('roll', [id, { botRevision: revision }], 200);
    await compare('roll', [id, { botRevision: revision }], 409);
    const move = await compare('move', [id, { botRevision: revision + 1 }], 200);
    assert.ok(move.movementPath.length >= 1);
    await compare('move', [id, { botRevision: revision + 1 }], 409);
  }
  const thirdSix = await compare('roll', [id, { botRevision: 5 }], 200);
  assert.equal(thirdSix.thirdSix, true);
  assert.equal(thirdSix.game.currentPlayer, 0);
  assert.equal(thirdSix.game.lastRoll, null);

  await compare('roll', [id], 200);
  await compare('move', [id, { playerId: 0, pieceIndex: 0 }], 200);
  await compare('load', [id], 200);
  assert.deepEqual(await (await createLocalGameClient(transaction).loadActive()).json(),
    await (await local.load(id)).json());
  await compare('discard', [id], 204);
  await compare('load', [id], 404);
  assert.equal((await local.loadActive()).status, 404);
});
