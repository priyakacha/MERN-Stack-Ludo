const assert = require('node:assert/strict');
const { test } = require('node:test');

test('offline commands wait for the save commit and keep the previous state on failure', async (t) => {
  const { createLocalGameClient } = await import('../../../frontend/src/game/localGameClient.js');
  t.mock.method(Math, 'random', () => 0.99);
  let saved;
  let finishWrite;
  const client = createLocalGameClient(async (mode, operation) => {
    let next = saved;
    const response = operation(structuredClone(saved), {
      save: (game) => { next = structuredClone(game); },
    });
    if (mode === 'readwrite') {
      await new Promise((resolve, reject) => { finishWrite = { resolve, reject }; });
      saved = next;
    }
    return response;
  });

  const creating = client.create({ players: 2 });
  assert.equal((await client.loadActive()).status, 404);
  finishWrite.resolve();
  const initial = await (await creating).json();
  const rolling = client.roll(initial.id);
  assert.deepEqual(await (await client.loadActive()).json(), initial);
  finishWrite.reject(new Error('Storage write aborted'));
  assert.equal((await rolling).status, 503);
  assert.deepEqual(await (await client.loadActive()).json(), initial);

  const retry = client.roll(initial.id);
  finishWrite.resolve();
  const result = await (await retry).json();
  assert.equal(result.game.revision, 1);
  assert.equal(result.game.lastRoll, 6);
  assert.deepEqual(await (await client.loadActive()).json(), result.game);
});
