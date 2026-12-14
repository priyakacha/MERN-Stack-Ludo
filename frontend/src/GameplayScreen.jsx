import { useLayoutEffect, useRef } from 'react'
import LudoBoard, { tokenImage } from './LudoBoard'
import './GameplayScreen.css'
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]
const TOP_SEATS = ['red', 'green']
const BOTTOM_SEATS = ['blue', 'yellow']

function useBoardSeatSpacing(players) {
  const arenaRef = useRef(null)

  useLayoutEffect(() => {
    const arena = arenaRef.current
    const board = arena.querySelector('.polished-board')
    const seats = [...arena.querySelectorAll('.table-seat')]
    const desktop = window.matchMedia('(min-width: 1081px)')
    const corners = [...board.querySelectorAll('.board-edge-point')]

    function alignSeats() {
      if (!desktop.matches) {
        seats.forEach((seat) => seat.style.removeProperty('--seat-shift'))
        return
      }
      const [topLeft, bottomLeft, topRight, bottomRight] = corners.map((corner) => corner.getBoundingClientRect())
      for (const seat of seats) {
        const leftSide = seat.matches('.seat-red, .seat-blue')
        const [top, bottom] = leftSide ? [topLeft, bottomLeft] : [topRight, bottomRight]
        const rect = seat.getBoundingClientRect()
        // The projected board widens toward the bottom. Use the closest edge across the card's height.
        const fraction = Math.max(0, Math.min(1, (rect.bottom - top.y) / (bottom.y - top.y)))
        const boardEdge = top.x + (bottom.x - top.x) * fraction
        const clearance = 24
        const previousShift = Number.parseFloat(seat.style.getPropertyValue('--seat-shift')) || 0
        const cardEdge = (leftSide ? rect.right : rect.left) - previousShift
        const target = boardEdge + (leftSide ? -clearance : clearance)
        seat.style.setProperty('--seat-shift', `${target - cardEdge}px`)
      }
    }

    const observer = new ResizeObserver(alignSeats)
    for (const element of [arena, board, ...seats]) observer.observe(element)
    desktop.addEventListener('change', alignSeats)
    alignSeats()
    return () => {
      observer.disconnect()
      desktop.removeEventListener('change', alignSeats)
    }
  }, [players])

  return arenaRef
}

function PlayerCard({ player, active }) {
  const portrait = tokenImage(player.name)
  return <article className={`table-player team-${player.color}${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined}>
    <div className="table-avatar"><img src={portrait} alt="" /></div>
    <div className="table-player-info">
      <h2>{player.name}</h2>
      <div className="table-player-meta">{player.color} · {player.type === 'bot' ? 'BOT' : 'Human'}</div>
      <div className="table-miniatures">
        {player.pieces.map((piece, index) => {
          const state = piece === 'home' ? 'Finished' : piece === 'yard' ? 'In yard' : 'On board'
          return <span className={`table-miniature${piece === 'home' ? ' is-home' : ''}`}
            title={state} aria-label={`Token ${index + 1}: ${state}`} role="img" key={index}>
            <img src={portrait} alt="" />
          </span>
        })}
      </div>
    </div>
  </article>
}

export default function GameplayScreen({ game, validPieces, displayedRoll, rolling, moving, movement, message, onRoll, onMove, reduceMotion, onBack, settings, botError, onRetryBot }) {
  const arenaRef = useBoardSeatSpacing(game.players)
  const finished = game.status === 'finished'
  const current = game.players.find((player) => player.id === game.currentPlayer)
  const botTurn = current?.type === 'bot'
  const bannerPlayer = finished && game.winner ? game.winner : current
  const headline = finished ? 'Game Over' : `${current.name}’s Turn`
  const instruction = finished ? 'Final results' : rolling ? 'Rolling the dice…' : moving ? 'Moving token…' :
    botTurn ? 'Bot thinking…' : validPieces.length && game.lastRoll !== null ? 'Choose a glowing token.' : 'Click the die to roll.'
  function seat(color) {
    const player = game.players.find((entry) => entry.color === color)
    return player && <div className={`table-seat seat-${color}`} key={color}>
      <PlayerCard player={player} active={!finished && player.id === game.currentPlayer} />
      <span className={`table-seat-connector team-${color}`} aria-hidden="true" />
    </div>
  }

  return <main className="gameplay-table">
    <button type="button" className="selection-back" onClick={onBack}>Back</button>
    {settings}
    <header className="table-top">
      <div className={`table-plaque table-turn team-${bannerPlayer.color}`}>
        <img src={tokenImage(bannerPlayer.name)} alt="" />
        <div>
          <h1>{headline}</h1>
          {botTurn && !finished && <div className="table-turn-bot">{rolling ? 'BOT ROLLING…' : moving ? 'BOT MOVING…' : botError ? 'BOT PAUSED' : 'BOT THINKING…'}</div>}
          {game.winner && <div className="table-winner" role="status">{game.winner.name} ({game.winner.color}) wins!</div>}
        </div>
      </div>
    </header>
    <section className="table-arena" aria-label="Ludo match" ref={arenaRef}>
      {TOP_SEATS.map(seat)}
      <div className="table-board">
        <LudoBoard game={game} validPieces={moving || botTurn ? [] : validPieces} onPieceClick={onMove} movement={movement} />
      </div>
      <div className="table-dice">
        <button type="button" className={`table-die${rolling && !reduceMotion ? ' is-rolling' : ''}`}
          disabled={botTurn || rolling || moving || finished || game.lastRoll !== null} onClick={onRoll}
          aria-label={rolling ? 'Rolling dice' : displayedRoll ? `Roll dice. Last result: ${displayedRoll}` : 'Roll dice'}>
          <div className="table-die-face">
            {Array.from({ length: 9 }, (_, index) => <span key={index} className={PIPS[displayedRoll ?? 1]?.includes(index) ? 'die-pip' : undefined} />)}
          </div>
        </button>
      </div>
      {BOTTOM_SEATS.map(seat)}
    </section>

    <footer className="table-status table-plaque" role="status">
      <span className="table-info-icon" aria-hidden="true">i</span>
      <div>
        <strong>{instruction}</strong>
        {botError && <div className="table-status-detail">{botError} <button type="button" onClick={onRetryBot}>Retry bot turn</button></div>}
        {message && <div className="table-status-detail">{message}</div>}
        {game.rankings.length > 1 && <div className="table-status-detail">{game.rankings.map((id) => {
          const player = game.players.find((entry) => entry.id === id)
          return `${player.rank}. ${player.name}`
        }).join(' · ')}</div>}
      </div>
    </footer>
  </main>
}
