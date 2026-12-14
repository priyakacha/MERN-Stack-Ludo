import { useLayoutEffect, useRef } from 'react'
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

function centerInGrid(element, grid) {
  let x = element.offsetWidth / 2
  let y = element.offsetHeight / 2
  for (let node = element; node && node !== grid; node = node.offsetParent) {
    x += node.offsetLeft
    y += node.offsetTop
  }
  return [x, y]
}

function MovingToken({ movement, player }) {
  const layer = useRef(null)
  const token = useRef(null)
  const returnLayers = useRef([])

  useLayoutEffect(() => {
    const element = layer.current
    const grid = element.parentElement
    const source = grid.querySelector('.cell-token.is-in-motion')
    const destinations = movement.cells.map((cell) => grid.querySelector(`[data-cell="${cellKey(cell)}"]`))
    if (!source || destinations.some((cell) => !cell) || !element.animate || !grid.clientWidth || !grid.clientHeight) {
      if (movement.captured.length) movement.onCapture(false)
      movement.onDone()
      return
    }

    const stepMs = 200
    const landing = 0.78
    const count = destinations.length
    const duration = count * stepMs
    const position = (element) => {
      const [x, y] = centerInGrid(element, grid)
      return `translate(${x / grid.clientWidth * 100}%, ${y / grid.clientHeight * 100}%)`
    }
    const frames = [{ offset: 0, transform: position(source), easing: 'ease-in-out' }]
    const startScale = source.offsetWidth / Math.max(1, token.current.offsetWidth)
    const hopFrames = [{ offset: 0, transform: `scale(${startScale})`, easing: 'ease-out' }]

    destinations.forEach((cell, index) => {
      const transform = position(cell)
      frames.push({ offset: (index + landing) / count, transform })
      frames.push({ offset: (index + 1) / count, transform, easing: 'ease-in-out' })
      hopFrames.push(
        { offset: (index + 0.39) / count, transform: 'translateY(-36%) scale(1.06)', easing: 'ease-in' },
        { offset: (index + landing) / count, transform: 'scale(1.08, .9)', easing: 'ease-out' },
        { offset: (index + 0.91) / count, transform: 'translateY(-7%) scale(1.02)', easing: 'ease-in' },
        { offset: (index + 1) / count, transform: 'scale(1)', easing: 'ease-out' },
      )
    })

    const animation = element.animate(frames, { duration, fill: 'both' })
    const hop = token.current.animate(hopFrames, { duration, fill: 'both' })
    let disposed = false
    let lastLanding = -1
    let frameId
    const returns = []
    const hidden = []

    function checkLanding() {
      if (animation.playState === 'idle') return
      const landed = Math.min(count - 1, Math.floor((animation.currentTime ?? 0) / stepMs - landing))
      if (landed > lastLanding) {
        lastLanding = landed
        movement.onLand()
      }
      if (animation.playState !== 'finished') frameId = requestAnimationFrame(checkLanding)
    }

    if (movement.onLand) frameId = requestAnimationFrame(checkLanding)
    async function finish(moved) {
      if (disposed) return
      if (moved && movement.onLand) checkLanding()
      if (movement.captured.length) {
        movement.onCapture(moved)
        if (moved) {
          movement.captured.forEach(({ player, index }, captureIndex) => {
            const from = grid.querySelector(`.cell-token[data-player="${player.id}"][data-piece="${index}"]`)
            const yard = BOARD.yards[BOARD.colorOrder.indexOf(player.color)][index]
            const to = grid.querySelector(`[data-yard-cell="${cellKey(yard)}"]`)
            if (!from || !to) return

            from.classList.add('is-in-motion')
            hidden.push(from)
            const overlay = returnLayers.current[captureIndex]
            returns.push(overlay.animate([
              { transform: position(from), opacity: 1 },
              { transform: position(to), opacity: 1 },
            ], { duration: 300, easing: 'cubic-bezier(.3, .1, .25, 1)', fill: 'forwards' }))
          })
          await Promise.allSettled(returns.map((animation) => animation.finished))
        }
      }
      if (!disposed) movement.onDone()
    }
    animation.finished.then(() => finish(true), () => finish(false))

    return () => {
      disposed = true
      cancelAnimationFrame(frameId)
      animation.cancel()
      hop.cancel()
      returns.forEach((animation) => animation.cancel())
      hidden.forEach((element) => element.classList.remove('is-in-motion'))
    }
  }, [movement])

  return <>
    <span className="board-movement-layer" ref={layer} aria-hidden="true">
      <span className={`board-moving-token ${player.color}-piece`} ref={token}>
        <img src={tokenImage(player.name)} alt="" />
      </span>
    </span>
    {movement.captured.map(({ player, index }, captureIndex) =>
      <span className="board-movement-layer capture-return-layer" key={`${player.id}-${index}`}
        ref={(element) => { returnLayers.current[captureIndex] = element }} aria-hidden="true">
        <span className={`board-moving-token ${player.color}-piece`}>
          <img src={tokenImage(player.name)} alt="" />
        </span>
      </span>)}
  </>
}

