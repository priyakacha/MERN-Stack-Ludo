import BOARD from './boardModel.mjs';
const COLORS = ['red', 'green', 'blue', 'yellow'];
const CHARACTERS = ['Iron Man', 'Captain America', 'Black Panther', 'Vision'];
const PIECES_PER_PLAYER = 4;
const SAFE_SQUARES = new Set(BOARD.safeSquares);
const SAFE_CELLS = new Set(BOARD.safeSquares.map((index) => BOARD.track[index].join(',')));
const TURN_COLORS = ['blue', 'red', 'green', 'yellow'];

function turnOrderFor(players) {
  return TURN_COLORS.flatMap((color) => players.filter((player) => player.color === color).map((player) => player.id));
}

function advanceTurn(game) {
  const order = turnOrderFor(game.players);
  const currentIndex = order.indexOf(game.currentPlayer);
  const nextPlayer = order
    .slice(currentIndex + 1)
    .concat(order.slice(0, currentIndex + 1))
    .find((id) => game.players[id].rank === null);
  game.currentPlayer = nextPlayer;
  game.consecutiveSixes = 0;
}

function getTrackPosition(playerId, piecePosition, color = BOARD.colorOrder[playerId]) {
  if (piecePosition === 'yard' || piecePosition === 'home') return null;
  if (piecePosition >= BOARD.TRACK_LENGTH) return null;
  return BOARD.trackIndexFor(color, piecePosition);
}

function captureTargets(game, player, progress) {
  const landing = BOARD.trackCoordinate(player.color, progress)?.join(',');
  if (!landing || SAFE_CELLS.has(landing)) return [];

  return game.players.flatMap((opponent) => opponent.id === player.id ? [] :
    opponent.pieces.flatMap((piece, index) =>
      BOARD.trackCoordinate(opponent.color, piece)?.join(',') === landing ? [{ opponent, index }] : []));
}

function nextProgress(piece, roll) {
  return piece === 'yard' ? 0 : piece + roll;
}

function createGame({ players = 2, colors = COLORS.slice(0, players), characters = CHARACTERS.slice(0, players), endOnFirstWin = false, playerTypes } = {}) {
  if (![2, 3, 4].includes(players)) {
    throw new Error('Players must be 2, 3, or 4');
  }
  if (colors.length !== players || new Set(colors).size !== players || colors.some((color) => !COLORS.includes(color))) {
    throw new Error('Each player must select a different valid color');
  }
  if (characters.length !== players || new Set(characters).size !== players || characters.some((character) => !CHARACTERS.includes(character))) {
    throw new Error('Each player must select a different valid character');
  }
  if (playerTypes === undefined) playerTypes = Array(players).fill('human');
  if (!Array.isArray(playerTypes) || playerTypes.length !== players ||
    !playerTypes.includes('human') || playerTypes.some((type) => !['human', 'bot'].includes(type))) {
    throw new Error('Choose a valid player type for each player, including at least one human');
  }

  if (typeof endOnFirstWin !== 'boolean') throw new Error('endOnFirstWin must be a boolean');

  const activePlayers = Array.from({ length: players }, (_, index) => ({
    id: index,
    name: characters[index],
    color: colors[index],
    type: playerTypes[index],
    pieces: Array(PIECES_PER_PLAYER).fill('yard'),
    rank: null,
  }));

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'waiting',
    revision: 0,
    currentPlayer: turnOrderFor(activePlayers)[0],
    lastRoll: null,
    consecutiveSixes: 0,
    players: activePlayers,
    rankings: [],
    winner: null,
    endOnFirstWin,
  };
}

function rollDice(game) {
  if (game.status === 'finished') throw new Error('Game is finished');
  if (game.lastRoll != null) throw new Error('Move a token before rolling again');

  game.status = 'playing';
  const value = Math.floor(Math.random() * 6) + 1;
  game.consecutiveSixes = value === 6 ? (game.consecutiveSixes ?? 0) + 1 : 0;
  const thirdSix = game.consecutiveSixes === 3;
  game.lastRoll = thirdSix ? null : value;
  const validMoves = thirdSix ? [] : getValidMoves(game, game.currentPlayer);
  if (validMoves.length === 0) {
    game.lastRoll = null;
    advanceTurn(game);
  }
  return { value, validMoves, thirdSix };
}

