const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function createGameStore(directory) {
  function filename(id) {
    return /^\d+-[a-z0-9]{0,6}$/.test(id) ? path.join(directory, `${id}.save`) : null;
  }

  return {
    get(id) {
      const file = filename(id);
      if (!file) return undefined;
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (error) {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      }
    },
    delete(id) {
      const file = filename(id);
      if (!file) return false;
      try {
        fs.unlinkSync(file);
        return true;
      } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
      }
    },
    set(id, game) {
      const file = filename(id);
      if (!file) throw new Error('Invalid game ID');
      fs.mkdirSync(directory, { recursive: true });
      const temporary = `${file}.${randomUUID()}.tmp`;
      try {
        fs.writeFileSync(temporary, JSON.stringify(game), { flag: 'wx' });
        fs.renameSync(temporary, file);
      } finally {
        fs.rmSync(temporary, { force: true });
      }
    },
  };
}

module.exports = { createGameStore };