export default function LudoBoard({ game, validPieces = [], onPieceClick, movement }) {
  const occupants = new Map()
  const finishers = new Map(BOARD.colorOrder.map((color) => [color, []]))
  const activePlayer = game.status === 'finished' ? null : game.players.find((player) => player.id === game.currentPlayer)
  for (const player of game.players) {
    const yard = BOARD.yards[BOARD.colorOrder.indexOf(player.color)]
    player.pieceCoordinates.forEach((coordinate, index) => {
      const progress = player.pieces[index]
      if (progress === 'home') {
        finishers.get(player.color).push({ player, index, finished: true })
        return
      }
      const key = cellKey(progress === 'yard' ? yard[index] : coordinate)
      if (!occupants.has(key)) occupants.set(key, [])
      occupants.get(key).push({ player, index, finished: false })
    })
  }

  function renderTokens(tokens) {
    if (!tokens?.length) return null
    return <div className="cell-tokens" style={{ '--token-columns': Math.ceil(Math.sqrt(tokens.length)) }}>
      {tokens.map(({ player, index: pieceIndex, finished }) => {
        const animating = movement?.playerId === player.id && movement.pieceIndex === pieceIndex
        const selectable = !finished && !movement && player.id === game.currentPlayer && validPieces.includes(pieceIndex)
        return <button type="button" className={`cell-token ${player.color}-piece${animating ? ' is-in-motion' : ''}${finished ? ' is-finished' : ''}`}
          disabled={!selectable} onClick={selectable ? () => onPieceClick(pieceIndex) : undefined}
          data-player={player.id} data-piece={pieceIndex} key={`${player.id}-${pieceIndex}`}
          aria-label={`${player.name} piece ${pieceIndex + 1}${finished ? ', finished' : ''}`}>
          <img src={tokenImage(player.name)} alt="" />
        </button>
      })}
    </div>
  }

  return <div className="real-board polished-board">
    {['top-left', 'bottom-left', 'top-right', 'bottom-right'].map((corner) =>
      <span key={corner} className={`board-edge-point ${corner}`} aria-hidden="true" />)}
    <div className="board-grid">
      {BOARD.colorOrder.map((color, index) => <div className={`board-home-panel ${color}${activePlayer?.color === color ? ' is-active-home' : ''}`} key={color}>
        <div className="board-yard-layout">
          {BOARD.yards[index].map((coordinate) => {
            const key = cellKey(coordinate)
            return <div className="board-cell-slot board-yard-well" data-yard-cell={key} key={key}>
              {renderTokens(occupants.get(key))}
            </div>
          })}
        </div>
      </div>)}
      <div className="board-finish">
        {BOARD.colorOrder.map((color) => <div className={`board-finish-tokens finish-${color}`} key={color}>
          {renderTokens(finishers.get(color))}
        </div>)}
      </div>
      {movement && <MovingToken movement={movement} player={activePlayer} />}
      {Array.from({ length: BOARD.size ** 2 }, (_, index) => {
        const row = Math.floor(index / BOARD.size)
        const col = index % BOARD.size
        const key = cellKey([row, col])
        const className = cellClass(row, col)
        const tokens = className.startsWith('home-cell ') ? null : occupants.get(key)
        return <div className={className} data-cell={key} key={key}>
          {safeCells.has(key) && <span className="board-safe-star" aria-hidden="true">★</span>}
          {tokens && <div className="board-cell-slot">{renderTokens(tokens)}</div>}
        </div>
      })}
    </div>
  </div>
}
