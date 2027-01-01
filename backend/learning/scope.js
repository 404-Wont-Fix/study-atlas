// A teacher decision takes priority over a previous exposure.
export function scopeOf(rules, known, introduced) {
  const out = { test: [], guide: [], deny: [] },
    seen = new Set(known.map((x) => x.toLowerCase())),
    map = new Map();
  for (const word of [...known, ...introduced])
    map.set(
      "word:" + word.toLowerCase(),
      seen.has(word.toLowerCase()) ? "test" : "guide",
    );
  for (const r of rules)
    map.set(
      r.kind + ":" + r.key.toLowerCase(),
      r.status === "verified"
        ? "test"
        : r.status === "guided"
          ? "guide"
          : "deny",
    );
  for (const [key, value] of map) out[value].push(key);
  return out;
}
export function evidence(rows) {
  const groups = new Map();
  for (const r of rows) {
    const k = r.entry_id + ":" + r.ability;
    if (!groups.has(k))
      groups.set(k, {
        id: r.entry_id,
        ability: r.ability,
        first: 0,
        errors: 0,
        assisted: 0,
        retries: 0,
      });
    const item = groups.get(k);
    if (r.retry) item.retries++;
    else {
      if (!r.solo) item.assisted++;
      else item.first++;
      if (!r.ok) item.errors++;
    }
  }
  return [...groups.values()];
}
