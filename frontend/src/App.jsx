import { useEffect, useEffectEvent, useRef, useState } from 'react'
import './App.css'
import GameplayScreen from './GameplayScreen'
import FinalResults from './FinalResults'
import { playCaptureCue, playDiceRattle, playMoveCue, playTokenLanding, stopMoveCue, unlockGameplaySounds, useGameplaySoundSettings } from './gameplaySounds'
import SettingsControl from './SettingsPage'
import useBackgroundMusic, { MUSIC_SETTINGS_KEY, readMusicSettings } from './useBackgroundMusic'

import { httpGameClient } from './game/httpGameClient'
import { createLocalGameClient } from './game/localGameClient'

const localMode = import.meta.env.VITE_GAME_MODE === 'local'
const gameClient = localMode ? createLocalGameClient() : httpGameClient
const setupKey = (key) => localMode ? `ludo-local-${key}` : `ludo-${key}`
const TOKEN_FILES = ['ironmen.png', 'captain america.png', 'black.png', 'vision.png']
const CHARACTER_NAMES = ['Iron Man', 'Captain America', 'Black Panther', 'Vision']
const DEFAULT_CHARACTER_COLORS = ['blue', 'green', 'red', 'yellow']

function App() {
  const exitDialog = useRef(null)
  const menuExitDialog = useRef(null)
  const [windowExitConfirmed, setWindowExitConfirmed] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [botError, setBotError] = useState('')
  const [exitError, setExitError] = useState('')
  const [moving, setMoving] = useState(false)
  const [movement, setMovement] = useState(null)
  const actionInProgress = useRef(false)
  const [reduceMotion] = useState(() => localStorage.getItem('ludo-reduce-motion') === 'true')
  const [savedMusic, setSavedMusic] = useState(readMusicSettings)
  const [draftMusic, setDraftMusic] = useState(null)
  const musicSettings = draftMusic ?? savedMusic
  useBackgroundMusic({ ...musicSettings, enabled: musicSettings.enabled && !windowExitConfirmed })
  useGameplaySoundSettings(musicSettings.volume)
  const settingsProps = {
    settings: draftMusic ?? savedMusic,
    onOpen: () => setDraftMusic(savedMusic),
    onChange: setDraftMusic,
    onDiscard: () => setDraftMusic(null),
    onSave() {
      const settings = draftMusic ?? savedMusic
      localStorage.setItem(MUSIC_SETTINGS_KEY, JSON.stringify(settings))
      setSavedMusic(settings)
      setDraftMusic(null)
    },
  }
  const [resumeId] = useState(() => {
    if (localMode) return null
    try { return JSON.parse(localStorage.getItem('ludo-game') || 'null')?.id } catch { return null }
  })
  const [game, setGame] = useState(null)
  const botTurn = game?.status !== 'finished' && game?.players[game.currentPlayer]?.type === 'bot'
  const [restoring, setRestoring] = useState(localMode || Boolean(resumeId))
  const [restoreError, setRestoreError] = useState('')
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [players, setPlayers] = useState(() => {
    const saved = Number(localStorage.getItem(setupKey('player-count')))
    return [2, 3, 4].includes(saved) ? saved : null
  })
  const [humanCount, setHumanCount] = useState(() => {
    const saved = Number(localStorage.getItem(setupKey('human-count')))
    return Number.isInteger(saved) && saved >= 1 && saved <= players ? saved : null
  })
  const playerTypes = humanCount === null ? [] : Array.from({ length: players }, (_, index) =>
    index < humanCount ? 'human' : 'bot')
  const botCount = playerTypes.length - (humanCount ?? 0)
  const [selectedCharacters, setSelectedCharacters] = useState(() => { try { return JSON.parse(localStorage.getItem(setupKey('characters')) || '[]') } catch { return [] } })
  const [validPieces, setValidPieces] = useState([])
  const [displayedRoll, setDisplayedRoll] = useState(null)
  const [rolling, setRolling] = useState(false)
  const [message, setMessage] = useState('Create a game to begin.')
  const [loading, setLoading] = useState(false)
  const [screen, setScreen] = useState(() => {
    const savedScreen = localStorage.getItem(setupKey('screen'))
    if (resumeId) return 'game'
    if (players !== null && savedScreen === 'characters' && humanCount !== null) return 'characters'
    if (players !== null && ['combinations', 'characters'].includes(savedScreen)) return 'combinations'
    if (savedScreen === 'players' || savedScreen === 'combinations' || savedScreen === 'characters') return 'players'
    return 'menu'
  })

  useEffect(() => {
    if (!localMode && !resumeId) return
    const controller = new AbortController()
    async function restore() {
      try {
        const response = await (localMode
          ? gameClient.loadActive({ signal: controller.signal })
          : gameClient.load(resumeId, { signal: controller.signal }))
        if (controller.signal.aborted) return
        if (response.status === 404) {
          if (localMode) return
          localStorage.removeItem('ludo-game')
          setMessage('This saved game is no longer available. You can start a new game.')
          setScreen('menu')
          return
        }
        if (!response.ok) throw new Error('Could not load saved game')
        const snapshot = await response.json()
        if (controller.signal.aborted) return
        setGame(snapshot)
        if (localMode) setScreen('game')
        setValidPieces(snapshot.validMoves)
        setDisplayedRoll(snapshot.displayedRoll ?? snapshot.lastRoll)
        setMessage('')
      } catch {
        if (!controller.signal.aborted) setRestoreError(localMode
          ? 'Could not load your offline game. Check browser storage and try again.'
          : 'Could not load your saved game. Try again when the local backend is available.')
      } finally {
        if (!controller.signal.aborted) setRestoring(false)
      }
    }
    restore()
    return () => controller.abort()
  }, [resumeId, restoreAttempt])

  useEffect(() => {
    localStorage.setItem(setupKey('screen'), screen)
  }, [screen])

  useEffect(() => {
    if (!localMode && game) localStorage.setItem('ludo-game', JSON.stringify({ id: game.id }))
  }, [game])

  useEffect(() => {
    localStorage.setItem(setupKey('characters'), JSON.stringify(selectedCharacters))
    if (players === null) localStorage.removeItem(setupKey('player-count'))
    else localStorage.setItem(setupKey('player-count'), String(players))
    if (humanCount === null) localStorage.removeItem(setupKey('human-count'))
    else localStorage.setItem(setupKey('human-count'), String(humanCount))
  }, [players, humanCount, selectedCharacters])

  function choosePlayerCount(count) {
    if (count === players) return
    setPlayers(count)
    setHumanCount(null)
    setSelectedCharacters([])
  }

  function beginSetup() {
    setPlayers(null)
    setHumanCount(null)
    setSelectedCharacters([])
    setScreen('players')
  }

  function leaveGame(nextScreen) {
    stopMoveCue()
    setBotError('')
    setExitOpen(false)
    if (!localMode) localStorage.removeItem('ludo-game')
    localStorage.setItem(setupKey('screen'), nextScreen)
    setGame(null)
    setValidPieces([])
    setDisplayedRoll(null)
    setPlayers(null)
    setHumanCount(null)
    setSelectedCharacters([])
    setMessage('')
    setScreen(nextScreen)
  }

  async function leaveCompletedGame(nextScreen) {
    if (!localMode) {
      leaveGame(nextScreen)
      return
    }
    if (actionInProgress.current) return
    actionInProgress.current = true
    setExiting(true)
    setExitError('')
    try {
      const response = await gameClient.discard(game.id)
      if (!response.ok) throw new Error()
      leaveGame(nextScreen)
    } catch {
      setExitError('Could not clear the offline save. Try again.')
    } finally {
      actionInProgress.current = false
      setExiting(false)
    }
  }

  async function exitGame() {
    if (exiting || rolling || moving) return
    setExiting(true)
    setExitError('')
    try {
      const response = await gameClient.discard(game.id)
      if (!response.ok) throw new Error('Could not exit the game. Try again or resume.')
      leaveGame('menu')
    } catch {
      setExitError('Could not exit the game. Try again or resume.')
    } finally {
      setExiting(false)
    }
  }

  async function createGame(characterSelection) {
    if (loading || characterSelection.length !== players) return
    unlockGameplaySounds()
    setLoading(true)
    try {
      const chosenCharacters = characterSelection.map((index) => CHARACTER_NAMES[index])
      const chosenColors = characterSelection.map((index) => DEFAULT_CHARACTER_COLORS[index])
      const response = await gameClient.create({ players, colors: chosenColors, characters: chosenCharacters, playerTypes })
      const nextGame = await response.json()
      if (!response.ok) throw new Error(nextGame.error)
      setGame(nextGame); setValidPieces([]); setDisplayedRoll(null); setScreen('game'); setMessage(`${nextGame.players[nextGame.currentPlayer].name} can roll the dice.`)
    } catch (error) { setMessage(`${localMode ? 'Offline error' : 'Backend error'}: ${error.message}`) } finally { setLoading(false) }
  }

  async function rollDice(automated = false) {
    if (automated !== botTurn || actionInProgress.current || exiting || game.lastRoll !== null) return
    actionInProgress.current = true
    setRolling(true)
    let cancelPendingRattle
    try {
      stopMoveCue()
      cancelPendingRattle = playDiceRattle()
      if (!reduceMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await new Promise((resolve) => setTimeout(resolve, 420))
      }
      const response = await gameClient.roll(game.id, automated ? { botRevision: game.revision } : undefined)
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setGame(result.game)
      setDisplayedRoll(result.value)
      setValidPieces(result.validMoves)
      const playerName = game.players[game.currentPlayer].name
      if (result.thirdSix) setMessage(`${playerName} rolled a third six. Turn passed.`)
      else if (result.validMoves.length) setMessage(automated ? `${playerName} rolled ${result.value}.` : `${playerName} rolled ${result.value}. Select a highlighted piece.`)
      else setMessage(`${playerName} rolled ${result.value}. No legal move; turn passed.`)
    } catch (error) {
      if (automated) setBotError(error.message)
      else setMessage(error.message)
    } finally {
      cancelPendingRattle?.()
      actionInProgress.current = false
      setRolling(false)
    }
  }

  async function movePiece(pieceIndex, automated = false) {
    if (automated !== botTurn || actionInProgress.current || exiting ||
      (!automated && !validPieces.includes(pieceIndex))) return
    actionInProgress.current = true
    setMoving(true)
    const animate = !reduceMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stopMoveCue()
    unlockGameplaySounds()
    try {
      const move = automated ? { botRevision: game.revision } : { playerId: game.currentPlayer, pieceIndex }
      const response = await gameClient.move(game.id, move)
      const { movementPath, movedPieceIndex, ...nextGame } = await response.json()
      if (!response.ok) throw new Error(nextGame.error)
      const animated = Boolean(movementPath?.length && animate)
      const movedPlayer = nextGame.players.find((player) => player.id === game.currentPlayer)
      const captured = nextGame.players.flatMap((player) => {
        if (player.id === game.currentPlayer) return []
        const previous = game.players.find((entry) => entry.id === player.id)
        return player.pieces.flatMap((piece, index) =>
          piece === 'yard' && typeof previous.pieces[index] === 'number' ? [{ player, index }] : [])
      })
      if (animated) {
        await new Promise((onDone) => setMovement({
          playerId: game.currentPlayer,
          pieceIndex: movedPieceIndex ?? pieceIndex,
          cells: movementPath,
          onLand: playTokenLanding,
          captured,
          onCapture: playCaptureCue,
          onDone,
        }))
      } else if (captured.length) {
        playCaptureCue(false)
      }
      playMoveCue({
        playerFinished: movedPlayer.pieces.every((piece) => piece === 'home'),
        gameFinished: nextGame.status === 'finished',
        animated,
      })
      setGame(nextGame); setValidPieces([]); setDisplayedRoll(nextGame.displayedRoll ?? displayedRoll); setMessage(nextGame.currentPlayer === game.currentPlayer ? 'Piece moved. Roll again.' : `${nextGame.players[nextGame.currentPlayer].name}'s turn.`)
    } catch (error) {
      if (automated) setBotError(error.message)
      else setMessage(error.message)
    } finally {
      actionInProgress.current = false
      setMovement(null)
      setMoving(false)
    }
  }

  const runBotAction = useEffectEvent(() => {
    if (game.lastRoll === null) void rollDice(true)
    else void movePiece(undefined, true)
  })

  const settingsOpen = draftMusic !== null
  useEffect(() => {
    if (!botTurn || rolling || moving || exiting || restoring || exitOpen || settingsOpen || botError) return
    const timer = window.setTimeout(() => runBotAction(), game.lastRoll === null ? 350 : 950)
    return () => window.clearTimeout(timer)
  }, [game, botTurn, rolling, moving, exiting, restoring, exitOpen, settingsOpen, botError])

  async function retryBotTurn() {
    if (actionInProgress.current) return
    actionInProgress.current = true
    try {
      const response = await gameClient.load(game.id)
      if (!response.ok) throw new Error(localMode ? (await response.json()).error : 'Could not reload the game. Try again.')
      const snapshot = await response.json()
      setGame(snapshot)
      setValidPieces(snapshot.validMoves)
      setDisplayedRoll(snapshot.displayedRoll ?? snapshot.lastRoll)
      setBotError('')
    } catch (error) {
      setBotError(error.message)
    } finally {
      actionInProgress.current = false
    }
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

  if (windowExitConfirmed) return <main className="window-exit-screen">
    <section className="window-exit-panel" role="status">
      <h1>You can now close this tab</h1>
      <p>Thanks for playing Ludo!</p>
    </section>
  </main>

  if (screen === 'menu') {
    return <main className="menu-shell">
      <SettingsControl {...settingsProps} />
      <section className="menu-board"><div className="board-surface"><div className="board-inlay"><div className="quadrant red-zone">● ●<br />● ●</div><div className="quadrant green-zone">● ●<br />● ●</div><div className="track"><span className="red-track" /><span className="green-track" /><span className="blue-track" /><span className="yellow-track" /><b>◆</b></div><div className="quadrant blue-zone">● ●<br />● ●</div><div className="quadrant yellow-zone">● ●<br />● ●</div></div></div></section>
      <section className="menu-content">
        <p className="eyebrow">WELCOME TO</p>
        <h1><i><span className="l-red">L</span><span className="l-green">U</span><span className="l-blue">D</span><span className="l-yellow">O</span></i></h1>
        <button className="menu-button play" onClick={beginSetup}>▶ <strong>PLAY</strong></button>
        <button className="menu-button exit" aria-haspopup="dialog" onClick={() => menuExitDialog.current.showModal()}>
          ↪ <strong>EXIT</strong>
        </button>
        <p className="menu-note">{message}</p>
      </section>
      <dialog ref={menuExitDialog} className="setup-settings-dialog game-exit-dialog" aria-labelledby="menu-exit-title">
        <h2 id="menu-exit-title">Exit Ludo?</h2>
        <p>Ready to close the game?</p>
        <form method="dialog" className="setup-confirm-actions">
          <button autoFocus>Cancel</button>
          <button type="button" className="confirm-exit" onClick={() => {
            menuExitDialog.current.close()
            setWindowExitConfirmed(true)
            window.close()
          }}>Exit</button>
        </form>
      </dialog>
    </main>
  }

  if (screen === 'players') return <main className="selection-shell"><button className="selection-back" onClick={() => setScreen('menu')}>BACK</button><SettingsControl {...settingsProps} /><div className="selection-title"><h1>Select Players</h1><p>Choose the number of players</p></div>{message.startsWith('This saved game') && <p role="status">{message}</p>}<section className="player-options">{[2, 3, 4].map((count) => <button className={`player-option ${players === count ? 'chosen' : ''}`} onClick={() => choosePlayerCount(count)} key={count}><strong>{count} Players</strong><div className="token-row">{TOKEN_FILES.slice(0, count).map((file) => <img className="player-token-image" src={`/ludo%20token/${encodeURIComponent(file)}`} alt="Ludo player token" key={file} />)}</div><small>Play with<br />{count - 1} more player{count > 2 ? 's' : ''}</small>{players === count && <b className="checkmark">✓</b>}</button>)}</section><button className="next-button" disabled={players === null} onClick={() => setScreen('combinations')}>Next&nbsp; ›</button></main>

  if (screen === 'combinations') return <main className="selection-shell combination-shell">
    <button className="selection-back" onClick={() => setScreen('players')}>BACK</button>
    <SettingsControl {...settingsProps} />
    <div className="selection-title">
      <h1>Choose Players</h1>
      <p>Choose a Human / Bot combination</p>
    </div>
    <section className="combination-options" aria-label="Player combinations">
      {Array.from({ length: players }, (_, index) => {
        const humans = players - index
        return <button type="button" key={humans} aria-pressed={humanCount === humans}
          className={`player-option combination-option${humanCount === humans ? ' chosen' : ''}`}
          onClick={() => {
            setHumanCount(humans)
            setSelectedCharacters((characters) => characters.slice(0, humans))
            setScreen('characters')
          }}>
          <div className="combination-avatars" aria-hidden="true">
            {Array.from({ length: players }, (_, seat) =>
              <img key={seat} src={seat < humans ? '/setup-human.svg' : '/setup-bot.svg'} alt="" />)}
          </div>
          <strong>{humans} {humans === 1 ? 'Human' : 'Humans'}{index > 0 && ` + ${index} ${index === 1 ? 'Bot' : 'Bots'}`}</strong>
        </button>
      })}
    </section>
  </main>

  if (screen === 'characters') {
    const botCharacters = selectedCharacters.length === humanCount
      ? TOKEN_FILES.map((_, index) => index)
        .filter((index) => !selectedCharacters.includes(index)).slice(0, botCount)
      : []

    return <main className="selection-shell character-shell">
      <button className="selection-back" onClick={() => setScreen('combinations')}>BACK</button>
      <SettingsControl {...settingsProps} />
      <div className="selection-title">
        <h1>Select Characters</h1>
        <p>Choose {humanCount} character{humanCount > 1 ? 's' : ''}</p>
      </div>
      <section className="character-options">
        {TOKEN_FILES.map((file, index) => {
          const selected = selectedCharacters.includes(index)
          const bot = botCharacters.includes(index)
          const canSelect = selected || selectedCharacters.length < humanCount
          return <button type="button" key={file} disabled={!canSelect}
            aria-pressed={selected}
            className={`character-card${selected ? ' character-selected' : ''}${bot ? ' character-bot' : ''}${!canSelect && !bot ? ' character-disabled' : ''}`}
            onClick={() => setSelectedCharacters((characters) => selected
              ? characters.filter((value) => value !== index) : [...characters, index])}>
            <strong>{bot ? 'BOT' : selected ? `Player ${selectedCharacters.indexOf(index) + 1}` : 'Available'}</strong>
            <img src={`/ludo%20token/${encodeURIComponent(file)}`} alt="" />
            <h2>{CHARACTER_NAMES[index]}</h2>
            <span>{DEFAULT_CHARACTER_COLORS[index]}</span>
            {selected && <b className="character-check" aria-hidden="true">✓</b>}
          </button>
        })}
      </section>
      {botCount > 0 && !botCharacters.length &&
        <p className="bot-setup-note">Bots receive characters after the human players choose.</p>}
      <button className="next-button"
        disabled={loading || selectedCharacters.length !== humanCount}
        onClick={() => createGame([...selectedCharacters, ...botCharacters])}>Start Game&nbsp; ›</button>
      {/^(Backend|Offline) error:/.test(message) && <p role="alert">{message}</p>}
    </main>
  }

  if (!game) return <main className="app-shell"><button onClick={() => setScreen('players')}>Select Players</button></main>

  if (game.status === 'finished') return <FinalResults game={game}
    onMainMenu={() => leaveCompletedGame('menu')} onPlayAgain={() => leaveCompletedGame('players')}
    actionPending={exiting} error={exitError} />

  return <>
    <GameplayScreen game={game} validPieces={validPieces} displayedRoll={displayedRoll}
      onBack={() => { setExitError(''); setExitOpen(true); exitDialog.current.showModal() }} settings={<SettingsControl {...settingsProps} />}
      reduceMotion={reduceMotion}
      rolling={rolling} moving={moving} movement={movement} message={message} botError={botError} onRetryBot={retryBotTurn} onRoll={() => rollDice()} onMove={movePiece} />
    <dialog ref={exitDialog} className="setup-settings-dialog game-exit-dialog"
      aria-label="Leave game" onClose={() => setExitOpen(false)} onCancel={(event) => { if (exiting) event.preventDefault() }}>
      <h2>Leave this game?</h2>
      <p>Exiting discards this match and its progress.</p>
      {exitError && <p role="alert">{exitError}</p>}
      <form method="dialog" className="setup-confirm-actions">
        <button autoFocus disabled={exiting}>Resume</button>
        <button type="button" className="confirm-exit" disabled={exiting || rolling || moving} onClick={exitGame}>Exit</button>
      </form>
    </dialog>
  </>
}

export default App
