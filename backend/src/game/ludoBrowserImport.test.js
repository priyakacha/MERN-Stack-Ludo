const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');

test('Vite bundles the shared engine as a standalone browser module', async (t) => {
  const frontendRequire = createRequire(require.resolve('../../../frontend/package.json'));
  const { build } = await import(frontendRequire.resolve('vite'));
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: {
        entry: require.resolve('../../../shared/ludoEngine.mjs'),
        formats: ['es'],
        fileName: 'ludo-engine',
      },
    },
  });

  const chunks = result[0].output.filter((file) => file.type === 'chunk');
  assert.equal(chunks.length, 1);
  const [entry] = chunks;
  assert.deepEqual(entry.imports, []);
  assert.deepEqual(entry.dynamicImports, []);

  const browser = await import(`data:text/javascript;base64,${Buffer.from(entry.code).toString('base64')}`);
  const backend = require('./ludoGame');
  const shared = await import('../../../shared/ludoEngine.mjs');
  assert.deepEqual(backend, { ...shared });
  assert.equal(backend.BOARD, require('../../../shared/boardModel'));

  t.mock.method(Date, 'now', () => 123456);
  t.mock.method(Math, 'random', () => 0.99);
  const configuration = {
    colors: ['blue', 'red'],
    characters: ['Iron Man', 'Black Panther'],
    playerTypes: ['bot', 'human'],
  };
  const browserGame = browser.createGame(configuration);
  const backendGame = backend.createGame(configuration);
  assert.deepEqual(browser.rollDice(browserGame), backend.rollDice(backendGame));
  const selected = browser.chooseBotMove(browserGame);
  assert.equal(selected, backend.chooseBotMove(backendGame));
  assert.deepEqual(browser.movePiece(browserGame, 0, selected), backend.movePiece(backendGame, 0, selected));
  assert.deepEqual(browser.BOARD.routeFor('blue'), backend.BOARD.routeFor('blue'));
});
