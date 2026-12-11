import { useEffect, useState } from 'react'
import './App.css'

const API = 'http://localhost:5000/api'
const COLORS = ['red', 'green', 'blue', 'yellow']
const TOKEN_FILES = ['ironmen.png', 'captain america.png', 'black.png', 'vision.png']
const CHARACTER_NAMES = ['Iron Man', 'Captain America', 'Black Panther', 'Vision']

function App() {
  const [game, setGame] = useState(null)
  const [players, setPlayers] = useState(4)
  const [selectedCharacters, setSelectedCharacters] = useState([])
  const [colors, setColors] = useState(['red', 'green', 'blue', 'yellow'])
  const [validPieces, setValidPieces] = useState([])
  const [message, setMessage] = useState('Create a game to begin.')
  const [loading, setLoading] = useState(false)
  const [screen, setScreen] = useState(() => localStorage.getItem('ludo-screen') || 'menu')

  useEffect(() => {
    localStorage.setItem('ludo-screen', screen)
  }, [screen])

  async function createGame() {
    setLoading(true)
    try {
      const response = await fetch(`${API}/games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ players, colors: colors.slice(0, players) }) })
      const nextGame = await response.json()
      if (!response.ok) throw new Error(nextGame.error)
      setGame(nextGame); setValidPieces([]); setMessage('Game created. Player 1 can roll the dice.')
    } catch (error) { setMessage(`Backend error: ${error.message}`) } finally { setLoading(false) }
  }

  async function rollDice() {
    const response = await fetch(`${API}/games/${game.id}/roll`, { method: 'POST' })
    const result = await response.json()
    if (!response.ok) return setMessage(result.error)
    setGame(result.game)
    const playerName = game.players[game.currentPlayer].name
    const availableMoves = result.validMoves || []
    setValidPieces(availableMoves)
    setMessage(availableMoves.length ? `${playerName} rolled ${result.value}. Select a highlighted piece.` : `${playerName} rolled ${result.value}. No legal move; turn passed.`)
  }

  async function movePiece(pieceIndex) {
    const response = await fetch(`${API}/games/${game.id}/move`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playerId: game.currentPlayer, pieceIndex }) })
    const nextGame = await response.json()
    if (!response.ok) return setMessage(nextGame.error)
    setGame(nextGame); setValidPieces([]); setMessage('Piece moved. Roll again to continue.')
  }

  if (screen === 'menu') return <main className="menu-shell"><section className="menu-board"><div className="board-surface"><div className="board-inlay"><div className="quadrant red-zone">● ●<br />● ●</div><div className="quadrant green-zone">● ●<br />● ●</div><div className="track"><span className="red-track" /><span className="green-track" /><span className="blue-track" /><span className="yellow-track" /><b>◆</b></div><div className="quadrant blue-zone">● ●<br />● ●</div><div className="quadrant yellow-zone">● ●<br />● ●</div></div></div></section><section className="menu-content"><p className="eyebrow">WELCOME TO</p><h1><i><span className="l-red">L</span><span className="l-green">U</span><span className="l-blue">D</span><span className="l-yellow">O</span></i></h1><button className="menu-button play" onClick={() => setScreen('players')}>▶ <strong>PLAY</strong></button><button className="menu-button settings" onClick={() => setMessage('Settings will be added next.')}>⚙ <strong>SETTINGS</strong></button><button className="menu-button exit" onClick={() => setMessage('Exit is not available in a browser.')}>↪ <strong>EXIT</strong></button><p className="menu-note">{message}</p></section></main>

  if (screen === 'players') return <main className="selection-shell"><button className="selection-back" onClick={() => setScreen('menu')}>BACK</button><div className="selection-title"><h1>Select Players</h1><p>Choose the number of players</p></div><section className="player-options">{[2, 3, 4].map((count) => <button className={`player-option ${players === count ? 'chosen' : ''}`} onClick={() => setPlayers(count)} key={count}><strong>{count} Players</strong><div className="token-row">{TOKEN_FILES.slice(0, count).map((file) => <img className="player-token-image" src={`/ludo%20token/${encodeURIComponent(file)}`} alt="Ludo player token" key={file} />)}</div><small>Play with<br />{count - 1} more player{count > 2 ? 's' : ''}</small>{players === count && <b className="checkmark">✓</b>}</button>)}</section><button className="next-button" onClick={() => { setSelectedCharacters([]); setScreen('characters') }}>Next&nbsp; ›</button></main>

  if (screen === 'characters') return <main className="selection-shell character-shell"><button className="selection-back" onClick={() => setScreen('players')}>BACK</button><div className="selection-title"><h1>Select Characters</h1><p>Choose {players} character{players > 1 ? 's' : ''}</p></div><section className="character-options">{TOKEN_FILES.map((file, index) => { const selected = selectedCharacters.includes(index); const canSelect = selected || selectedCharacters.length < players; return <button className={`character-card ${selected ? 'character-selected' : ''} ${!canSelect ? 'character-disabled' : ''}`} onClick={() => { if (!canSelect) return; setSelectedCharacters(selected ? selectedCharacters.filter((value) => value !== index) : [...selectedCharacters, index]) }} key={file}><strong>{selected ? `Player ${selectedCharacters.indexOf(index) + 1}` : 'Available'}</strong><img src={`/ludo%20token/${encodeURIComponent(file)}`} alt={CHARACTER_NAMES[index]} /><h2>{CHARACTER_NAMES[index]}</h2><span>{selected ? 'Selected' : 'Choose character'}</span>{selected && <b className="character-check">✓</b>}</button> })}</section><button className="next-button" disabled={selectedCharacters.length !== players} onClick={() => { createGame(); setScreen('game') }}>Start Game&nbsp; ›</button></main>

  return <main className="app-shell">
    <div className="selection-actions"><button className="back-button" onClick={() => setScreen('players')}>← BACK</button><button className="exit-selection" onClick={() => setScreen('menu')}>EXIT</button></div><p className="eyebrow">OFFLINE LUDO</p><h1>Choose your game</h1>
    <p className="subtitle">This screen connects the browser to your local Ludo backend.</p>
    {!game ? <section className="card setup-card"><h2>Choose players and colors</h2><label htmlFor="players">Number of players</label><select id="players" value={players} onChange={(event) => setPlayers(Number(event.target.value))}><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option></select>{colors.slice(0, players).map((color, index) => <label className="color-choice" key={index}>Player {index + 1}<select value={color} onChange={(event) => { const next = [...colors]; next[index] = event.target.value; setColors(next) }}>{COLORS.map((option) => <option value={option} key={option}>{option}</option>)}</select></label>)}{new Set(colors.slice(0, players)).size !== players && <p className="form-error">Each player must choose a different color.</p>}<button onClick={createGame} disabled={loading || new Set(colors.slice(0, players)).size !== players}>{loading ? 'Creating...' : 'Start game'}</button></section> : <section className="card game-card"><div className="turn-banner">{game.players[game.currentPlayer].name}'s Turn</div><div className="play-board"><div className="play-zone red-zone">● ●<br />● ●</div><div className="play-zone green-zone">● ●<br />● ●</div><div className="play-track"><b>◆</b></div><div className="play-zone blue-zone">● ●<br />● ●</div><div className="play-zone yellow-zone">● ●<br />● ●</div></div>
      <div className="game-header"><div><span className="label">GAME ID</span><code>{game.id}</code></div><span className="status">{game.status} · {game.players[game.currentPlayer].name}'s turn</span></div><p className="message">{message}</p>
      <div className="players-grid">{game.players.map((player) => <article className={`player ${player.color}`} key={player.id}><span className="token">●</span><strong>{player.name}</strong><small>{player.color}</small><div className="pieces">{player.pieces.map((piece, index) => <button className={validPieces.includes(index) && player.id === game.currentPlayer ? 'piece selectable' : 'piece'} disabled={!validPieces.includes(index) || player.id !== game.currentPlayer} onClick={() => movePiece(index)} key={index}>{piece === 'yard' ? 'Y' : piece === 'home' ? 'H' : piece}</button>)}</div></article>)}</div>
      <button className="roll-button" onClick={rollDice} disabled={game.status === 'finished' || game.lastRoll !== null}>Roll dice</button><button className="reset-button" onClick={() => setGame(null)}>New game</button>
    </section>}
    <p className="connection">{message}</p>
  </main>
}

export default App
