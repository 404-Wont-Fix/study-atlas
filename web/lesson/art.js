const icon = (name, size = 22) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  {
    sound: "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
    tune: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
    back: "M19 12H4m7-7-7 7 7 7",
    go: "M4 12h15m-7-7 7 7-7 7",
    ok: "M4 13l5 5L20 6",
    close: "M6 6l12 12M6 18 18 6",
    book: "M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    fire: "M13 2Q1 13 6 19q6 6 12-1 4-6-2-10l-1 4q-3-4-2-10z",
    refresh: "M4 11a8 8 0 1 1 2 7M4 4v7h7",
    play: "M7 4v16l13-8z",
  }[name] +
  '"/></svg>';
const drawing = (s) =>
  '<svg viewBox="0 0 120 120" aria-hidden="true">' + s + "</svg>";
function catFace(white = false) {
  return (
    '<g class="face"><path fill="' +
    (white ? "#aea2e8" : "#ffab53") +
    '" d="M14 52 18 17Q20 8 27 13L46 29Q60 26 74 29L94 13Q102 9 103 19L107 54Q121 105 60 105T14 52"/><path fill="#ff7f70" d="m25 26-2 18 15-9m57-9 2 18-15-9"/><path fill="#e77745" d="M43 30q6 28 9-2m3 0q5 35 10 0m3 0q4 30 10 3"/><path fill="#fff3d9" d="M21 86Q29 61 60 72Q92 60 101 86Q90 105 60 105T21 86"/><g fill="#332b38" class="eyes"><ellipse cx="39" cy="61" rx="4" ry="6"/><ellipse cx="81" cy="61" rx="4" ry="6"/></g><path d="M35 74h-9m59 0h9" stroke="#f6846b" stroke-width="6" stroke-linecap="round"/><path d="M54 70q6-4 12 0l-6 6z" fill="#42303a"/><path d="M50 78q5 7 10-3 5 10 10 3" stroke="#42303a" fill="none" stroke-width="3" stroke-linecap="round"/></g>'
  );
}
const mug =
  '<path d="M81 55Q119 45 103 74Q99 81 83 81" stroke="#419582" stroke-width="10" fill="none"/><path d="M16 46h76q0 52-28 52H45Q16 98 16 46" fill="#69c8ae"/><ellipse fill="#b0e6c7" cx="54" cy="46" rx="38" ry="10"/><path d="M27 57q1 18 9 23" stroke="#c9f6da" stroke-width="6" fill="none" stroke-linecap="round"/>';
const art = {
  cat: catFace(),
  cup: mug,
  coffee:
    mug +
    '<ellipse cx="54" cy="47" rx="33" ry="7" fill="#754531"/><path d="M43 47q0-7 11-2 14-4 10 3l-10 4" fill="#f1ce9b"/><path d="M40 31q-8-7 0-15m15 13q-8-7 0-17m15 19q-8-7 0-15" fill="none" stroke="#c79871" stroke-width="4" stroke-linecap="round"/>',
  apple:
    '<path d="M61 39Q3 16 21 79Q32 114 60 101Q94 115 102 65Q103 22 61 39" fill="#ed594b"/><path d="M59 41Q59 22 50 15" fill="none" stroke="#6f4430" stroke-width="6" stroke-linecap="round"/><path d="M62 31Q59 9 92 13Q87 33 62 31" fill="#539e55"/><path d="M32 60q1-9 9-11" stroke="#ffa691" fill="none" stroke-width="8" stroke-linecap="round"/>',
  tea:
    mug.replaceAll("#69c8ae", "#f5b744").replace("#419582", "#db922f") +
    '<ellipse cx="54" cy="47" rx="33" ry="7" fill="#bc6b26"/><path d="M60 44q16-6 14 24" stroke="#fff" stroke-width="2" fill="none"/><rect x="65" y="64" width="19" height="21" rx="3" fill="#fff9ea"/>',
  milk: '<path d="M30 43 47 24v-9h40v10l8 18v62H30" fill="#fff" stroke="#c2dfeb" stroke-width="3"/><path d="M70 43 86 24l9 19v62H70" fill="#a8d1eb"/><path d="M30 43 47 24h39L70 43M30 54h40v39H30" fill="#68ace0"/><path fill="white" d="M50 61Q33 85 50 85T50 61"/>',
  water:
    '<path d="M21 22h78l-9 83H30z" fill="#e3f6ff" stroke="#a2cce2" stroke-width="4"/><path d="M28 52q16-10 32 0t32 0l-6 48H34z" fill="#54bbe7"/><path d="m37 36 5 45" stroke="white" stroke-width="6" stroke-linecap="round"/>',
  bread:
    '<path fill="#f3ae50" stroke="#c77632" stroke-width="5" d="M22 63Q-1 23 50 19Q104 15 105 42L97 63v35H22z"/><path fill="#ffe4a9" d="M30 59Q8 29 50 27Q110 27 88 58v31H30z"/><path stroke="#e8ba6d" stroke-width="7" stroke-linecap="round" d="M44 47h1m16 21h1m9-28h1"/>',
  cake: '<path fill="#e59563" d="M16 62 99 35v53l-83 17z"/><path d="M16 86 99 66" stroke="#ffebc6" stroke-width="9"/><path fill="#ffadaf" d="m16 62 62-39 21 12-83 27v13l83-24V35"/><circle cx="68" cy="29" r="14" fill="#e95149"/><path d="M68 18q0-9 12-11" fill="none" stroke="#53906b" stroke-width="5"/>',
  egg: '<path fill="#fff" stroke="#ebd8b9" stroke-width="3" d="M22 46Q34 2 70 26Q113 24 104 70Q92 109 61 98Q-7 106 22 46"/><circle cx="59" cy="60" r="25" fill="#ffb537"/><ellipse cx="51" cy="51" rx="8" ry="5" fill="#ffe08a"/>',
};
const hero = drawing(
  '<circle cx="60" cy="65" r="51" fill="#ffdfa0"/>' +
    catFace() +
    '<g transform="translate(32 60) scale(.53)">' +
    art.coffee +
    '</g><g fill="#ffeecb"><ellipse cx="35" cy="98" rx="13" ry="11"/><ellipse cx="86" cy="98" rx="13" ry="11"/></g><path fill="#fff9cd" d="M7 25l3 8 7 2-7 3-3 8-3-8-6-3 6-2M111 61l3 8 7 2-7 3-3 8-3-8-6-3 6-2"/>',
);
