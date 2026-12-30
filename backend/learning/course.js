import {pluginById, pluginManifest} from './plugins.js'

const asNumber = value => Number.isFinite(Number(value)) ? Number(value) : 0
const cleanWord = value => typeof value === 'string' && /^[A-Za-z][A-Za-z' -]{0,47}$/.test(value.trim())

// Deterministic fallback course. The model may later reorder this allowlisted
// sequence, but it cannot invent a plugin or make an unverified fact examinable.
export function composeCourse({words = [], history = [], max = 24} = {}) {
  const safeWords = words.filter(row => row && cleanWord(row.word) && typeof row.meaning === 'string')
    .slice(0, 100).map(row => ({
      id: String(row.id || ''), word: row.word.trim(), meaning: row.meaning.trim().slice(0, 160),
      known: !!row.known, weak: !!row.weak, abilities: Array.isArray(row.abilities) ? row.abilities : [],
    }))
  const weak = new Set(history.filter(x => x && (x.help || !x.ok || x.retry)).map(x => String(x.word || '').toLowerCase()))
  const steps = []
  for (const row of safeWords) {
    const isWeak = row.weak || weak.has(row.word.toLowerCase())
    const choices = row.known || isWeak ? ['meaning', 'listen'] : ['image', 'meaning', 'listen']
    for (const id of choices) {
      const plugin = pluginById(id)
      if (!plugin) continue
      steps.push({plugin: id, pluginVersion: plugin.version, ability: plugin.ability, entryId: row.id, word: row.word, meaning: row.meaning, guided: !row.known || isWeak})
      if (steps.length >= max) return {version: 1, source: 'deterministic', plugins: pluginManifest(), steps}
    }
  }
  return {version: 1, source: 'deterministic', plugins: pluginManifest(), steps}
}
