"use strict";
const root = document.querySelector("main"),
  dialog = document.querySelector("dialog");
const embedded =
  parent !== window &&
  location.search === "?atlas=1" &&
  location.protocol !== "file:";
let labels = {
  cat: "猫",
  cup: "杯子",
  cake: "蛋糕",
  coffee: "咖啡",
  tea: "茶",
  milk: "牛奶",
  apple: "苹果",
  water: "水",
  bread: "面包",
  egg: "鸡蛋",
};
const dict = {
  ...labels,
  i: "我",
  like: "喜欢",
  my: "我的",
  a: "一个",
  an: "一个",
  or: "还是",
  and: "和",
  please: "请，谢谢",
  with: "加、配有",
  no: "不",
  yes: "是的",
  wait: "等一下",
  one: "一个",
  two: "两个",
  cakes: "蛋糕（复数）",
  thanks: "谢谢",
};
const ipa = {
  cat: "kæt",
  cup: "kʌp",
  cake: "keɪk",
  coffee: "ˈkɒf.i",
  tea: "tiː",
  milk: "mɪlk",
  apple: "ˈæp.əl",
  water: "ˈwɔː.tə",
  bread: "bred",
  egg: "eɡ",
};
const e = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const mix = (xs) => {
  let a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
let keys = Object.keys(labels);
const day = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(
    new Date(),
  );
const sunday = () => new Date(day() + "T12:00:00Z").getUTCDay() === 0;
let account = "demo",
  daily = 10,
  plan = [],
  state,
  run,
  q,
  chosen = [],
  media,
  seq = 0,
  toastTimer,
  synth = window.speechSynthesis,
  context;
const key = () => "atlas.cafe.1." + account;
function init() {
  try {
    state = JSON.parse(localStorage.getItem(key()));
  } catch {}
  state = state || {
    voice: "",
    sound: true,
    goal: 10,
    history: {},
    seen: {},
    errors: {},
    log: [],
  };
  if (!embedded) daily = state.goal;
  home();
}
function save() {
  try {
    localStorage.setItem(key(), JSON.stringify(state));
  } catch {
    note("当前浏览器无法保存进度");
  }
}
function note(t) {
  let n = document.getElementById("notice");
  clearTimeout(toastTimer);
  n.textContent = t;
  toastTimer = setTimeout(() => (n.textContent = ""), 2700);
}
function stop() {
  seq++;
  media?.pause();
  media = null;
  synth?.cancel();
  document
    .querySelectorAll(".active")
    .forEach((x) => x.classList.remove("active"));
}
function voiceError() {
  const hint = root.querySelector(".hint");
  if (hint && !hint.textContent)
    hint.textContent =
      q.type === "match"
        ? "无可用语音，可点「显示英文」"
        : root.querySelector('[data-act="show"]')
          ? "朗读不可用，可点「文字提示」"
          : "当前设备无法朗读英文";
}
function speak(text, rate = 1, el) {
  stop();
  if (!synth || !window.SpeechSynthesisUtterance) return voiceError();
  const id = seq,
    u = new SpeechSynthesisUtterance(text),
    vs = synth.getVoices().filter((v) => /^en/i.test(v.lang));
  u.voice =
    vs.find((v) => v.voiceURI === state.voice) ||
    vs.find((v) => v.lang === "en-GB") ||
    vs[0] ||
    null;
  u.lang = u.voice?.lang || "en-GB";
  u.rate = rate * 0.94;
  el?.classList.add("active");
  u.onboundary = (event) => {
    if (id !== seq || !el) return;
    el.parentElement
      .querySelectorAll("[data-pos]")
      .forEach((x) =>
        x.classList.toggle("active", +x.dataset.pos === event.charIndex),
      );
  };
  u.onerror = () => {
    if (id === seq) {
      stop();
      voiceError();
    }
  };
  u.onend = () => {
    if (id === seq)
      document
        .querySelectorAll(".active")
        .forEach((x) => x.classList.remove("active"));
  };
  synth.speak(u);
}
const samples = {
  k: "../audio/k.mp3",
  ae: "../audio/ae.mp3",
  t: "../audio/t.mp3",
  uh: "../audio/uh.mp3",
  p: "../audio/p.mp3",
};
const parts = {
  cat: [
    ["c", "k", "k"],
    ["a", "æ", "ae"],
    ["t", "t", "t"],
  ],
  cup: [
    ["c", "k", "k"],
    ["u", "ʌ", "uh"],
    ["p", "p", "p"],
  ],
};
function sample(index, chain = false) {
  stop();
  let id = seq,
    part = parts[q.w][index];
  if (!part) return speak(q.w);
  let el = document.querySelector('[data-part="' + index + '"]');
  el.classList.add("active");
  media = new Audio(samples[part[2]]);
  media.onended = () => {
    if (seq === id) {
      el.classList.remove("active");
      if (chain)
        setTimeout(() => {
          if (seq === id) sample(index + 1, true);
        }, 230);
    }
  };
  media.play().catch(() => {
    if (seq === id) {
      stop();
      note("音素录音未能播放");
    }
  });
}
function fx(ok) {
  if (ok && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    for (let i = 0; i < 17; i++) {
      const s = document.createElement("i");
      s.className = "spark";
      s.style.cssText =
        "--c:" +
        ["#efa74b", "#6dc3aa", "#ae9ae0"][i % 3] +
        ";--x:" +
        (Math.random() - 0.5) * 370 +
        "px;--y:-" +
        (50 + Math.random() * 250) +
        "px";
      document.body.append(s);
      setTimeout(() => s.remove(), 750);
    }
  if (!state.sound || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    for (let [i, f] of (ok ? [550, 825] : [260, 220]).entries()) {
      let o = context.createOscillator(),
        g = context.createGain(),
        t = context.currentTime + i * 0.09;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g).connect(context.destination);
      o.start(t);
      o.stop(t + 0.17);
    }
  } catch {}
}
const button = (a, body, cls = "", attrs = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  a +
  '" ' +
  attrs +
  ">" +
  body +
  "</button>";
const ico = (a, name, title) =>
  button(a, icon(name), "ico", 'aria-label="' + title + '"');
const audio = (t, slow = false) =>
  button(
    "speak",
    slow ? "慢读" : icon("sound", 20),
    slow ? "link" : "audio",
    'aria-label="' +
      (slow ? "慢速朗读" : "朗读") +
      '" data-rate="' +
      (slow ? 0.72 : 1) +
      '" data-text="' +
      e(t) +
      '"',
  );
const bar = (n, total) =>
  '<div class="bar"><i style="width:' +
  (100 * n) / Math.max(1, total) +
  '%"></i></div>';
const library = new Map();
const cover = (w) =>
  library.has(w)
    ? '<img alt="" src="data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(library.get(w)) +
      '">'
    : drawing(art[w] || art.cat);
const titles = [
  "早餐词卡",
  "听见开头的音",
  "随学故事",
  "我的今日词库",
  "错题再练",
  "听音配对",
  "词块对话",
];
const brief = [
  "看图认词，再听声音找单词",
  "从 cat 到 cup，听音补字母",
  embedded ? "用刚练过的词即时生成 · AI" : "主站 AI 功能 · 需联网配置",
  "根据拾页今日计划练习",
  "换个顺序再试一次",
];
function targets() {
  const today = keys.filter((k) => state.seen[k] === day()),
    old = keys.filter((k) => state.seen[k] && state.seen[k] !== day());
  if (!daily || sunday()) return [...old, ...today];
  return [...today, ...keys.filter((k) => !state.seen[k])]
    .slice(0, daily)
    .concat(old.slice(0, Math.max(0, daily - 10)));
}
function home() {
  stop();
  run = null;
  q = null;
  let n = targets().length,
    errors = Object.keys(state.errors).length;
  const row = (id, pic, desc) =>
    button(
      "start",
      cover(pic) +
        "<span><strong>" +
        titles[id] +
        "</strong><small>" +
        desc +
        "</small></span>" +
        icon(state.history[id] ? "ok" : "go"),
      "unit",
      'data-id="' + id + '"',
    );
  const done = [0, 5, 1, 6].filter((i) => state.history[i]).length;
  root.innerHTML =
    '<header><div class="row brand">' +
    icon("book", 27) +
    '拾页 <small>英语手记</small></div><div class="row">' +
    button("settings", "每日 " + daily + " 词", "mini") +
    ico("settings", "tune", "学习设置") +
    "</div></header>" +
    '<div class="screen home"><div class="banner"><div><span class="tag">UNIT 01　/　早餐篇</span><h1>猫咪早餐店</h1><p>认一认食物，听懂小猫的订单。</p></div>' +
    hero +
    "</div>" +
    '<div class="line"><strong>单元进度</strong>' +
    bar(done, 4) +
    '<span class="metric">' +
    done +
    ' / 4</span></div><div class="stack">' +
    (plan.length
      ? row(3, "bread", "今日计划 · " + plan.length + " 个词 · 本机加练")
      : "") +
    row(
      0,
      "apple",
      n
        ? (sunday() || !daily ? "只复习 · " : "本课 ") + n + " 词 · 看图与听音"
        : "暂无已学词 · 可练下方专项",
    ) +
    row(5, "tea", "听发音，配对中文释义") +
    row(1, "cup", brief[1]) +
    row(6, "milk", "用刚练过的词，听对话、排词卡") +
    (embedded ? row(2, "cake", brief[2]) : "") +
    (embedded && plan.length ? button("scene", "✨ AI 编排今日学习场景", "unit") : "") +
    (errors ? row(4, "egg", errors + " 道待巩固") : "") +
    "</div>" +
    '<small class="center">' +
    (sunday() ? "周日复习日 · 不安排新词。" : "") +
    "示范单元有 10 个词 · 练习记录保存在本机</small></div>" +
    '<div class="foot">' +
    button(
      state.run ? "resume" : "nextUnit",
      (state.run
        ? "继续 · " + titles[state.run.id]
        : done === 4
          ? "重温本单元"
          : "开始学习") + icon("go"),
      "cta",
    ) +
    "<p>" +
    (embedded ? button("exit", "返回拾页", "link") : "") +
    button("records", "学习记录", "link") +
    (embedded ? button("rewards", "学习成长", "link") : "") +
    button("credits", "音频署名", "link") +
    "</p></div>";
}
function choice(type, title, w, answer, opts, explain, extra = {}) {
  const descriptor = window.StudyAtlasLessonPlugins?.get(type);
  return {
    type, title, w, answer, opts: mix(opts), explain,
    ability: descriptor?.ability || "meaning_en_zh",
    pluginVersion: descriptor?.version || 1,
    ...extra,
  };
}
function words(deck) {
  let out = [];
  for (let w of deck) {
    let others = mix(keys.filter((x) => x !== w)).slice(0, 3);
    out.push(
      choice(
        "image",
        "选出对应的图片",
        w,
        w,
        [w, ...others],
        w + " · " + labels[w],
      ),
    );
  }
  for (let w of mix(deck)) {
    let others = mix(keys.filter((x) => x !== w)).slice(0, 2);
    out.push(
      choice(
        "listen",
        "你听到的是哪个词？",
        w,
        w,
        [w, ...others],
        w + " · " + labels[w],
      ),
    );
  }
  const read = out.splice(0, deck.length),
    lesson = [];
  while (read.length) {
    lesson.push(...read.splice(0, 2));
    if (read.length > 0) {
      const learned = out.findIndex(
        (q) => q.w !== lesson.at(-1).w && !read.some((t) => t.w === q.w),
      );
      if (learned >= 0) lesson.push(...out.splice(learned, 1));
    }
  }
  return lesson.concat(out);
}
function phonics() {
  const intro = (w) => ({
    type: "parts",
    w,
    title: "点一点，听每个音",
    info: true,
  });
  const gap = (w) =>
    choice(
      "gap",
      "听完整单词，补上首字母",
      w,
      "c",
      ["c", "b", "t", "m"],
      w + " 开头的 c 发 /k/。",
    );
  return [
    intro("cat"),
    gap("cat"),
    intro("cup"),
    gap("cup"),
    choice(
      "sound",
      "标出的 c 在这里发什么音？",
      "coffee",
      "/k/",
      ["/s/", "/k/", "/t/"],
      "coffee 和 cat 一样，开头都是 /k/。",
    ),
    gap("cake"),
    choice(
      "sound",
      "再试一次，c 发什么音？",
      "cat",
      "/k/",
      ["/p/", "/k/", "/æ/"],
      "c 发 /k/，中间的 a 才发 /æ/。",
    ),
  ];
}
function personal() {
  return plan.flatMap(({ word, meaning }) => {
    let alt = mix([
      ...new Set(
        plan
          .filter((x) => x.word !== word && x.meaning !== meaning)
          .map((x) => x.meaning),
      ),
    ]).slice(0, 3);
    const intro = {
      type: "learn",
      w: word,
      title: "听一听，认一认",
      meaning,
      info: true,
    };
    return alt.length
      ? [
          intro,
          choice(
            "meaning",
            "选择正确的意思",
            word,
            meaning,
            [meaning, ...alt],
            word + " · " + meaning,
          ),
        ]
      : [
          intro,
          choice(
            "tiles",
            "拼出这个词",
            word,
            word.split("").join(" "),
            word.split(""),
            word + " · " + meaning,
            { translate: true, note: meaning },
          ),
        ];
  });
}
const courses = [
  () => words(targets()),
  phonics,
  null,
  personal,
  () =>
    Object.values(state.errors).map((x) => ({
      ...x,
      opts: mix(x.opts),
      retry: false,
    })),
  matching,
  shortPractice,
];
function shortPractice() {
  const bank = [
    "tea",
    "coffee",
    "milk",
    "water",
    "bread",
    "cake",
    "apple",
    "egg",
  ];
  const items = [
    ...new Set([
      ...recent()
        .map((x) => x.word)
        .filter((w) => bank.includes(w)),
      ...mix(bank),
    ]),
  ].slice(0, 3);
  const phrase = (w) => (["apple", "egg"].includes(w) ? "an " + w : w);
  const steps = [];
  for (const w of items) {
    const alt = mix(bank.filter((x) => x !== w))[0];
    const say = phrase(w)[0].toUpperCase() + phrase(w).slice(1) + ", please.";
    const question = phrase(alt) + " or " + phrase(w) + "?";
    const words = say.replace(/[.,]/g, "").split(" ");
    const lines = [
      { who: "A", say: question[0].toUpperCase() + question.slice(1) },
    ];
    steps.push({
      type: "talk",
      info: true,
      title: "点一下英文，听听意思",
      lines: [...lines, { who: "B", say, prop: w }],
      note: "or 表示“还是”，please 在点单时表示礼貌。",
    });
    steps.push(
      choice(
        "tiles",
        "听回答，排好词卡",
        say,
        words.join(" "),
        [...words, alt],
        "请给我" + labels[w] + "。",
        { lines },
      ),
    );
    steps.push(
      choice(
        "talk",
        "对方选了什么？",
        w,
        labels[w],
        items.map((x) => labels[x]),
        w + " · " + labels[w],
        { lines: [...lines, { who: "B", say }] },
      ),
    );
  }
  return steps;
}
function start(id) {
  if (state.run && state.run.id === id) return resume();
  if (state.run && !confirm("开始新一轮会替换上次未完成的进度，继续吗？"))
    return;
  if (id === 2) return requestStory();
  begin(id, courses[id]());
}
function begin(id, steps) {
  if (!steps.length) return note("没有可复习的词，可以先体验专项");
  state.run = { id, steps, index: 0, correct: 0, count: 0, combo: 0, miss: 0, events: [] };
  save();
  resume();
}
function resume() {
  run = state.run;
  render();
}
function line(l) {
  const t = l.say,
    i = l.who === "B" ? 1 : 0,
    prop = keys.includes(l.prop)
      ? '<span class="prop">' + cover(l.prop) + "</span>"
      : "";
  return (
    '<div class="talk ' +
    (i % 2 ? "alt" : "") +
    '">' +
    (library.has(i ? "guest" : "cat")
      ? cover(i ? "guest" : "cat")
      : drawing(catFace(i % 2))) +
    '<div class="bubble">' +
    audio(t) +
    t.replace(/[a-z]+/gi, (w, pos) =>
      button("word", w, "word", 'data-pos="' + pos + '" data-word="' + w + '"'),
    ) +
    prop +
    "</div></div>"
  );
}
function listen() {
  return (
    '<div class="prompt">' +
    audio(q.w) +
    audio(q.w, true) +
    button("show", "文字提示", "link") +
    "</div>"
  );
}
const plugins = {
  match: () =>
    '<p>点左侧听读音，再选右侧的中文。</p><div id="pairs" class="grid"></div>' +
    button("reveal", "不方便听？显示英文", "link"),
  image: () =>
    '<div class="prompt">' +
    audio(q.w) +
    button("show", e(q.w), "word") +
    "</div>",
  listen,
  meaning: () => '<div class="prompt">' + audio(q.w) + e(q.w) + "</div>",
  learn: () =>
    plugins.meaning() + '<h2 class="center">' + e(q.meaning) + "</h2>",
  parts: () =>
    '<div class="center"><div class="mainpic">' +
    cover(q.w) +
    '</div><div class="prompt">' +
    audio(q.w) +
    '<b class="big">' +
    q.w +
    "</b></div><p>" +
    labels[q.w] +
    "　/" +
    ipa[q.w] +
    '/</p></div><div class="chips">' +
    parts[q.w]
      .map(([a, b], i) =>
        button(
          "part",
          a + "<span>/" + b + "/</span>",
          "segment",
          'data-part="' + i + '"',
        ),
      )
      .join("") +
    "</div><div>" +
    button("blend", icon("play", 15) + "逐音听，再听整词", "link") +
    "<p>开头的 c 发 /k/。舌头后部先抵住软腭，再快速放开，别在后面加元音。</p></div>",
  gap: () => listen() + '<div class="center big">＿' + q.w.slice(1) + "</div>",
  sound: () =>
    '<div class="prompt">' +
    audio(q.w) +
    '<span><u style="color:#db612c">c</u>' +
    q.w.slice(1) +
    "</span></div>",
  talk: () => (q.lines || []).map(line).join(""),
  tiles: () =>
    plugins.talk() +
    (q.translate ? "" : listen()) +
    '<div class="chips slots"></div>',
};
function render() {
  stop();
  window.scrollTo(0, 0);
  chosen = [];
  q = run.steps[run.index];
  if (!q) return finish();
  root.innerHTML =
    "<header>" +
    ico("home", "back", "保存并返回") +
    bar(run.index, run.steps.length) +
    "<small>" +
    (run.index + 1) +
    " / " +
    run.steps.length +
    "</small>" +
    ico("settings", "tune", "设置") +
    '</header><section class="lesson"><div class="line"><span class="tag">' +
    titles[run.id] +
    (q.retry ? " · 再试一次" : "") +
    '</span><strong class="row metric">' +
    icon("fire", 19) +
    "连对 " +
    run.combo +
    '</strong></div><div class="screen"><h1>' +
    e(q.title) +
    "</h1>" +
    (q.note ? "<p>" + e(q.note) + "</p>" : "") +
    plugins[q.type]() +
    '<div class="hint" aria-live="polite"></div><div id="opts"></div></div></section><div class="foot"><div id="feedback" role="status"></div>' +
    button("check", q.info ? "继续" : "检查", "cta") +
    "</div>";
  options();
  if (run.feedback) {
    chosen = run.feedback.chosen;
    options();
    feedback();
  } else if (
    q.type === "listen" ||
    q.type === "gap" ||
    (q.type === "tiles" && !q.translate) ||
    q.type === "image" ||
    q.type === "learn"
  )
    speak(q.w);
  else if (q.info && q.lines)
    speak(q.lines.at(-1).say, 1, [...root.querySelectorAll(".audio")].at(-1));
}
function options() {
  if (q.type === "match") {
    drawPairs();
    root.querySelector("[data-act=check]").disabled = !run.feedback;
    return;
  }
  if (q.info) return;
  const list = document.getElementById("opts"),
    tiles = q.type === "tiles",
    locked = !!run.feedback;
  list.className = tiles ? "chips" : q.type === "image" ? "grid" : "stack";
  if (tiles)
    root.querySelector(".slots").innerHTML = chosen
      .map((j, i) =>
        button("remove", e(q.opts[j]), "chip", 'data-i="' + i + '"'),
      )
      .join("");
  list.innerHTML = q.opts
    .map((x, i) => {
      const sel = chosen.includes(i),
        correct = x === q.answer;
      let cls = tiles
        ? "chip"
        : "opt " +
          (q.type === "image" ? "image " : "") +
          (locked && correct
            ? "good"
            : sel
              ? locked
                ? "bad"
                : "selected"
              : "");
      return button(
        "pick",
        (q.type === "image" ? cover(x) : "") +
          e(q.type === "image" ? labels[x] : x),
        cls,
        'data-i="' +
          i +
          '" aria-pressed="' +
          sel +
          '" ' +
          (tiles && sel ? "disabled" : ""),
      );
    })
    .join("");
  root.querySelector("[data-act=check]").disabled = !chosen.length;
}
function feedback() {
  const f = run.feedback;
  document.getElementById("feedback").innerHTML =
    '<div class="feedback ' +
    (f.ok ? "good" : "bad") +
    '"><strong>' +
    (f.ok
      ? f.help
        ? "借助提示答对了"
        : run.combo >= 3
          ? "连续答对 " + run.combo + " 题！"
          : "答对了！"
      : "再听一遍，稍后再练") +
    "</strong><p>" +
    e(q.explain) +
    "</p></div>" +
    (embedded && run.id !== 2 && !run.inserted && recent().length >= 2
      ? button("insert", "用刚练的词生成随学故事 · AI", "link")
      : "");
  root.querySelector("[data-act=check]").textContent =
    run.index === run.steps.length - 1 ? "查看小结" : "继续";
}
function check() {
  if (q.info || run.feedback) {
    delete run.pairs;
    delete run.feedback;
    delete run.help;
    run.index++;
    save();
    return render();
  }
  if (!chosen.length) return;
  const actual = chosen.map((i) => q.opts[i]).join(" "),
    ok = actual === q.answer,
    help = !!run.help;
  const code = [q.type, q.w, q.answer].join("|");
  if (q.branchByOption && actual) {
    run.storyBranch = q.branchByOption[actual] || "";
  }
  run.feedback = { ok, chosen, help };
  run.combo = ok && !help ? run.combo + 1 : 0;
  if (!q.retry) {
    run.count++;
    if (ok && !help) run.correct++;
  }
  if (run.id === 0 && q.type === "image" && keys.includes(q.w))
    state.seen[q.w] ??= day();
  if (ok && !help) delete state.errors[code];
  else {
    state.errors[code] = q;
    run.miss++;
    if (!q.retry) {
      let at =
        run.id === 2
          ? run.steps.length
          : Math.min(run.steps.length, run.index + 3);
      run.steps.splice(at, 0, { ...q, opts: mix(q.opts), retry: true });
    }
  }
  const planEntry = plan.find((x) => String(x.word).toLowerCase() === String(q.w).toLowerCase());
  const logEntry = {
    day: day(),
    type: q.type,
    word: q.w,
    actual,
    ok,
    help,
    retry: !!q.retry,
  };
  state.log.push(logEntry);
  if (planEntry?.id && !q.retry) {
    const kind = {
      image: "英选中", meaning: "英选中", listen: "听音选词",
      tiles: "中选英", gap: "拼写", sound: "自然拼读",
    }[q.type] || "词义认读";
    run.events ??= [];
    run.events.push({
      entryType: "word", id: planEntry.id, rev: planEntry.rev ?? 0,
      base: planEntry.base ?? 0, kind, ability: undefined,
      input: ok ? q.w : actual,
      at: Math.floor(Date.now() / 1000), day: day(),
      seconds: 0, help, guess: false, retry: false,
      questionId: crypto.randomUUID(),
    });
  }
  state.log = state.log.slice(-500);
  save();
  stop();
  options();
  feedback();
  fx(ok);
  if (!ok && ["image", "gap", "listen", "sound", "meaning"].includes(q.type))
    speak(q.w, 0.8);
}
function syncEvents(events) {
  if (!embedded || !events?.length) return;
  const batch = crypto.randomUUID(), round = crypto.randomUUID();
  const payload = { batch, round, session: round, route: plan.length ? "plan" : "extra", events };
  localStorage.setItem("atlas.cafe.pending." + account, JSON.stringify(payload));
  parent.postMessage({ kind: "cafe-sync", payload }, location.origin);
}
function finish() {
  const { id, correct, count, miss } = run;
  state.history[id] = { day: day(), correct, count };
  const events = run.events;
  delete state.run;
  save();
  syncEvents(events);
  run = null;
  q = null;
  root.innerHTML =
    "<header>" +
    ico("home", "back", "返回") +
    '<strong>本轮小结</strong><span></span></header><div class="screen center"><div class="mainpic">' +
    hero +
    "</div><h1>" +
    titles[id] +
    " · 完成</h1><p>" +
    (id === 2
      ? "这次对话里的词会进入后续练习候选。"
      : "这次练过的内容已经记在本机。") +
    '</p><div class="card"><div class="score">' +
    correct +
    " / " +
    count +
    '</div><p>首次独立答对</p></div><div class="stack">' +
    (Object.keys(state.errors).length
      ? button(
          "start",
          "再练 " + Object.keys(state.errors).length + " 道待巩固题",
          "chip",
          'data-id="4"',
        )
      : "<p>" +
        (miss ? "这次的难点已经答对了，明天再试。" : "本轮没有遗留错题。") +
        "</p>") +
    '</div></div><div class="foot">' +
    ([0, 5].includes(id)
      ? button(
          "start",
          "下一节 · " + titles[id === 0 ? 5 : 1],
          "cta",
          'data-id="' + (id === 0 ? 5 : 1) + '"',
        )
      : button("home", "返回单元", "cta")) +
    "<p>" +
    button("records", "查看记录", "link") +
    "</p></div>";
  fx(true);
}
function popup(title, html) {
  dialog.innerHTML =
    '<div class="stack"><div class="line"><h2>' +
    title +
    "</h2>" +
    ico("close", "close", "关闭") +
    "</div>" +
    html +
    "</div>";
  dialog.showModal();
}
function settings() {
  let voices = (synth?.getVoices() || []).filter((v) => /^en/i.test(v.lang));
  popup(
    "学习设置",
    '<label class="line">每日新词<input type="number" id="goal" min="0" max="100" required value="' +
      daily +
      '" ' +
      (embedded ? "disabled" : "") +
      "></label><p>" +
      (embedded
        ? "沿用拾页设置。请到主站设置的个人学习计划中修改。"
        : "默认 10 个，可设 0～100。0 只复习，示范词库有 10 个词。调整从下一轮开始生效。") +
      '</p><label>英文朗读</label><select id="voice"><option value="">跟随设备 · 优先英式</option>' +
      voices
        .map(
          (v) =>
            '<option value="' +
            e(v.voiceURI) +
            '" ' +
            (state.voice === v.voiceURI ? "selected" : "") +
            ">" +
            e(v.name) +
            "</option>",
        )
        .join("") +
      '</select><label><input type="checkbox" id="fx" ' +
      (state.sound ? "checked" : "") +
      "> 答题音效</label>" +
      button("save", "保存", "cta"),
  );
}
function handle(b) {
  const a = b.dataset.act,
    i = +b.dataset.i;
  if (a === "close") return dialog.close();
  if (a === "save") {
    const input = dialog.querySelector("input");
    if (!embedded && !input.reportValidity()) return;
    if (!embedded) daily = state.goal = input.valueAsNumber;
    state.voice = dialog.querySelector("select").value;
    state.sound = dialog.querySelector("#fx").checked;
    save();
    dialog.close();
    if (!run) home();
    return;
  }
  if (a === "insert") return requestStory();
  if (a === "scene") return requestScene();
  if (a === "settings") return settings();
  if (a === "credits")
    return popup("音频署名", "<pre>" + e(credits) + "</pre>");
  if (a === "rewards")
    return parent.postMessage({ kind: "cafe-rewards" }, location.origin);
  if (a === "records")
    return popup(
      "学习记录",
      "<p>最近 30 次作答 · " +
        new Set(state.log.map((x) => x.day)).size +
        " 个学习日（最近 500 次内）</p>" +
        (state.log
          .slice(-30)
          .reverse()
          .map(
            (x) =>
              "<div><b>" +
              e(x.word) +
              "</b>　" +
              (x.ok ? "✓" : "×") +
              " " +
              e(x.actual) +
              "<br><small>" +
              x.day +
              (x.retry ? " · 回练" : "") +
              (x.help ? " · 有提示" : "") +
              "</small></div>",
          )
          .join("") || "还没有作答记录"),
    );
  if (a === "home") return home();
  if (a === "exit") {
    stop();
    return parent.postMessage({ kind: "cafe-close" }, location.origin);
  }
  if (a === "start") return start(+b.dataset.id);
  if (a === "resume") return resume();
  if (a === "nextUnit")
    return start(
      [0, 5, 1, 6].find((j) => !state.history[j] && (j || targets().length)) ??
        (targets().length ? 0 : 1),
    );
  if (a === "part") return sample(+b.dataset.part);
  if (a === "blend") return sample(0, true);
  if (a === "speak") return speak(b.dataset.text, +b.dataset.rate, b);
  if (a === "word" || a === "show") {
    let w = b.dataset.word || q.w;
    if (a === "word") speak(w, 1, b);
    root.querySelector(".hint").textContent =
      w +
      (keys.includes(w) ? " /" + ipa[w] + "/ " : "　") +
      (q.gloss?.[w.toLowerCase()] || dict[w.toLowerCase()] || "");
    if (!q.info && !run.feedback) {
      run.help = true;
      save();
    }
    return;
  }
  if (["left", "right", "reveal"].includes(a)) return pair(a, i);
  if (a === "fallback") {
    if (run) {
      dialog.close();
      return;
    }
    dialog.close();
    return start(5);
  }
  if (a === "check") return check();
  if (run?.feedback) return;
  if (a === "remove") chosen.splice(i, 1);
  if (a === "pick") {
    if (q.type === "tiles") {
      chosen.push(i);
      if (!q.translate) speak(q.opts[i]);
    } else chosen = [i];
  }
  options();
}
document.addEventListener("click", (ev) => {
  let b = ev.target.closest("button[data-act]");
  if (b && !b.disabled) handle(b);
});
document.addEventListener("keydown", (ev) => {
  if (dialog.open || !q || ev.repeat) return;
  if (ev.key === "Escape") home();
  else if (ev.key === "Enter" && ev.target === document.body) check();
  else if (/^[1-9]$/.test(ev.key))
    root.querySelectorAll("#opts button")[+ev.key - 1]?.click();
});
const credits =
  'Study Atlas / Audio credits\nThe MIT code license does not apply to the audio. Audio remains under the individual licenses below.\nCC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/\nCC BY 3.0 US https://creativecommons.org/licenses/by/3.0/us/\nCC0 https://creativecommons.org/publicdomain/zero/1.0/\nletter0–25 · Robotnick2 · CC BY-SA 3.0 · split and converted to MP3\nhttps://commons.wikimedia.org/wiki/File:English_alphabet.ogg\near, ay · Chris Melville · public domain · MP3 conversions of En-uk-ear.ogg and En-uk-a.ogg\nai · Association Shtooka, Judith Franck · CC BY 3.0 US · En-uk-I.ogg converted to MP3\noi · Wonderfool · CC BY-SA 3.0 · En-uk-oi.ogg converted to MP3\noh · Rockrunnerthecard · CC BY-SA 3.0 · En-uk-oh.ogg converted to MP3\nhttps://commons.wikimedia.org/wiki/File:En-uk-ear.ogg\nhttps://commons.wikimedia.org/wiki/File:En-uk-a.ogg\nhttps://commons.wikimedia.org/wiki/File:En-uk-I.ogg\nhttps://commons.wikimedia.org/wiki/File:En-uk-oi.ogg\nhttps://commons.wikimedia.org/wiki/File:En-uk-oh.ogg\now · Pvanp7 / Lingua Libre · CC0 · MP3 conversion https://commons.wikimedia.org/wiki/File:LL-Q1860_(eng)-Pvanp7-aʊ_(diphthong).wav\nair · Pvanp7 / Lingua Libre · CC0 · MP3 conversion https://commons.wikimedia.org/wiki/File:LL-Q1860_(eng)-Pvanp7-ɛə_(diphthong).wav\nure · Pvanp7 / Lingua Libre · CC0 · MP3 conversion https://commons.wikimedia.org/wiki/File:LL-Q1860_(eng)-Pvanp7-ʊə_(diphthong).wav\n\nWikimedia Commons phonetic recordings via https://github.com/Nico-Sanchez/schwa/tree/main/site/audio\nTrimmed and normalized there, distributed unchanged. Consonants may be demonstrated with a supporting vowel.\nOriginal metadata https://github.com/Nico-Sanchez/schwa/blob/main/src/commons.json\nii · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Close_front_unrounded_vowel.ogg\ni · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Near-close_near-front_unrounded_vowel.ogg\nu · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Near-close_near-back_rounded_vowel.ogg\nuu · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Close_back_rounded_vowel.ogg\ne · TFighterPilot · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Mid_front_unrounded_vowel.ogg\nschwa · Commons contributors, via Schwa · CC BY-SA 3.0 https://github.com/Nico-Sanchez/schwa/blob/main/site/audio/schwa.mp3\ner · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Open-mid_central_unrounded_vowel.ogg\noo · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Close-mid_back_rounded_vowel.ogg\nae · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Near-open_front_unrounded_vowel.ogg\nuh · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Near-open_central_unrounded_vowel.ogg\naa · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Open_back_unrounded_vowel.ogg\no · No machine-readable author provided. Denelson83 assumed (based on copyright claims). · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Open_back_rounded_vowel.ogg\ndh5 (legacy alias dh) · Muke · Public domain https://commons.wikimedia.org/wiki/File:En-us-this.ogg · Initial consonant 211–316 ms, pitch-preserving stretch, filtered and faded.\nzh · Peter Isotalo · CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Voiced_palato-alveolar_sibilant.ogg\nzh: short excerpts of the above recordings, high-pass filtered, faded and normalized. CC BY-SA 3.0\nAll other consonants: Buzzphonics https://github.com/hellodeborahuk/buzzphonics/tree/main/public/sounds\nRecorded clips from public/sounds, matching base names except c → k and j → dj. Trimmed, filtered, level adjusted, converted to MP3.\nMIT License\n\nCopyright (c) 2022 Debbie Dann\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n\ndh6 · Voiced dental fricative · Wikimedia Commons contributors (see file history), CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Voiced_dental_fricative.ogg · excerpt from 1.365–1.590 s of archived MP3, gain, fades, padded, no stretching. https://creativecommons.org/licenses/by-sa/3.0/\nthis6 · Dabblequeen · CC0 https://commons.wikimedia.org/wiki/File:This-prounciation-audio-nonlabial.ogg · trimmed silence, converted to mono MP3.\n';
// Runtime content only. Never persist a generated script beyond the current round.
function recent() {
  const relevant = state.log.slice(-45).reverse(),
    bank = new Map([
      ...Object.entries(labels),
      ...plan.map((x) => [x.word.toLowerCase(), x.meaning]),
    ]);
  const words = [
    ...new Set(
      [...relevant.filter((x) => !x.ok || x.help), ...relevant].map((x) =>
        x.word.toLowerCase(),
      ),
    ),
  ]
    .filter((x) => bank.has(x) && /^[a-z]{1,32}$/.test(x))
    .slice(0, 8);
  return words.map((word) => ({
    word,
    zh: bank.get(word).slice(0, 80),
    miss: relevant.some((x) => x.word.toLowerCase() === word && !x.ok),
  }));
}
function matchStep(items) {
  const words = mix(
    items.filter((x, i) => items.findIndex((y) => y.zh === x.zh) === i),
  ).slice(0, 4);
  return {
    type: "match",
    title: "听声音，找中文",
    w: words.map((x) => x.word).join(" · "),
    pairs: words,
    right: mix(words.map((_, i) => i)),
    answer: "完成",
    opts: ["完成"],
    explain: "配对完成，点英文可以再听一遍。",
  };
}
function matching() {
  const words = recent();
  for (const w of mix(keys))
    if (words.length < 4 && !words.some((x) => x.word === w))
      words.push({ word: w, zh: labels[w] });
  return [matchStep(words)];
}
function drawPairs() {
  const p = (run.pairs ??= { done: [], left: null, right: null, errors: 0 });
  const holder = document.querySelector("#pairs");
  holder.innerHTML = q.pairs
    .map((x, i) => {
      const j = q.right[i],
        done = p.done.includes(i);
      return (
        button(
          "left",
          done || p.show
            ? e(x.word)
            : icon("sound") +
                '<span class="wave">' +
                [6, 14, 23, 11, 18, 29, 19, 9, 16, 7]
                  .map((h) => '<i style="height:' + h + 'px"></i>')
                  .join("") +
                "</span>",
          "opt " + (done ? "paired" : p.left === i ? "selected" : ""),
          'data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 个读音"',
        ) +
        button(
          "right",
          e(q.pairs[j].zh),
          "opt " +
            (p.done.includes(j) ? "paired" : p.right === j ? "selected" : ""),
          'data-i="' + j + '"',
        )
      );
    })
    .join("");
}
function pair(a, i) {
  const p = run.pairs;
  if (a === "reveal") {
    p.show = true;
    run.help = true;
    save();
    return drawPairs();
  }
  if (a === "left") speak(q.pairs[i].word);
  if (p.done.includes(i) || run.feedback) return;
  p[a] = i;
  const h = root.querySelector(".hint");
  if (p.left !== null && p.right !== null) {
    const x = q.pairs[p.left],
      ok = p.left === p.right;
    state.log.push({
      day: day(),
      type: "pair",
      word: x.word,
      actual: q.pairs[p.right].zh,
      ok,
      help: !!p.show,
    });
    if (ok) {
      p.done.push(p.left);
      h.textContent = x.word + " · " + x.zh;
      fx(true);
    } else {
      p.errors++;
      run.help = true;
      h.textContent = "再听听这个词，换一个试试";
      fx(false);
    }
    p.left = p.right = null;
  }
  drawPairs();
  save();
  if (p.done.length === q.pairs.length) {
    chosen = [0];
    check();
  }
}
function assemble(s) {
  let lines = [],
    out = [];
  for (const l of s.lines) {
    const meta = {
      lines: [...lines],
      gloss: s.gloss,
      note: out.length ? "" : s.intro,
    };
    if (l.mode === "tiles") {
      const tokens = l.say.match(/[A-Za-z]+/g);
      out.push(
        choice(
          "tiles",
          "听下一句，排好词卡",
          l.say,
          tokens.join(" "),
          tokens,
          l.say + " · " + l.zh,
          meta,
        ),
      );
    }
    lines.push(l);
    if (l.mode === "read")
      out.push({
        ...meta,
        type: "talk",
        title: s.title,
        info: true,
        lines: [...lines],
      });
  }
  out.push(
    choice("talk", s.ask, s.title, s.options[0], s.options, s.why, {
      lines,
      gloss: s.gloss,
      branches: Array.isArray(s.branches) ? s.branches : [],
      branchByOption: Object.fromEntries(s.options.map((option, index) => [option, s.branches?.[index] || ""])),
    }),
  );
  const items = recent();
  if (items.length > 1) out.push(matchStep(items));
  return out;
}
function sceneSteps(plan) {
  const out = [];
  for (const node of plan?.nodes || []) {
    const d = node.data || {};
    if (node.template === "word-picture" && d.word) {
      out.push(choice("image", "选出对应的图片", d.word, d.word,
        Array.isArray(d.choices) ? d.choices : [d.word], d.word + " · " + (d.meaning || "")));
    } else if (node.template === "audio-choice" && d.word) {
      out.push(choice("listen", "你听到的是哪个词？", d.word, d.word,
        Array.isArray(d.choices) ? d.choices : [d.word], d.word + " · " + (d.meaning || "")));
    } else if (node.template === "translation-cards" && d.sentence) {
      const tokens = String(d.sentence).match(/[A-Za-z]+/g) || [];
      if (tokens.length) out.push(choice("tiles", "听下一句，排好词卡", d.sentence, tokens.join(" "), tokens, d.translation || d.sentence));
    } else if (node.template === "dialogue" || node.template === "story-node") {
      if (Array.isArray(d.lines) && d.lines.length) {
        out.push({type:"talk", title:d.title || "互动对话", info:true, lines:d.lines, gloss:d.gloss || {}});
        if (node.template === "story-node" && Array.isArray(d.options) && d.options.length >= 2) {
          const options = d.options.slice(0, 3).map(String);
          out.push(choice("talk", d.ask || "接下来发生什么？", node.id, options[0], options,
            d.why || "根据前面的对话选择。", {
              lines:d.lines,
              gloss:d.gloss || {},
              branches:Array.isArray(d.branches) ? d.branches.slice(0, options.length) : [],
              branchByOption:Object.fromEntries(options.map((option, index) => [option, String(d.branches?.[index] || "")]))
            }));
        }
      }
    } else if (node.template === "phonics-lab" && d.word) {
      out.push({type:"parts", w:d.word, title:"点一点，听每个音", info:true});
    }
  }
  const recentWords = recent();
  if (recentWords.length > 1) out.push(matchStep(recentWords));
  return out;
}
function requestScene() {
  if (!embedded || !plan.length) return note("需要主站今日词库才能编排场景");
  popup("正在编排学习场景", "<p>AI 将从已登记的场景模板、题型插件和素材中组合本轮练习。</p><p>不会执行任意脚本；失败时仍可继续基础课程。</p>");
  dialog.dataset.sceneWaiting = crypto.randomUUID();
  parent.postMessage({kind:"cafe-scene", words:plan.map(x => ({id:x.id,word:x.word,meaning:x.meaning}))}, location.origin);
}
function requestStory() {
  const words = recent();
  if (!embedded || !words.length)
    return popup(
      "随学故事",
      "<p>" +
        (!embedded
          ? "独立体验版没有连接拾页 AI 服务。可先体验听音配对，主站会根据刚练过的词即时生成对话。"
          : "先完成几道词汇题，再用刚练过的词生成新故事。") +
        "</p>" +
        button("fallback", "练听音配对", "cta"),
    );
  popup(
    "正在编排故事",
    "<p>本轮选词为 " +
      e(words.map((x) => x.word).join(" · ")) +
      "。优先使用需要巩固的词。</p><p>使用主站配置的 AI 服务和预算。</p>",
  );
  dialog.dataset.waiting = crypto.randomUUID();
  parent.postMessage(
    { kind: "cafe-story", input: { words, round: dialog.dataset.waiting } },
    location.origin,
  );
}
dialog.addEventListener("close", () => {
  delete dialog.dataset.waiting;
});
addEventListener("message", (ev) => {
  if (ev.data?.kind === "scene-result" && embedded && dialog.dataset.sceneWaiting) {
    delete dialog.dataset.sceneWaiting;
    if (!ev.data.result?.nodes?.length) {
      dialog.close();
      note("暂时无法编排场景，已切换基础课程");
      const fallback = courses[3]?.();
      if (fallback?.length) begin(3, fallback);
      return;
    }
    dialog.close();
    const steps = sceneSteps(ev.data.result);
    if (steps.length) begin(3, steps);
    else note("场景没有可用的学习步骤，已保留基础课程");
    return;
  }
  if (
    !embedded ||
    ev.origin !== location.origin ||
    ev.source !== parent ||
    ev.data?.kind !== "story-result" ||
    !dialog.open ||
    !dialog.dataset.waiting ||
    ev.data.round !== dialog.dataset.waiting
  )
    return;
  delete dialog.dataset.waiting;
  if (!ev.data.result) {
    dialog.querySelector("p").textContent =
      "暂时不能生成故事，" + String(ev.data.reason || "请检查 AI 设置或预算");
    dialog.querySelector("p:last-child").innerHTML = run
      ? button("close", "继续原来的练习", "cta")
      : button("fallback", "先练听音配对", "cta");
    return;
  }
  dialog.close();
  const steps = assemble(ev.data.result);
  if (run && run.feedback) {
    run.steps.splice(run.index + 1, 0, ...steps);
    run.inserted = true;
    return check();
  }
  begin(2, steps);
});

if (!embedded) init();
else {
  addEventListener("message", (ev) => {
    if (ev.origin !== location.origin || ev.source !== parent) return;
    if (ev.data?.kind === "cafe-sync-result") {
      if (ev.data.ok) localStorage.removeItem("atlas.cafe.pending." + account);
      else note("学习记录暂未同步：" + (ev.data.reason || "请稍后重试"));
      return;
    }
    if (ev.data?.kind === "cafe-rewards-result") {
      const r = ev.data.result;
      if (!r) return note("成长数据暂时不可用");
      popup("学习成长", "<div class=\"card\"><p>连续学习：<b>" +
        Number(r.currentDays || 0) + " 天</b></p><p>最佳连续：" +
        Number(r.bestDays || 0) + " 天</p><p>累计学习日：" +
        Number(r.totalDays || 0) + " 天</p><p>经验值：" +
        Number(r.xp || 0) + " XP</p></div><h3>成就</h3>" +
        (r.achievements || []).map(a => "<p>" + (a.unlocked ? "🏅" : "🔒") + " " +
          e(a.label) + " · " + e(a.description) + "</p>").join(""));
      return;
    }
    if (
      ev.data.kind !== "cafe-plan" ||
      state
    )
      return;
    account = ev.data.account;
    daily = ev.data.goal;
    plan = (ev.data.words ?? []).filter((item) =>
      item && item.id && item.word && item.meaning
    );
    try {
      const pending = JSON.parse(localStorage.getItem("atlas.cafe.pending." + (ev.data.account || "")) || "null");
      if (pending) parent.postMessage({ kind: "cafe-sync", payload: pending }, location.origin);
    } catch {}
    // The embedded player uses the authenticated plan as its vocabulary source.
    // Keep the demo bank available for dedicated practice, but never replace a
    // real word with a demo card in "我的今日词库".
    for (const item of plan) {
      const word = String(item.word).trim().toLowerCase();
      if (/^[a-z][a-z'-]{0,47}$/.test(word)) labels[word] = String(item.meaning).trim();
    }
    keys = Object.keys(labels);
    for (const item of ev.data.assets ?? [])
      if (typeof item.svg === "string" && item.svg.startsWith("<svg"))
        library.set(item.asset, item.svg);
    init();
  });
  parent.postMessage({ kind: "cafe-ready" }, location.origin);
}
