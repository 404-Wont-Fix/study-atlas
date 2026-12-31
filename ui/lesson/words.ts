export type Token = {
  text: string;
  word: string;
};

const pattern = /([A-Za-z]+(?:['’][A-Za-z]+)*)/g;

export function tokenize(sentence: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const match of sentence.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) tokens.push({ text: sentence.slice(last, at), word: "" });
    tokens.push({ text: match[0], word: match[0].toLowerCase() });
    last = at + match[0].length;
  }
  if (last < sentence.length) tokens.push({ text: sentence.slice(last), word: "" });
  return tokens;
}

export function collapse(word: string) {
  return word.replaceAll("’", "'");
}

