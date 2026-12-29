export type Puzzle = {
  synced?: boolean;
  exampleText?: string;
  aiRetry?: boolean;
  example?: string;
  id: string;
  g: string;
  word: string;
  cue: string;
  meaning: string;
  tiles: string[];
  used: number[];
  target: string[];
  left?: string[];
  result?: { ok: boolean };
  help: boolean;
  tip?: string;
  passage?: string;
  location?: string;
  goods?: boolean;
  correct?: string;
  mark?: number;
  inspect?: number;
  diff?: string;
  rule?: string;
  cross?: { at: number; y: number; other: string };
  explain?: string;
};
export type Props = {
  q: Puzzle;
  index: number;
  art: (key: string) => string;
  scene: string;
  radio: string;
  seconds: number;
};
export const status = (q: Puzzle, i: number) =>
  !q.result
    ? ""
    : q.target.includes(q.tiles[i])
      ? "hit8"
      : q.used.includes(i)
        ? "err8"
        : "";
