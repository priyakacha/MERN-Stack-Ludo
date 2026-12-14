import { BOARD, chooseBotMove, getValidMoves, movePiece, rollDice } from './ludoEngine.mjs';

function gameSnapshot(game) {
  return {
    ...game,
    revision: game.revision ?? 0,
    validMoves: getValidMoves(game, game.currentPlayer),
    players: game.players.map((player) => ({
      ...player,
      pieceCoordinates: player.pieces.map((piece, index) => piece === 'yard'
        ? BOARD.yards[BOARD.colorIndex(player.color)][index]
        : BOARD.coordinateFor(player.color, piece)),
    })),
  };
}

// A retried bot request must only be accepted against the exact snapshot that scheduled it.
function checkBotAction(game, revision) {
  const botTurn = game.players[game.currentPlayer]?.type === 'bot';
  return revision === undefined ? !botTurn :
    botTurn && Number.isInteger(revision) && revision === (game.revision ?? 0);
}

class BotActionConflict extends Error {
  constructor() {
    super('The turn changed or is controlled by a bot');
  }
}

function rollCommand(game, action) {
  if (!checkBotAction(game, action?.botRevision)) throw new BotActionConflict();

  const result = rollDice(game);
  game.displayedRoll = result.value;
  game.revision = (game.revision ?? 0) + 1;
  return result;
}

function moveCommand(game, action) {
  if (!checkBotAction(game, action?.botRevision)) throw new BotActionConflict();

  const isBot = action?.botRevision !== undefined;
  const playerId = isBot ? game.currentPlayer : Number(action.playerId);
  const pieceIndex = isBot ? chooseBotMove(game) : Number(action.pieceIndex);
  const player = game.players[playerId];
  const from = player?.pieces[pieceIndex];
  const rolledValue = game.lastRoll;
  movePiece(game, playerId, pieceIndex);
  const to = player.pieces[pieceIndex];
  const firstStep = from === 'yard' ? 0 : from + 1;
  const lastStep = to === 'home' ? BOARD.FINISH_PROGRESS : to;
  const movementPath = Array.from({ length: lastStep - firstStep + 1 }, (_, index) =>
    BOARD.coordinateFor(player.color, firstStep + index));
  game.displayedRoll = rolledValue;
  game.revision = (game.revision ?? 0) + 1;
  return { movementPath, movedPieceIndex: pieceIndex };
}

export { BotActionConflict, gameSnapshot, rollCommand, moveCommand };
