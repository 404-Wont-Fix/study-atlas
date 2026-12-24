const IRREGULAR = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  have: ['has', 'had', 'having'],
  do: ['does', 'did', 'done', 'doing'],
  go: ['goes', 'went', 'gone', 'going'],
  make: ['makes', 'made', 'making'],
  take: ['takes', 'took', 'taken', 'taking'],
  get: ['gets', 'got', 'gotten', 'getting'],
  come: ['comes', 'came', 'coming'],
  see: ['sees', 'saw', 'seen', 'seeing'],
  know: ['knows', 'knew', 'known', 'knowing'],
  think: ['thinks', 'thought', 'thinking'],
  say: ['says', 'said', 'saying'],
  find: ['finds', 'found', 'finding'],
  give: ['gives', 'gave', 'given', 'giving'],
  tell: ['tells', 'told', 'telling'],
  become: ['becomes', 'became', 'becoming'],
  show: ['shows', 'showed', 'shown', 'showing'],
  leave: ['leaves', 'left', 'leaving'],
  feel: ['feels', 'felt', 'feeling'],
  bring: ['brings', 'brought', 'bringing'],
  begin: ['begins', 'began', 'begun', 'beginning'],
  keep: ['keeps', 'kept', 'keeping'],
  hold: ['holds', 'held', 'holding'],
  write: ['writes', 'wrote', 'written', 'writing'],
  stand: ['stands', 'stood', 'standing'],
  hear: ['hears', 'heard', 'hearing'],
  let: ['lets', 'letting'],
  mean: ['means', 'meant', 'meaning'],
  set: ['sets', 'setting'],
  meet: ['meets', 'met', 'meeting'],
  run: ['runs', 'ran', 'running'],
  pay: ['pays', 'paid', 'paying'],
  sit: ['sits', 'sat', 'sitting'],
  speak: ['speaks', 'spoke', 'spoken', 'speaking'],
  lie: ['lies', 'lay', 'lain', 'lying'],
  lead: ['leads', 'led', 'leading'],
  read: ['reads', 'reading'],
  grow: ['grows', 'grew', 'grown', 'growing'],
  lose: ['loses', 'lost', 'losing'],
  fall: ['falls', 'fell', 'fallen', 'falling'],
  send: ['sends', 'sent', 'sending'],
  build: ['builds', 'built', 'building'],
  understand: ['understands', 'understood', 'understanding'],
  draw: ['draws', 'drew', 'drawn', 'drawing'],
  break: ['breaks', 'broke', 'broken', 'breaking'],
  spend: ['spends', 'spent', 'spending'],
  cut: ['cuts', 'cutting'],
  rise: ['rises', 'rose', 'risen', 'rising'],
  drive: ['drives', 'drove', 'driven', 'driving'],
  buy: ['buys', 'bought', 'buying'],
  wear: ['wears', 'wore', 'worn', 'wearing'],
  choose: ['chooses', 'chose', 'chosen', 'choosing'],
  eat: ['eats', 'ate', 'eaten', 'eating'],
  drink: ['drinks', 'drank', 'drunk', 'drinking'],
  sleep: ['sleeps', 'slept', 'sleeping'],
  swim: ['swims', 'swam', 'swum', 'swimming'],
  teach: ['teaches', 'taught', 'teaching'],
  catch: ['catches', 'caught', 'catching'],
  forget: ['forgets', 'forgot', 'forgotten', 'forgetting'],
  win: ['wins', 'won', 'winning'],
  sing: ['sings', 'sang', 'sung', 'singing'],
}

const TYPE_BY_FORM = {
  third_person: 'third_person',
  plural: 'plural',
  past: 'past',
  past_participle: 'past_participle',
  present_participle: 'present_participle',
}

function vowel(ch) {
  return 'aeiou'.includes(ch)
}

function doubled(word) {
  const n = word.length
  return n >= 3 && !vowel(word[n - 3]) && vowel(word[n - 2]) && !vowel(word[n - 1]) && !'wxy'.includes(word[n - 1])
}

export function regularForms(word) {
  const w = String(word || '').toLowerCase()
  if (!/^[a-z]{2,}$/.test(w)) return []
  const out = []
  const push = (form, formType) => {
    if (form && form !== w && !out.some(x => x.form === form)) out.push({form, form_type: formType, irregular: 0})
  }
  const plural = /(s|x|z|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's'
  push(plural, 'plural')
  push(plural, 'third_person')
  if (w.endsWith('e')) {
    push(w + 'd', 'past')
    push(w + 'd', 'past_participle')
    push(w.slice(0, -1) + 'ing', 'present_participle')
  } else if (/[^aeiou]y$/.test(w)) {
    push(w.slice(0, -1) + 'ied', 'past')
    push(w.slice(0, -1) + 'ied', 'past_participle')
    push(w + 'ing', 'present_participle')
  } else {
    const root = doubled(w) ? w + w.slice(-1) : w
    push(root + 'ed', 'past')
    push(root + 'ed', 'past_participle')
    push(w.endsWith('ie') ? w.slice(0, -2) + 'ying' : w + 'ing', 'present_participle')
  }
  return out
}

export function formsFor(word) {
  const w = String(word || '').toLowerCase()
  const irregular = IRREGULAR[w]
  if (irregular) {
    return irregular.map(form => ({
      form,
      form_type: form.endsWith('ing') ? 'present_participle' : form === w + 's' || form === w + 'es' ? 'third_person' : 'irregular',
      irregular: 1,
    })).filter(x => x.form !== w)
  }
  return regularForms(w)
}

export function lemmaCandidates(surface) {
  const w = String(surface || '').toLowerCase()
  const out = new Set([w])
  if (w.endsWith('ies')) out.add(w.slice(0, -3) + 'y')
  if (w.endsWith('ves')) out.add(w.slice(0, -3) + 'f'), out.add(w.slice(0, -3) + 'fe')
  if (w.endsWith('es')) out.add(w.slice(0, -2))
  if (w.endsWith('s')) out.add(w.slice(0, -1))
  if (w.endsWith('ied')) out.add(w.slice(0, -3) + 'y')
  if (w.endsWith('ed')) out.add(w.slice(0, -2)), out.add(w.slice(0, -1))
  if (w.endsWith('ing')) out.add(w.slice(0, -3)), out.add(w.slice(0, -3) + 'e')
  return [...out].filter(x => x.length >= 2)
}

export {IRREGULAR, TYPE_BY_FORM}
