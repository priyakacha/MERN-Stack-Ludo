import { tokenImage } from './LudoBoard'
import './FinalResults.css'

const RANK_SUFFIX = ['', 'st', 'nd', 'rd', 'th']
const CONFETTI = [
  [5, 17, -32, 'red'], [13, 39, 42, 'gold'], [6, 66, -18, 'blue'],
  [21, 9, 24, 'green'], [28, 86, 58, 'gold'], [18, 74, -24, 'red'],
  [76, 8, 28, 'blue'], [88, 29, -28, 'green'], [95, 13, 44, 'red'],
  [91, 60, 37, 'gold'], [83, 78, -20, 'blue'], [72, 90, 61, 'green'],
]

export default function FinalResults({ game, onMainMenu, onPlayAgain, actionPending, error }) {
  const playersById = new Map(game.players.map((player) => [player.id, player]))

  return <main className="final-results">
    <div className="results-confetti" aria-hidden="true">
      {CONFETTI.map(([x, y, angle, color]) => <span key={x} className={`confetti-${color}`}
        style={{ '--x': `${x}%`, '--y': `${y}%`, '--angle': `${angle}deg` }} />)}
    </div>
    <section className="results-frame" aria-labelledby="results-title">
      <header className="results-header">
        <p className="results-crown" aria-hidden="true">♛</p>
        <h1 id="results-title">Final Results</h1>
        <p className="results-subtitle"><span aria-hidden="true">★</span> Game Over <span aria-hidden="true">★</span></p>
      </header>
      <ol className="results-rows">
        {game.rankings.map((id) => {
          const player = playersById.get(id)
          const suffix = RANK_SUFFIX[player.rank]
          return <li className={`results-row result-${player.color}`} key={id}>
            <span className={`results-medal medal-${player.rank}`} aria-hidden="true">
              <span>{player.rank}<sup>{suffix}</sup></span>
            </span>
            <div className="results-portrait"><img src={tokenImage(player.name)} alt="" /></div>
            <div className="results-name">
              <h2>{player.name}</h2>
              <span>{player.color}</span>
            </div>
            <div className="results-rank"><span aria-hidden="true">★</span> {player.rank}{suffix} Rank</div>
          </li>
        })}
      </ol>
    </section>
    {error && <p role="alert">{error}</p>}
    <div className="results-actions">
      <button type="button" disabled={actionPending} onClick={onMainMenu}><span aria-hidden="true">⌂</span> Main Menu</button>
      <button type="button" disabled={actionPending} onClick={onPlayAgain}><span aria-hidden="true">↻</span> Play Again</button>
    </div>
  </main>
}
