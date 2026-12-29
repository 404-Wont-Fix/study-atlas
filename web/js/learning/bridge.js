window.addEventListener("atlas-lesson", async () => {
  if (document.querySelector("#lesson-frame")) return;
  const owner = prefix,
    frame = document.createElement("iframe");
  frame.id = "lesson-frame";
  frame.title = "拾页互动学词";
  frame.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;border:0;background:#faf9f3;z-index:2147483646";
  const restore = document.body.style.overflow;
  const close = () => {
    window.removeEventListener("message", receive);
    frame.remove();
    document.body.style.overflow = restore;
  };
  let busy = false;
  async function receive(ev) {
    if (
      ev.origin !== location.origin ||
      ev.source !== frame.contentWindow ||
      !ev.data
    )
      return;
    if (owner !== prefix || ev.data.kind === "cafe-close") return close();
    const send = (data) =>
      frame.contentWindow?.postMessage(data, location.origin);
    if (ev.data.kind === "cafe-ready") {
      try {
        const [p, library] = await Promise.all([
          api("study/plan"),
          api("lesson/assets").catch(() => ({ assets: [] })),
        ]);
        if (owner !== prefix) return close();
        const rows = new Map();
        for (const item of p.items || [])
          if (
            item.row?.word &&
            item.row.meaning &&
            !(
              item.bucket === "new" &&
              new Date(p.date + "T12:00:00Z").getUTCDay() === 0
            )
          )
            rows.set(item.id, {
              word: item.row.word,
              meaning: item.row.meaning,
            });
        send({
          kind: "cafe-plan",
          goal: p.settings.dailyNew,
          account: owner,
          assets: library?.assets || [],
          words: [...rows.values()].slice(0, 100),
        });
      } catch {
        close();
        toast("今日计划读取失败，请检查连接后重试");
      }
    }
    if (ev.data.kind === "cafe-story") {
      const round = ev.data.input?.round;
      if (busy)
        return send({
          kind: "story-result",
          round,
          reason: "上一轮仍在生成，请稍后再试",
        });
      busy = true;
      try {
        const res = await api("ai-service/task", {
          task: "story",
          input: ev.data.input,
          requestId: crypto.randomUUID(),
        });
        send({
          kind: "story-result",
          round,
          result: res.result,
          reason: res.reason,
        });
      } catch (err) {
        send({ kind: "story-result", round, reason: err.message });
      } finally {
        busy = false;
      }
    }
  }
  window.addEventListener("message", receive);
  frame.src = "/lesson/index.html?atlas=1";
  document.body.style.overflow = "hidden";
  document.body.append(frame);
});
