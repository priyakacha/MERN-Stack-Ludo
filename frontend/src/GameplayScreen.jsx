import { useEffect, useRef, useState } from 'react'
import LudoBoard, { tokenImage } from './LudoBoard'
import './GameplayScreen.css'

const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]

function PlayerCard({ player, active }) {
  return <article className={`table-player team-${player.color}${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined}>
    <div className="table-avatar"><img src={tokenImage(player.name)} alt="" /></div>
    <div className="table-player-info">
      <h2>{player.name}</h2>
      <div className="table-player-meta">{player.color} · {player.type === 'bot' ? 'Bot' : 'Human'}</div>
      <div className="table-miniatures">
        {player.pieces.map((piece, index) => {
          const state = piece === 'home' ? 'Finished' : piece === 'yard' ? 'In yard' : 'On board'
          return <span className={`table-miniature${piece === 'home' ? ' is-home' : ''}`}
            title={state} aria-label={`Token ${index + 1}: ${state}`} role="img" key={index}>
            <img src={tokenImage(player.name)} alt="" />
          </span>
        })}
      </div>
    </div>
  </article>
}

function tone(context, frequency, start, duration, volume) {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + duration)
}

export default function GameplayScreen({ game, validPieces, displayedRoll, rolling, message, onRoll, onMove, onBack, onExit, onNewGame }) {
  const [sound, setSound] = useState(false)
  const [music, setMusic] = useState(false)
  const audio = useRef(null)

  function audioContext() {
    if (!window.AudioContext) return null
    audio.current ??= new AudioContext()
    void audio.current.resume().catch(() => {})
    return audio.current
  }

  function playCue(frequency) {
    const context = sound && audioContext()
    if (context) tone(context, frequency, context.currentTime, 0.13, 0.07)
  }

  useEffect(() => {
    if (!music || !audio.current) return
    const context = audio.current
    let note = 0
    const melody = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23]
    const interval = setInterval(() => {
      tone(context, melody[note++ % melody.length], context.currentTime, 0.52, 0.035)
    }, 650)
    return () => clearInterval(interval)
  }, [music])

  useEffect(() => () => { void audio.current?.close() }, [])

  const finished = game.status === 'finished'
  const current = game.players.find((player) => player.id === game.currentPlayer)
  const headline = finished ? 'Game Over' : `${current.name}’s Turn`
  const instruction = finished ? 'Ready for another game?' : rolling ? 'Rolling the dice…' :
    validPieces.length && game.lastRoll !== null ? 'Choose a glowing token.' : 'Roll the dice.'
  function card(color) {
    const player = game.players.find((entry) => entry.color === color)
    return player && <PlayerCard player={player} active={!finished && player.id === game.currentPlayer} />
  }

  return <main className="gameplay-table">
    <header className="table-top">
      <button className="table-control table-back" onClick={onBack}>‹ Back</button>
      <div className={`table-plaque table-turn team-${current.color}`}>
        <img src={tokenImage(game.winner?.name ?? current.name)} alt="" />
        <div>
          <h1>{headline}</h1>
          {game.winner && <div className="table-winner" role="status">{game.winner.name} ({game.winner.color}) wins!</div>}
        </div>
      </div>
      <div className="table-toolbar">
        <button className="table-control table-icon" aria-label="Sound effects" aria-pressed={sound}
          onClick={() => setSound(!sound && Boolean(audioContext()))}>
          <img src="/ludo%20setting/volume.png" alt="" />
        </button>
        <button className="table-control table-icon" aria-label="Music" aria-pressed={music}
          onClick={() => setMusic(!music && Boolean(audioContext()))}>
          <img src="/ludo%20setting/music.png" alt="" />
        </button>
        <details className="table-settings">
          <summary className="table-control table-icon" aria-label="Settings">⚙</summary>
          <div className="table-settings-menu">
            <button className="table-control" onClick={onNewGame}>New Game</button>
            <button className="table-control" onClick={onExit}>Main Menu</button>
          </div>
        </details>
      </div>
    </header>

    <section className="table-arena" aria-label="Ludo match">
      <div className="table-seat seat-red">{card('red')}</div>
      <div className="table-seat seat-green">{card('green')}</div>
      <div className="table-board">
        <LudoBoard game={game} validPieces={validPieces} onPieceClick={(piece) => { playCue(520); onMove(piece) }} />
      </div>
      <div className="table-dice">
        <button className="table-roll" disabled={rolling || finished || game.lastRoll !== null}
          onClick={() => { playCue(280); onRoll() }}>{rolling ? 'Rolling…' : 'Roll Dice'}</button>
        <div className={`table-die${rolling ? ' is-rolling' : ''}`} role="img"
          aria-label={rolling ? 'Rolling dice' : displayedRoll ? `Dice result: ${displayedRoll}` : 'Dice ready'}>
          <div className="table-die-face">
            {Array.from({ length: 9 }, (_, index) => <span key={index} className={PIPS[displayedRoll ?? 1]?.includes(index) ? 'die-pip' : undefined} />)}
          </div>
        </div>
      </div>
      <div className="table-seat seat-blue">{card('blue')}</div>
      <div className="table-seat seat-yellow">{card('yellow')}</div>
    </section>

    <footer className="table-status table-plaque" role="status">
      <span className="table-info-icon" aria-hidden="true">i</span>
      <div>
        <strong>{instruction}</strong>
        {message && <div className="table-status-detail">{message}</div>}
        {game.rankings.length > 1 && <div className="table-status-detail">{game.rankings.map((id) => {
          const player = game.players.find((entry) => entry.id === id)
          return `${player.rank}. ${player.name}`
        }).join(' · ')}</div>}
      </div>
    </footer>
  </main>
}
