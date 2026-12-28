// Original vector scenery. The actions use the same dispatcher as the navigation.
const trees = Array.from({ length: 80 }, (_, i) => ({
  x: (i * 191) % 800,
  y: 223 + Math.sin(i * 7) * 23,
  k: 0.25 + (i % 9) / 16,
}));
export function Valley({ interactive = false }: { interactive?: boolean }) {
  const link = (a: string, label: string) =>
    interactive
      ? {
          "data-a": a,
          role: "button",
          tabIndex: 0,
          "aria-label": label,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (["Enter", " "].includes(e.key)) {
              e.preventDefault();
              e.currentTarget.dispatchEvent(
                new MouseEvent("click", { bubbles: true }),
              );
            }
          },
        }
      : {};
  return (
    <svg
      className="valley"
      viewBox="0 0 800 360"
      preserveAspectRatio="none"
      aria-hidden={!interactive}
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset=".56" stopColor="var(--haze)" />
        </linearGradient>
        <g id="fir">
          <path
            fill="#456852"
            d="M0 0l-4-1 1-17-14 2 9-14-7 1 9-19-5 2 10-32 12 33-5-2 8 20-6-4 11 17-17-3 1 17"
          />
          <path
            fill="#233f36"
            opacity=".4"
            d="M0-74v58l18 2-11-17 7 4-8-20 5 2Z"
          />
        </g>
        <g id="house" stroke="#77583c" strokeWidth="1.6">
          <path fill="#ffe6ad" d="M0 0v-26l18-17 38 16V0Z" />
          <path fill="#b86239" d="M-5-23l19-24h37l13 24H31L14-42 1-23Z" />
          <path fill="#72523d" d="M11 0v-15h8V0m18-18h6v7h-6m10-7h6v7h-6" />
        </g>
        <path id="leaf" d="M0 0Q-24-33 2-70Q28-30 0 0" />
      </defs>
      <rect width="800" height="360" fill="url(#sky)" />
      <g {...link("theme", "切换昼夜")}>
        <title>切换昼夜</title>
        <circle cx="568" cy="85" r="70" fill="#fff6c4" opacity=".2" />
        <circle cx="568" cy="85" r="48" fill="#fff3bc" />
        <circle className="moon" cx="587" cy="69" r="39" fill="var(--sky)" />
      </g>
      <g fill="var(--cloud)">
        <path d="M198 96q64-10 94-7 25-40 66-24 32-66 88 9 38-7 56 16l52 4Z" />
        <path d="M610 61q26-6 43-5 26-53 59-19 31-27 61 13l32 7Z" />
      </g>
      <path
        fill="#91aaa0"
        d="M0 151L132 96 217 131 327 112 385 142 452 108 541 151 661 95 800 130V250H0"
      />
      <path
        fill="#65897a"
        d="M0 166L172 119 327 173 401 151 514 181 636 146 800 108V230H0"
      />
      <path fill="#bbc077" d="M0 221Q152 113 431 182T800 147V320H0" />
      <path fill="#859952" d="M0 185Q295 246 537 184T800 154V311H0" />
      <path
        d="M536 177Q627 183 520 203T464 270H342Q331 227 506 200T536 177"
        fill="#efd497"
      />
      <g fill="none" stroke="#425947" strokeWidth="2.6" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            transform={`translate(${372 + i * 35} ${52 - i * 6 + (i % 2) * 16}) scale(${1 - i * 0.18})`}
            d="M0 0q12 1 16 8 3-9 14-11"
          />
        ))}
      </g>
      <use href="#house" transform="translate(316 176) scale(.7)" />
      <use href="#house" transform="translate(360 179) scale(.5)" />
      <g {...link("nav:12", "打开学习日历")}>
        <title>学习日历</title>
        <path
          fill="#ffe5ac"
          stroke="#715538"
          strokeWidth="2"
          d="M595 185l8-68h31l8 68Z"
        />
        <path fill="#b95b32" d="M593 122l26-30 25 30Z" />
        <path d="M612 185v-15a6 6 0 0112 0v15m-9-42v-9h6v9" fill="#71462a" />
        <g className="sails">
          {[0, 90, 180, 270].map((a) => (
            <path
              key={a}
              transform={`rotate(${a} 618 120)`}
              d="M618 120V62h13v39h-13"
              fill="#f5cc86"
              stroke="#705137"
              strokeWidth="3"
            />
          ))}
        </g>
      </g>
      <use href="#house" transform="translate(654 182) scale(.88)" />
      {trees
        .filter((t) => t.x < 375 || t.x > 603)
        .map((t) => (
          <use
            key={t.x}
            href="#fir"
            transform={`translate(${t.x} ${t.y}) scale(${t.k})`}
          />
        ))}
      <path fill="#446345" d="M0 226Q320 203 434 244T800 184V300H0" />
      <g fill="#ffda77">
        {trees.map((t) => (
          <circle key={t.x} cx={t.x} cy={254 + (t.y % 23)} r={t.k * 3} />
        ))}
      </g>
      <path
        fill="#ca8952"
        stroke="#784c32"
        strokeWidth="4"
        d="M0 278H804V365H0Z"
      />
      <path
        stroke="#aa6b40"
        strokeWidth="3"
        d="M0 304h800M0 347h800m-330-14h151m-271-21h100m226 12h108"
      />
      <ellipse
        cx="555"
        cy="322"
        rx="236"
        ry="17"
        fill="#663e2c"
        opacity=".42"
      />
      <g {...link("nav:10", "翻开词典")} stroke="#543d2b" strokeWidth="4">
        <title>翻开词典</title>
        {["#526b52", "#ac5533", "#e1ad54"].map((c, i) => (
          <g
            key={c}
            transform={`translate(${620 + (i % 2) * 14} ${307 - i * 27})`}
          >
            <rect width="163" height="27" rx="6" fill={c} />
            <path d="M104 4h59v19h-59q-8-10 0-19" fill="#ffe4ae" />
            <path
              d="M11 4v19m6 0V4m69 0v19m6 0V4"
              stroke="#ffe09a"
              strokeWidth="2"
            />
          </g>
        ))}
      </g>
      <g transform="translate(708 227)" stroke="#374a30" strokeWidth="2">
        {[-70, -45, -22, 4, 33, 65].map((a, i) => (
          <use
            key={a}
            href="#leaf"
            transform={`rotate(${a}) scale(1 ${1 + (i % 3) * 0.38})`}
            fill={["#66823e", "#95aa50", "#506b41"][i % 3]}
          />
        ))}
        <path fill="#bc623b" d="M-35-16h70L25 26h-49Z" />
        <rect x="-39" y="-19" width="78" height="12" rx="3" fill="#e2985a" />
      </g>
      <g
        {...link("nav:1", "打开试卷夹")}
        stroke="#593f2a"
        strokeWidth="4"
        strokeLinejoin="round"
      >
        <title>打开试卷夹</title>
        <path d="M301 332l51-64h201l52 63-147 10Z" fill="#7c462f" />
        <path d="M310 324l46-60 98 11 92-13 49 62-138 12Z" fill="#e5b978" />
        <path
          fill="#ffedc2"
          d="M315 318l40-56q53-13 98 8 36-23 93-10l43 57q-80-9-133 15-50-22-141-14Z"
        />
        <path d="M453 270l3 62" stroke="#b69769" />
        <path d="M488 267l17 73 5-8 11 6-19-74Z" fill="#bb5632" stroke="none" />
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M${359 - 5 * i} ${273 + 6 * i}q49-6 ${77 + 5 * i} 6m82-10l${24 + i * 4} -1`}
            fill="none"
            stroke="#c29e71"
            strokeWidth="2"
          />
        ))}
      </g>
      <g
        {...link("nav:11", "学习工具")}
        transform="translate(553 208)"
        stroke="#573c29"
        strokeWidth="4"
      >
        <title>学习工具</title>
        <circle cx="62" cy="30" r="18" fill="none" />
        <path fill="#fff0c4" d="M0 0h64l-6 53q-27 15-52 0Z" />
        <ellipse cx="32" rx="32" ry="9" fill="#835136" />
        <path d="M8 42h49" stroke="#759284" strokeWidth="6" />
        <g className="steam" fill="none" stroke="#fff6cd" strokeLinecap="round">
          <path d="M22-19c-16-16 12-25 2-39M40-20c-15-15 14-24 0-43" />
        </g>
      </g>
    </svg>
  );
}
