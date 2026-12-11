require('dotenv').config();

const cors = require('cors');
const express = require('express');
const { createGame, getValidMoves, movePiece, rollDice } = require('./game/ludoGame');

const app = express();
const port = Number(process.env.PORT) || 5000;
const games = new Map();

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
    const game = createGame({ players: Number(req.body.players) || 2, colors: req.body.colors });
    games.set(game.id, game);
    res.status(201).json(game);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/games/:id', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  res.json(game);
});

app.post('/api/games/:id/roll', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });

  try {
    const value = rollDice(game);
    const validMoves = getValidMoves(game, game.currentPlayer);
    if (validMoves.length === 0 && value !== 6) {
      game.lastRoll = null;
      game.currentPlayer = (game.currentPlayer + 1) % game.players.length;
    }
    res.json({ value, game, validMoves });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/games/:id/move', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });

  try {
    movePiece(game, Number(req.body.playerId), Number(req.body.pieceIndex));
    res.json(game);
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

app.listen(port, () => {
  console.log(`Ludo backend running at http://localhost:${port}`);
});

