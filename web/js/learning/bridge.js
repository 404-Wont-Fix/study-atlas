// Preserve stable vocabulary identities for subsequent authenticated event sync.
// A plan response is the authority: demo words must never fill a real plan gap.
function lessonPlanWords(p) {
  const reviewOnly = Number(p.settings?.dailyNew) === 0 ||
    new Date(p.date + "T12:00:00Z").getUTCDay() === 0;
  const rows = new Map();
  for (const item of p.items || []) {
    if (!item.row?.word || !item.row.meaning || !item.id ||
        (reviewOnly && item.bucket === "new")) continue;
    const id = String(item.id);
    if (!rows.has(id)) rows.set(id, {
      id,
      word: item.row.word,
      meaning: item.row.meaning,
      bucket: item.bucket,
      rev: item.row.rev ?? 0,
      base: item.row.tries ?? 0,
    });
  }
  return [...rows.values()].slice(0, 100);
}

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
    if (ev.data.kind === "cafe-rewards") {
      try {
        const result = await api("lesson/rewards");
        send({kind: "cafe-rewards-result", result});
      } catch (err) {
        send({kind: "cafe-rewards-result", reason: err.message});
      }
      return;
    }
    const send = (data) =>
      frame.contentWindow?.postMessage(data, location.origin);
    if (ev.data.kind === "cafe-ready") {
      try {
        const [p, library] = await Promise.all([
          api("study/plan"),
          api("lesson/assets").catch(() => ({ assets: [] })),
        ]);
        if (owner !== prefix) return close();
        const words = lessonPlanWords(p);
        send({
          kind: "cafe-plan",
          goal: p.settings.dailyNew,
          account: owner,
          assets: library?.assets || [],
          words,
        });
      } catch {
        close();
        toast("今日计划读取失败，请检查连接后重试");
      }
    }
    if (ev.data.kind === "cafe-sync") {
      try {
        const payload = ev.data.payload;
        if (!payload || !Array.isArray(payload.events) || !payload.events.length) return;
        const res = await api("folio", payload);
        const reward = await api("lesson/rewards", {
          source: "interactive-lesson",
          day: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date()),
        }).catch(() => null);
        send({ kind: "cafe-sync-result", ok: true, result: res, reward });
      } catch (err) {
        send({ kind: "cafe-sync-result", ok: false, reason: err.message });
      }
    }
    if (ev.data.kind === "cafe-scene") {
      if (busy) return send({kind:"scene-result", reason:"上一轮仍在生成，请稍后再试"});
      busy = true;
      try {
        const [manifest, library, catalog] = await Promise.all([
          api("lesson/scenes"),
          api("lesson/assets").catch(() => ({assets:[]})),
          api("lesson/catalog").catch(() => ({rows:[]})),
        ]);
        const words = (ev.data.words || []).filter(x => x && x.word && x.meaning).slice(0, 20);
        const catalogTemplates = catalog.rows?.filter(x => x.kind === "scene" && x.enabled !== 0).map(x => ({id:x.id, version:x.version, label:x.label, ...(x.definition || {})}));
        const catalogPlugins = catalog.rows?.filter(x => x.kind === "plugin" && x.enabled !== 0).map(x => ({id:x.id, version:x.version, label:x.label, ...(x.definition || {})}));
        const res = await api("ai-service/task", {
          task:"scene",
          input:{words, templates:catalogTemplates?.length ? catalogTemplates : (manifest.templates || []), plugins:catalogPlugins?.length ? catalogPlugins : (manifest.plugins || []), assets:library.assets || []},
          requestId:crypto.randomUUID(),
        });
        send({kind:"scene-result", result:res.result, reason:res.reason});
      } catch (err) { send({kind:"scene-result", reason:err.message}); }
      finally { busy = false; }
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
