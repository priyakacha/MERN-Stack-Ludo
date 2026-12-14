const DATABASE = 'ludo-offline'
const STORE = 'games'
const ACTIVE = 'active'

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onblocked = () => {
      blocked = true
      reject(new Error('Offline database is blocked'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      if (blocked) database.close()
      else {
        database.onversionchange = () => database.close()
        resolve(database)
      }
    }
  })
}

export async function offlineGameTransaction(mode, operation) {
  const database = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode, { durability: 'strict' })
      const store = transaction.objectStore(STORE)
      let result
      let failure
      transaction.oncomplete = () => resolve(result)
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Offline transaction aborted'))
      const request = store.get(ACTIVE)
      request.onsuccess = () => {
        try {
          // The synchronous read/modify/write runs within one IndexedDB transaction,
          // so competing tabs check the revision against the last committed state.
          result = operation(request.result, {
            save: (game) => store.put(game, ACTIVE),
            discard: () => store.delete(ACTIVE),
          })
        } catch (error) {
          failure = error
          transaction.abort()
        }
      }
    })
  } finally {
    database.close()
  }
}