function movePiece(game, playerId, pieceIndex) {
  if (game.status === 'finished') throw new Error('Game is finished');
  if (game.status !== 'playing') throw new Error('Roll the dice before moving');
  if (playerId !== game.currentPlayer) throw new Error('It is not this player\'s turn');
  if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex >= PIECES_PER_PLAYER) {
    throw new Error('Invalid piece index');
  }

  const player = game.players[playerId];
  if (player.rank !== null) throw new Error('This player already finished');
  const piece = player.pieces[pieceIndex];
  const roll = game.lastRoll;

  if (!Number.isInteger(roll)) throw new Error('Roll the dice before moving');
  if (piece === 'home') throw new Error('This piece already reached home');
  if (piece === 'yard' && roll !== 6) throw new Error('A 6 is required to leave the yard');

  const nextPosition = nextProgress(piece, roll);
  if (nextPosition > BOARD.FINISH_PROGRESS) throw new Error('This piece cannot move that far');

  player.pieces[pieceIndex] = nextPosition === BOARD.FINISH_PROGRESS ? 'home' : nextPosition;

  for (const { opponent, index } of captureTargets(game, player, player.pieces[pieceIndex])) {
    opponent.pieces[index] = 'yard';
  }
  game.lastRoll = null;

  const completed = player.pieces.every((currentPiece) => currentPiece === 'home');
  if (completed) {
    player.rank = game.rankings.length + 1;
    game.rankings.push(player.id);
    if (player.rank === 1) game.winner = { id: player.id, name: player.name, color: player.color };
    if (game.endOnFirstWin) {
      game.status = 'finished';
    } else if (game.rankings.length === game.players.length - 1) {
      const lastPlayer = game.players.find((entry) => entry.rank === null);
      lastPlayer.rank = game.players.length;
      game.rankings.push(lastPlayer.id);
      game.status = 'finished';
    }
  }

  // Captures grant no bonus roll. The existing extra roll comes from a six.
  if (game.status === 'finished') {
    game.consecutiveSixes = 0;
  } else if (completed || roll !== 6) {
    advanceTurn(game);
  }

  return game;
}

function getValidMoves(game, playerId) {
  if (!game.players[playerId]) throw new Error('Invalid player');
  if (game.status === 'finished' || game.players[playerId].rank !== null) return [];
  if (game.currentPlayer !== playerId) return [];
  if (!Number.isInteger(game.lastRoll)) return [];

  return game.players[playerId].pieces.reduce((validMoves, piece, index) => {
    if (piece === 'home') return validMoves;
    if (piece === 'yard' && game.lastRoll !== 6) return validMoves;
    if (nextProgress(piece, game.lastRoll) > BOARD.FINISH_PROGRESS) return validMoves;
    validMoves.push(index);
    return validMoves;
  }, []);
}

function chooseBotMove(game) {
  const player = game.players[game.currentPlayer];
  const legal = getValidMoves(game, player.id);
  if (!legal.length) throw new Error('The bot has no legal move');

  const priorities = legal.map((index) => {
    const piece = player.pieces[index];
    const progress = nextProgress(piece, game.lastRoll);
    if (captureTargets(game, player, progress).length) return 4;
    if (progress === BOARD.FINISH_PROGRESS) return 3;
    // A yard release has its own priority, even though starting squares are safe.
    if (piece === 'yard') return 1;
    if (SAFE_CELLS.has(BOARD.trackCoordinate(player.color, progress)?.join(','))) return 2;
    return 0;
  });
  const best = Math.max(...priorities);
  const choices = legal.filter((_, index) => priorities[index] === best);
  return choices[Math.floor(Math.random() * choices.length)];
}

export { BOARD, CHARACTERS, COLORS, SAFE_SQUARES, createGame, rollDice, movePiece, getValidMoves, getTrackPosition, advanceTurn, chooseBotMove };

