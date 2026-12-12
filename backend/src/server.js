require('dotenv').config();

const cors = require('cors');
const express = require('express');
const path = require('node:path');
const { createGameStore } = require('./game/gameStore');
const { BOARD, createGame, getValidMoves, movePiece, rollDice } = require('./game/ludoGame');

const port = Number(process.env.PORT) || 5000;

function gameSnapshot(game) {
  return {
    ...game,
    validMoves: getValidMoves(game, game.currentPlayer),
    players: game.players.map((player) => ({
      ...player,
      pieceCoordinates: player.pieces.map((piece, index) => piece === 'yard'
        ? BOARD.yards[BOARD.colorIndex(player.color)][index]
        : BOARD.coordinateFor(player.color, piece)),
    })),
  };
}

function createApp(games = new Map()) {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'ludo-backend',
      offlineMode: true,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/games', (req, res) => {
    try {
      const { players, colors, characters, endOnFirstWin } = req.body;
      const game = createGame({ players: Number(players) || 2, colors, characters, endOnFirstWin });
      games.set(game.id, game);
      res.status(201).json(gameSnapshot(game));
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/api/games/:id', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    res.json(gameSnapshot(game));
  });

  app.post('/api/games/:id/roll', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    try {
      const result = rollDice(game);
      game.displayedRoll = result.value;
      games.set(game.id, game);
      res.json({ ...result, game: gameSnapshot(game) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post('/api/games/:id/move', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    try {
      movePiece(game, Number(req.body.playerId), Number(req.body.pieceIndex));
      game.displayedRoll = null;
      games.set(game.id, game);
      res.json(gameSnapshot(game));
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/api/games/:id/valid-moves/:playerId', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    try {
      const playerId = Number(req.params.playerId);
      res.json({ playerId, pieceIndexes: getValidMoves(game, playerId) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  return app;
}

if (require.main === module) {
  const games = createGameStore(path.join(__dirname, '../.ludo-saves'));
  createApp(games).listen(port, () => {
    console.log(`Ludo backend running at http://localhost:${port}`);
  });
}

module.exports = createApp();
module.exports.createApp = createApp;

