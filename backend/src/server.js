require('dotenv').config();

const cors = require('cors');
const express = require('express');
const path = require('node:path');
const { createGameStore } = require('./game/gameStore');
const { createGame, getValidMoves } = require('./game/ludoGame');
const { BotActionConflict, gameSnapshot, moveCommand, rollCommand } = require('../../shared/ludoSession.mjs');

const port = Number(process.env.PORT) || 5000;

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
      const { players, colors, characters, endOnFirstWin, playerTypes } = req.body;
      const game = createGame({ players: Number(players) || 2, colors, characters, endOnFirstWin, playerTypes });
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

  app.delete('/api/games/:id', (req, res) => {
    try {
      games.delete(req.params.id);
      res.sendStatus(204);
    } catch {
      res.status(500).json({ error: 'Could not discard the saved game.' });
    }
  });

  app.post('/api/games/:id/roll', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    try {
      const result = rollCommand(game, req.body);
      games.set(game.id, game);
      res.json({ ...result, game: gameSnapshot(game) });
    } catch (error) {
      res.status(error instanceof BotActionConflict ? 409 : 400).json({ error: error.message });
    }
  });

  app.post('/api/games/:id/move', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    try {
      const result = moveCommand(game, req.body);
      games.set(game.id, game);
      res.json({ ...gameSnapshot(game), ...result });
    } catch (error) {
      res.status(error instanceof BotActionConflict ? 409 : 400).json({ error: error.message });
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

