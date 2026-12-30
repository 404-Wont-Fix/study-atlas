import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const sql=readFileSync('database/upgrade-11.1-lesson-knowledge.sql','utf8')
assert.match(sql,/CREATE TABLE IF NOT EXISTS lesson_catalog/)
assert.match(sql,/kind TEXT NOT NULL CHECK\(kind IN\('plugin','scene'\)\)/)
assert.match(sql,/enabled INTEGER NOT NULL DEFAULT 1/)
console.log('Lesson catalog migration contract passed')
