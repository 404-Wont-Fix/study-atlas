// Versioned, client-safe lesson plugin registry.
// Content can select only these descriptors; it cannot execute code.
(() => {
  const plugins = {
    image: {version: 1, label: "看图选词", ability: "meaning_en_zh", fallback: "meaning"},
    meaning: {version: 1, label: "词义选择", ability: "meaning_en_zh", fallback: "image"},
    listen: {version: 1, label: "听音选词", ability: "audio_word", fallback: "meaning"},
    tiles: {version: 1, label: "词块重组", ability: "meaning_zh_en", fallback: "meaning"},
    gap: {version: 1, label: "首字母补全", ability: "spelling", fallback: "meaning"},
    sound: {version: 1, label: "音标选择", ability: "phonics", fallback: "listen"},
    parts: {version: 1, label: "逐音拼读", ability: "phonics", fallback: "listen"},
    talk: {version: 1, label: "情景对话", ability: "context", fallback: "meaning"},
  };
  const safe = (type) => plugins[type] || plugins.meaning;
  window.StudyAtlasLessonPlugins = Object.freeze({
    get: safe,
    kind(type) { return safe(type).ability; },
    list() { return Object.entries(plugins).map(([id, value]) => ({id, ...value})); },
  });
})();
