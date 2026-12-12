const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, createGame, getValidMoves, movePiece, rollDice } = require('./ludoGame');

const colors = ['blue', 'red', 'green', 'yellow'];
const characters = ['Iron Man', 'Black Panther', 'Captain America', 'Vision'];

for (const [color, entry] of [
  ['blue', [13, 7]], ['red', [7, 1]], ['green', [1, 7]], ['yellow', [7, 13]],
]) {
  test(`${color} enters its own lane and finishes only on an exact roll`, () => {
    const game = createGame({ players: 4, colors, characters });
    const player = game.players.find((entry) => entry.color === color);
    game.currentPlayer = player.id;
    game.status = 'playing';
    game.lastRoll = 1;
    player.pieces[0] = BOARD.TRACK_LENGTH - 1;
    movePiece(game, player.id, 0);
    assert.deepEqual(BOARD.coordinateFor(color, player.pieces[0]), entry);

    game.currentPlayer = player.id;
    game.lastRoll = 2;
    player.pieces = [BOARD.FINISH_PROGRESS - 1, 'home', 0, 'yard'];
    assert.deepEqual(getValidMoves(game, player.id), [2]);
    assert.throws(() => movePiece(game, player.id, 0), /cannot move that far/);
    assert.throws(() => movePiece(game, player.id, 1), /already reached home/);
    game.lastRoll = 1;
    movePiece(game, player.id, 0);
    assert.equal(player.pieces[0], 'home');
    assert.deepEqual(BOARD.coordinateFor(color, player.pieces[0]), [7, 7]);
    assert.equal(game.winner, null);
  });
}

for (const [players, endOnFirstWin] of [[2, false], [3, false], [4, false], [4, true]]) {
  test(`${players} players, endOnFirstWin=${endOnFirstWin}: winner, unique ranks and game over`, () => {
    const game = createGame({ players, colors: colors.slice(0, players), characters: characters.slice(0, players), endOnFirstWin });
    game.status = 'playing';
    const completions = endOnFirstWin ? 1 : players - 1;
    for (let id = 0; id < completions; id += 1) {
      assert.equal(game.currentPlayer, id);
      const player = game.players[id];
      player.pieces = ['home', 'home', 'home', BOARD.FINISH_PROGRESS - 6];
      game.lastRoll = 6;
      movePiece(game, id, 3);
      assert.equal(player.rank, id + 1);
      assert.deepEqual(player.pieces, Array(4).fill('home'));
      assert.deepEqual(game.winner, { id: 0, name: 'Iron Man', color: 'blue' });
      if (game.status !== 'finished') {
        assert.equal(game.currentPlayer, id + 1, 'a completing six passes to an unranked player');
        assert.throws(() => movePiece(game, id, 3), /not this player's turn/);
        assert.deepEqual(getValidMoves(game, id), []);
      }
    }
    assert.equal(game.status, 'finished');
    assert.deepEqual(game.rankings, endOnFirstWin ? [0] : colors.slice(0, players).map((_, id) => id));
    assert.deepEqual(game.players.map((player) => player.rank),
      endOnFirstWin ? [1, null, null, null] : colors.slice(0, players).map((_, id) => id + 1));
    assert.deepEqual(getValidMoves(game, game.currentPlayer), []);
    assert.throws(() => rollDice(game), /Game is finished/);
    assert.throws(() => movePiece(game, game.currentPlayer, 0), /Game is finished/);
  });
}
