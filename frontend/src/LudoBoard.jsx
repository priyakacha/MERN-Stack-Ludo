import BOARD from '../../shared/boardModel.json'
import './LudoBoard.css'

const TOKEN_FILES = {
  'Iron Man': 'ironmen.png',
  'Captain America': 'captain america.png',
  'Black Panther': 'black.png',
  Vision: 'vision.png',
}
export const tokenImage = (name) => `/ludo%20token/${encodeURIComponent(TOKEN_FILES[name])}`
const cellKey = (coordinate) => coordinate.join(',')
const starts = new Map(BOARD.startOffsets.map((offset, index) => [
  cellKey(BOARD.track[offset]), BOARD.colorOrder[index],
]))
const safeCells = new Set(BOARD.safeSquares.map((index) => cellKey(BOARD.track[index])))
const yardCells = new Set(BOARD.yards.flat().map(cellKey))
const laneColors = new Map(BOARD.homeLanes.flatMap((lane, index) =>
  lane.map((coordinate) => [cellKey(coordinate), BOARD.colorOrder[index]])))

function cellClass(row, col) {
  if (row < 6 && col < 6) return 'home-cell red'
  if (row < 6 && col > 8) return 'home-cell green'
  if (row > 8 && col < 6) return 'home-cell blue'
  if (row > 8 && col > 8) return 'home-cell yellow'
  if (row >= 6 && row <= 8 && col >= 6 && col <= 8) return 'center-cell'
  const startColor = starts.get(cellKey([row, col]))
  if (startColor) return `path-cell ${startColor}-path`
  const laneColor = laneColors.get(cellKey([row, col]))
  if (laneColor) return `path-cell ${laneColor}-path`
  return 'track-cell'
}

export default function LudoBoard({ game, validPieces = [], onPieceClick }) {
  const occupants = new Map()
  for (const player of game.players) {
    player.pieceCoordinates.forEach((coordinate, index) => {
      const key = cellKey(coordinate)
      if (!occupants.has(key)) occupants.set(key, [])
      occupants.get(key).push({ player, index })
    })
  }

  return <div className="real-board polished-board">
    <div className="board-grid">
      <div className="board-home-panel red" aria-hidden="true" />
      <div className="board-home-panel green" aria-hidden="true" />
      <div className="board-home-panel blue" aria-hidden="true" />
      <div className="board-home-panel yellow" aria-hidden="true" />
      <div className="board-finish" aria-hidden="true" />
      {Array.from({ length: BOARD.size ** 2 }, (_, index) => {
        const row = Math.floor(index / BOARD.size)
        const col = index % BOARD.size
        const key = cellKey([row, col])
        const tokens = occupants.get(key)
        return <div className={cellClass(row, col)} data-cell={key} key={key}>
          {yardCells.has(key) && <span className="board-yard-well" aria-hidden="true" />}
          {safeCells.has(key) && <span className="board-safe-star" aria-hidden="true">★</span>}
          {tokens && <div className="cell-tokens" style={{ '--token-columns': Math.ceil(Math.sqrt(tokens.length)) }}>
            {tokens.map(({ player, index: pieceIndex }) => {
              const selectable = player.id === game.currentPlayer && validPieces.includes(pieceIndex)
              return <button type="button" className={`cell-token ${player.color}-piece`}
                disabled={!selectable} onClick={selectable ? () => onPieceClick(pieceIndex) : undefined}
                data-player={player.id} data-piece={pieceIndex} key={`${player.id}-${pieceIndex}`}
                aria-label={`${player.name} piece ${pieceIndex + 1}`}>
                <img src={tokenImage(player.name)} alt="" />
              </button>
            })}
          </div>}
        </div>
      })}
    </div>
  </div>
}
