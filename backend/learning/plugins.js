// Server-side allowlist for lesson composition. Descriptors are data only;
// the model may select an id, never submit executable code or SQL.
export const LESSON_PLUGINS = Object.freeze([
  {id:'image', version:1, label:'看图选词', ability:'meaning_en_zh', input:['word','meaning','assets'], hints:['image','audio'], fallback:'meaning'},
  {id:'meaning', version:1, label:'词义选择', ability:'meaning_en_zh', input:['word','meaning','choices'], hints:['translation'], fallback:'image'},
  {id:'listen', version:1, label:'听音选词', ability:'audio_word', input:['word','choices'], hints:['repeat','slow'], fallback:'meaning'},
  {id:'tiles', version:1, label:'词块重组', ability:'meaning_zh_en', input:['sentence','tiles'], hints:['translation'], fallback:'meaning'},
  {id:'gap', version:1, label:'首字母补全', ability:'spelling', input:['word','pattern','choices'], hints:['first-letter'], fallback:'meaning'},
  {id:'sound', version:1, label:'音标选择', ability:'phonics', input:['word','phoneme','choices'], hints:['audio'], fallback:'listen'},
  {id:'parts', version:1, label:'逐音拼读', ability:'phonics', input:['word','parts','audio'], hints:['repeat','slow'], fallback:'listen'},
  {id:'talk', version:1, label:'情景对话', ability:'context', input:['lines','question'], hints:['word-gloss'], fallback:'meaning'},
]);
const byId = new Map(LESSON_PLUGINS.map(x => [x.id, x]));
export function pluginManifest() { return LESSON_PLUGINS.map(x => ({...x, input:[...x.input], hints:[...x.hints]})); }
export function pluginById(id) { return byId.get(String(id)) || null; }
export function validatePluginSelection(selection) {
  if (!Array.isArray(selection) || selection.length < 1 || selection.length > 30) return false;
  return selection.every(x => typeof x === 'string' && byId.has(x));
}
