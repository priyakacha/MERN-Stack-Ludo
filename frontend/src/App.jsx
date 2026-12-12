import { useEffect, useState } from 'react'
import './App.css'
import GameplayScreen from './GameplayScreen'

const API = 'http://localhost:5000/api'
const TOKEN_FILES = ['ironmen.png', 'captain america.png', 'black.png', 'vision.png']
const CHARACTER_NAMES = ['Iron Man', 'Captain America', 'Black Panther', 'Vision']
const DEFAULT_CHARACTER_COLORS = ['blue', 'green', 'red', 'yellow']

function App() {
  const [resumeId] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ludo-game') || 'null')?.id } catch { return null }
  })
  const [game, setGame] = useState(null)
  const [restoring, setRestoring] = useState(Boolean(resumeId))
  const [restoreError, setRestoreError] = useState('')
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [players, setPlayers] = useState(4)
  const [selectedCharacters, setSelectedCharacters] = useState(() => { try { return JSON.parse(localStorage.getItem('ludo-characters') || '[]') } catch { return [] } })
  const [validPieces, setValidPieces] = useState([])
  const [displayedRoll, setDisplayedRoll] = useState(null)
  const [rolling, setRolling] = useState(false)
  const [message, setMessage] = useState('Create a game to begin.')
  const [loading, setLoading] = useState(false)
  const [screen, setScreen] = useState(() => {
    const savedScreen = localStorage.getItem('ludo-screen')
    return savedScreen === 'game' && !resumeId ? 'players' : savedScreen || 'menu'
  })

  useEffect(() => {
    if (!resumeId) return
    const controller = new AbortController()
    async function restore() {
      try {
        const response = await fetch(`${API}/games/${encodeURIComponent(resumeId)}`, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (response.status === 404) {
          localStorage.removeItem('ludo-game')
          setMessage('This saved game is no longer available. You can start a new game.')
          setScreen('players')
          return
        }
        if (!response.ok) throw new Error('Could not load saved game')
        const snapshot = await response.json()
        if (controller.signal.aborted) return
        setGame(snapshot)
        setValidPieces(snapshot.validMoves)
        setDisplayedRoll(snapshot.displayedRoll ?? snapshot.lastRoll)
        setMessage('')
        setScreen('game')
      } catch {
        if (!controller.signal.aborted) setRestoreError('Could not load your saved game. Try again when the local backend is available.')
      } finally {
        if (!controller.signal.aborted) setRestoring(false)
      }
    }
    restore()
    return () => controller.abort()
  }, [resumeId, restoreAttempt])

  useEffect(() => {
    localStorage.setItem('ludo-screen', screen)
  }, [screen])

  useEffect(() => {
    if (game) localStorage.setItem('ludo-game', JSON.stringify({ id: game.id }))
  }, [game])

  useEffect(() => {
    localStorage.setItem('ludo-characters', JSON.stringify(selectedCharacters))
  }, [selectedCharacters])

  async function createGame(characterSelection) {
    setLoading(true)
    try {
      const chosenCharacters = characterSelection.map((index) => CHARACTER_NAMES[index])
      const chosenColors = characterSelection.map((index) => DEFAULT_CHARACTER_COLORS[index])
      const response = await fetch(`${API}/games`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ players, colors: chosenColors, characters: chosenCharacters }) })
      const nextGame = await response.json()
      if (!response.ok) throw new Error(nextGame.error)
      setGame(nextGame); setValidPieces([]); setDisplayedRoll(null); setScreen('game'); setMessage(`${nextGame.players[nextGame.currentPlayer].name} can roll the dice.`)
    } catch (error) { setMessage(`Backend error: ${error.message}`) } finally { setLoading(false) }
  }

  async function rollDice() {
    if (rolling || game.lastRoll !== null) return
    setRolling(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 650))
      const response = await fetch(`${API}/games/${game.id}/roll`, { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setGame(result.game)
      setDisplayedRoll(result.value)
      setValidPieces(result.validMoves)
      const playerName = game.players[game.currentPlayer].name
      if (result.thirdSix) setMessage(`${playerName} rolled a third six. Turn passed.`)
      else if (result.validMoves.length) setMessage(`${playerName} rolled ${result.value}. Select a highlighted piece.`)
      else setMessage(`${playerName} rolled ${result.value}. No legal move; turn passed.`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setRolling(false)
    }
  }

  async function movePiece(pieceIndex) {
    const response = await fetch(`${API}/games/${game.id}/move`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ playerId: game.currentPlayer, pieceIndex }) })
    const nextGame = await response.json()
    if (!response.ok) return setMessage(nextGame.error)
    setGame(nextGame); setValidPieces([]); setDisplayedRoll(null); setMessage(nextGame.currentPlayer === game.currentPlayer ? 'Piece moved. Roll again.' : `${nextGame.players[nextGame.currentPlayer].name}'s turn.`)
  }

  if (restoring || restoreError) return <main className="app-shell">
    {restoring ? <p role="status">Restoring game…</p> : <>
      <p role="alert">{restoreError}</p>
      <button onClick={() => {
        setRestoreError('')
        setRestoring(true)
        setRestoreAttempt((attempt) => attempt + 1)
      }}>Retry</button>
    </>}
  </main>

  if (screen === 'menu') return <main className="menu-shell"><section className="menu-board"><div className="board-surface"><div className="board-inlay"><div className="quadrant red-zone">● ●<br />● ●</div><div className="quadrant green-zone">● ●<br />● ●</div><div className="track"><span className="red-track" /><span className="green-track" /><span className="blue-track" /><span className="yellow-track" /><b>◆</b></div><div className="quadrant blue-zone">● ●<br />● ●</div><div className="quadrant yellow-zone">● ●<br />● ●</div></div></div></section><section className="menu-content"><p className="eyebrow">WELCOME TO</p><h1><i><span className="l-red">L</span><span className="l-green">U</span><span className="l-blue">D</span><span className="l-yellow">O</span></i></h1><button className="menu-button play" onClick={() => setScreen('players')}>▶ <strong>PLAY</strong></button><button className="menu-button settings" onClick={() => setMessage('Settings will be added next.')}>⚙ <strong>SETTINGS</strong></button><button className="menu-button exit" onClick={() => setMessage('Exit is not available in a browser.')}>↪ <strong>EXIT</strong></button><p className="menu-note">{message}</p></section></main>

  if (screen === 'players') return <main className="selection-shell"><button className="selection-back" onClick={() => setScreen('menu')}>BACK</button><div className="selection-title"><h1>Select Players</h1><p>Choose the number of players</p></div>{message.startsWith('This saved game') && <p role="status">{message}</p>}<section className="player-options">{[2, 3, 4].map((count) => <button className={`player-option ${players === count ? 'chosen' : ''}`} onClick={() => setPlayers(count)} key={count}><strong>{count} Players</strong><div className="token-row">{TOKEN_FILES.slice(0, count).map((file) => <img className="player-token-image" src={`/ludo%20token/${encodeURIComponent(file)}`} alt="Ludo player token" key={file} />)}</div><small>Play with<br />{count - 1} more player{count > 2 ? 's' : ''}</small>{players === count && <b className="checkmark">✓</b>}</button>)}</section><button className="next-button" onClick={() => { setSelectedCharacters([]); setScreen('characters') }}>Next&nbsp; ›</button></main>

  if (screen === 'characters') return <main className="selection-shell character-shell"><button className="selection-back" onClick={() => setScreen('players')}>BACK</button><div className="selection-title"><h1>Select Characters</h1><p>Choose {players} character{players > 1 ? 's' : ''}</p></div><section className="character-options">{TOKEN_FILES.map((file, index) => { const selected = selectedCharacters.includes(index); const canSelect = selected || selectedCharacters.length < players; return <button className={`character-card ${selected ? 'character-selected' : ''} ${!canSelect ? 'character-disabled' : ''}`} onClick={() => { if (!canSelect) return; setSelectedCharacters(selected ? selectedCharacters.filter((value) => value !== index) : [...selectedCharacters, index]) }} key={file}><strong>{selected ? `Player ${selectedCharacters.indexOf(index) + 1}` : 'Available'}</strong><img src={`/ludo%20token/${encodeURIComponent(file)}`} alt={CHARACTER_NAMES[index]} /><h2>{CHARACTER_NAMES[index]}</h2><span>{DEFAULT_CHARACTER_COLORS[index]}</span>{selected && <b className="character-check">✓</b>}</button> })}</section><button className="next-button" disabled={loading || selectedCharacters.length !== players} onClick={() => createGame(selectedCharacters)}>Start Game&nbsp; ›</button></main>

  if (!game) return <main className="app-shell"><button onClick={() => setScreen('players')}>Select Players</button></main>

  return <GameplayScreen game={game} validPieces={validPieces} displayedRoll={displayedRoll}
    rolling={rolling} message={message} onRoll={rollDice} onMove={movePiece}
    onBack={() => setScreen('players')} onExit={() => setScreen('menu')} onNewGame={() => {
      localStorage.removeItem('ludo-game')
      setGame(null)
      setScreen('players')
    }} />
}

export default App
