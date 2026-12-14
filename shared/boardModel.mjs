import model from './boardModel.json' with { type: 'json' };

const key = ([row, col]) => `${row},${col}`;
const isCoordinate = (coordinate) => Array.isArray(coordinate)
  && coordinate.length === 2
  && coordinate.every((value) => Number.isInteger(value) && value >= 0 && value < model.size);

function colorIndex(color) {
  return model.colorOrder.indexOf(color);
}

function identityIndex(identity) {
  return typeof identity === 'string' ? colorIndex(identity) : identity;
}

function trackCoordinate(identity, progress) {
  const playerId = identityIndex(identity);
  if (!Number.isInteger(playerId) || playerId < 0 || playerId >= 4) return null;
  if (!Number.isInteger(progress) || progress < 0 || progress >= model.progress.trackStart + model.track.length) return null;
  return model.track[(model.startOffsets[playerId] + progress) % model.track.length];
}

function coordinateFor(identity, progress) {
  const playerId = identityIndex(identity);
  if (!Number.isInteger(playerId) || playerId < 0 || playerId >= 4) return null;
  if (progress === 'yard') return null;
  if (progress === 'home' || progress === model.progress.finish) return model.finish;
  if (!Number.isInteger(progress) || progress < 0 || progress >= model.progress.finish) return null;
  if (progress < model.track.length) return trackCoordinate(playerId, progress);
  return model.homeLanes[playerId][progress - model.progress.laneStart] || null;
}

function routeFor(identity) {
  return Array.from({ length: model.progress.finish + 1 }, (_, progress) => coordinateFor(identity, progress));
}

function trackIndexFor(identity, progress) {
  const coordinate = trackCoordinate(identity, progress);
  return coordinate ? model.track.findIndex((cell) => key(cell) === key(coordinate)) : null;
}

export default {
  ...model,
  BOARD_SIZE: model.size,
  TRACK_LENGTH: model.track.length,
  LANE_LENGTH: model.homeLanes[0].length,
  FINISH_PROGRESS: model.progress.finish,
  colorIndex,
  coordinateFor,
  routeFor,
  trackCoordinate,
  trackIndexFor,
  isCoordinate,
};
