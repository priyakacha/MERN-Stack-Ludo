import { createGame } from '../../../shared/ludoEngine.mjs'
import { BotActionConflict, gameSnapshot, moveCommand, rollCommand } from '../../../shared/ludoSession.mjs'
import { offlineGameTransaction } from './offlineGameStore.js'

export function createLocalGameClient(transaction = offlineGameTransaction) {
  const missing = () => Response.json({ error: 'Game not found' }, { status: 404 })
  const badRequest = (error) => Response.json({ error: error.message }, {
    status: error instanceof BotActionConflict ? 409 : 400,
  })

  async function access(mode, operation) {
    try {
      return await transaction(mode, operation)
    } catch {
      return Response.json({ error: 'Offline storage is unavailable. Check browser storage and try again.' }, {
        status: 503,
      })
    }
  }

  function apply(id, command) {
    return access('readwrite', (game, { save }) => {
      if (!game || game.id !== id) return missing()
      let result
      try {
        result = command(game)
      } catch (error) {
        return badRequest(error)
      }
      const response = Response.json(result)
      save(game)
      return response
    })
  }

  async function load(id, { signal } = {}) {
    signal?.throwIfAborted()
    const response = await access('readonly', (game) => game && (id === undefined || game.id === id)
      ? Response.json(gameSnapshot(game)) : missing())
    signal?.throwIfAborted()
    return response
  }

  return {
    async create(configuration) {
      let game
      try {
        const { players, colors, characters, endOnFirstWin, playerTypes } = configuration
        game = createGame({ players: Number(players) || 2, colors, characters, endOnFirstWin, playerTypes })
      } catch (error) {
        return badRequest(error)
      }
      return access('readwrite', (_, { save }) => {
        const response = Response.json(gameSnapshot(game), { status: 201 })
        save(game)
        return response
      })
    },
    load,
    loadActive(options) {
      return load(undefined, options)
    },
    async roll(id, action) {
      return apply(id, (game) => {
        const result = rollCommand(game, action)
        return { ...result, game: gameSnapshot(game) }
      })
    },
    async move(id, action) {
      return apply(id, (game) => {
        const result = moveCommand(game, action)
        return { ...gameSnapshot(game), ...result }
      })
    },
    async discard(id) {
      return access('readwrite', (game, { discard }) => {
        if (game?.id === id) discard()
        return new Response(null, { status: 204 })
      })
    },
  }
}
