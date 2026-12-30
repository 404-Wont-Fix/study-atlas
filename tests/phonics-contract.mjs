import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const sql=readFileSync('database/upgrade-11.1-lesson-knowledge.sql','utf8')
assert.match(sql,/CREATE TABLE IF NOT EXISTS phonics_patterns/)
assert.match(sql,/status TEXT NOT NULL DEFAULT 'guided'/)
assert.match(sql,/UNIQUE\(pattern,phoneme\)/)
console.log('Phonics knowledge migration contract passed')
