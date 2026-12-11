const COLORS = ['red', 'green', 'blue', 'yellow'];
const PIECES_PER_PLAYER = 4;
const START_OFFSETS = [0, 13, 26, 39];
const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function getTrackPosition(playerId, piecePosition) {
  if (piecePosition === 'yard' || piecePosition === 'home') return null;
  return (START_OFFSETS[playerId] + piecePosition) % 52;
}

function createGame({ players = 2, colors = COLORS.slice(0, players) } = {}) {
  if (![2, 3, 4].includes(players)) {
    throw new Error('Players must be 2, 3, or 4');
  }
  if (colors.length !== players || new Set(colors).size !== players || colors.some((color) => !COLORS.includes(color))) {
    throw new Error('Each player must select a different valid color');
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'waiting',
    currentPlayer: 0,
    lastRoll: null,
    players: Array.from({ length: players }, (_, index) => ({
      id: index,
      name: `Player ${index + 1}`,
      color: colors[index],
      type: 'human',
      pieces: Array(PIECES_PER_PLAYER).fill('yard'),
      rank: null,
    })),
    rankings: [],
  };
}

function rollDice(game) {
  if (game.status === 'finished') throw new Error('Game is finished');

  game.status = 'playing';
  game.lastRoll = Math.floor(Math.random() * 6) + 1;
  return game.lastRoll;
}

function movePiece(game, playerId, pieceIndex) {
  if (game.status !== 'playing') throw new Error('Roll the dice before moving');
  if (playerId !== game.currentPlayer) throw new Error('It is not this player\'s turn');
  if (!Number.isInteger(pieceIndex) || pieceIndex < 0 || pieceIndex >= PIECES_PER_PLAYER) {
    throw new Error('Invalid piece index');
  }

  const player = game.players[playerId];
  const piece = player.pieces[pieceIndex];
  const roll = game.lastRoll;

  if (piece === 'home') throw new Error('This piece already reached home');
  if (piece === 'yard' && roll !== 6) throw new Error('A 6 is required to leave the yard');

  const nextPosition = piece === 'yard' ? 0 : piece + roll;
  if (nextPosition > 56) throw new Error('This piece cannot move that far');

  player.pieces[pieceIndex] = nextPosition === 56 ? 'home' : nextPosition;

  const landedOn = getTrackPosition(playerId, player.pieces[pieceIndex]);
  if (landedOn !== null && !SAFE_SQUARES.has(landedOn)) {
    game.players.forEach((opponent, opponentId) => {
      if (opponentId === playerId) return;
      opponent.pieces = opponent.pieces.map((opponentPiece) => (
        getTrackPosition(opponentId, opponentPiece) === landedOn ? 'yard' : opponentPiece
      ));
    });
  }
  game.lastRoll = null;

  if (player.pieces.every((currentPiece) => currentPiece === 'home')) {
    player.rank = game.rankings.length + 1;
    game.rankings.push(player.id);
    if (game.rankings.length === game.players.length - 1) game.status = 'finished';
  }

  if (game.status !== 'finished' && roll !== 6) {
    game.currentPlayer = (game.currentPlayer + 1) % game.players.length;
  }

  return game;
}

function getValidMoves(game, playerId) {
  if (!game.players[playerId]) throw new Error('Invalid player');
  if (game.currentPlayer !== playerId) return [];
  if (!Number.isInteger(game.lastRoll)) return [];

  return game.players[playerId].pieces.reduce((validMoves, piece, index) => {
    if (piece === 'home') return validMoves;
    if (piece === 'yard' && game.lastRoll !== 6) return validMoves;
    if (piece !== 'yard' && piece + game.lastRoll > 56) return validMoves;
    validMoves.push(index);
    return validMoves;
  }, []);
}

module.exports = { COLORS, SAFE_SQUARES, createGame, rollDice, movePiece, getValidMoves };

