// Offline administrative snapshot of a local SQLite file, including private state.
import {DatabaseSync,backup} from 'node:sqlite'
import {openSync,closeSync} from 'node:fs'
import assert from 'node:assert/strict'
const [input,destination]=process.argv.slice(2)
assert(input&&destination,'node scripts/snapshot.mjs input.sqlite destination.sqlite')
const db=new DatabaseSync(input,{readOnly:true})
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
closeSync(openSync(destination,'wx',0o600))
await backup(db,destination)
const target=new DatabaseSync(destination,{readOnly:true})
assert.equal(target.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
assert.equal(target.prepare('PRAGMA foreign_key_check').all().length,0)
console.log('Local snapshot verified. Contains private data. Do not distribute.')
