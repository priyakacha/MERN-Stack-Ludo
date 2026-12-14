const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createApp } = require('../server');
const { BOARD, chooseBotMove, createGame } = require('./ludoGame');

const colors = ['blue', 'red', 'green', 'yellow'];

function match(playerTypes) {
  return createGame({ players: playerTypes.length, colors: colors.slice(0, playerTypes.length), playerTypes });
}

test('bot takes captures before finishes, then safe moves before releases', (t) => {
  t.mock.method(Math, 'random', () => 0);
  const game = match(['bot', 'human']);
  game.status = 'playing';
  const bot = game.players[0];
  bot.pieces = [0, BOARD.FINISH_PROGRESS - 4, 'home', 'yard'];
  game.players[1].pieces[0] = 43;
  game.lastRoll = 4;
  assert.equal(chooseBotMove(game), 0);
  game.players[1].pieces[0] = 'yard';
  assert.equal(chooseBotMove(game), 1);

  const safeProgress = BOARD.safeSquares
    .map((index) => (index - BOARD.startOffsets[BOARD.colorIndex('blue')] + BOARD.TRACK_LENGTH) % BOARD.TRACK_LENGTH)
    .find((position) => position >= 6);
  bot.pieces = ['yard', safeProgress - 6, 'home', 'home'];
  game.lastRoll = 6;
  assert.equal(chooseBotMove(game), 1);
  bot.pieces[1] = 0;
  assert.equal(chooseBotMove(game), 0);
  bot.pieces = ['yard', 'yard', 'home', 'home'];
  t.mock.method(Math, 'random', () => 0.99);
  assert.equal(chooseBotMove(game), 1);
});

test('supported player combinations store their roles and old callers default to humans', () => {
  for (const size of [2, 3, 4]) {
    for (let humans = 1; humans <= size; humans++) {
      const types = Array.from({ length: size }, (_, index) => index < humans ? 'human' : 'bot');
      assert.deepEqual(match(types).players.map(({ type }) => type), types);
    }
  }
  assert.deepEqual(createGame().players.map(({ type }) => type), ['human', 'human']);
  assert.throws(() => match(['bot', 'bot']), /at least one human/);
  assert.throws(() => match(['human', 'other']), /valid player type/);
});

test('bot API rejects duplicate requests, resumes pending moves and completes ranking', async (t) => {
  const games = new Map();
  const game = match(['bot', 'human']);
  games.set(game.id, game);
  const server = createApp(games).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/games/${game.id}`;
  const post = (action, body) => fetch(`${base}/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  let random = 0.95;
  t.mock.method(Math, 'random', () => random);

  assert.equal((await post('roll', {})).status, 409);
  const duplicate = await Promise.all([post('roll', { botRevision: 0 }), post('roll', { botRevision: 0 })]);
  assert.deepEqual(duplicate.map((response) => response.status).sort(), [200, 409]);
  const restored = await (await fetch(base)).json();
  assert.equal(restored.players[0].type, 'bot');
  assert.equal(restored.lastRoll, 6);
  assert.deepEqual(restored.validMoves, [0, 1, 2, 3]);

  const moves = await Promise.all([post('move', { botRevision: 1 }), post('move', { botRevision: 1 })]);
  assert.deepEqual(moves.map((response) => response.status).sort(), [200, 409]);
  const released = await moves.find((response) => response.ok).json();
  assert.equal(released.currentPlayer, 0);
  assert.equal(released.players[0].pieces[released.movedPieceIndex], 0);

  game.players[0].pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 1];
  random = 0;
  assert.equal((await post('roll', { botRevision: 2 })).status, 200);
  const finish = await post('move', { botRevision: 3 });
  assert.equal(finish.status, 200);
  const result = await finish.json();
  assert.equal(result.status, 'finished');
  assert.deepEqual(result.rankings, [0, 1]);
  assert.equal(result.players[0].pieces[3], 'home');
  assert.equal((await post('move', { botRevision: 3 })).status, 409);
});
