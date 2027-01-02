import {SpeechSettings} from "./speech";
import { Source, Voice, Access, Vault, type Panels } from "./panels";
import {
  CalendarCheck,
  NotebookTabs,
  Send,
  Settings2,
  Download,
  History,
} from "lucide-react";
import { Button } from "../kit/button";
import { LessonCatalog, type CatalogRow } from "./lesson-catalog";
import { PhonicsAudit } from "./phonics-audit";
export type SettingsPage = Panels & {
  kind: "preferences";
  theme: string;
  layout: string;
  catalog: CatalogRow[];
  catalogRefresh: () => Promise<CatalogRow[]>;
  catalogToggle: (row: CatalogRow) => Promise<CatalogRow[]>;
};
export type ToolsPage = {
  kind: "tools";
  tools: [string, string, string, string][];
};
function Mini() {
  return (
    <span className="p-mini">
      <i />
      <i />
      <i />
      <strong>Aa</strong>
      <b />
      <b />
      <em />
    </span>
  );
}
export function Preferences(m: SettingsPage) {
  return (
    <div className="prefs">
      <div className="tabs10">
        {(
          [
            ["prefs7", "学习计划与场景", CalendarCheck],
            ["ai", "模型与预算", Settings2],
            ["ledger7", "AI 用量与诊断", NotebookTabs],
            ["handoff7", "GPT 教学衔接", Send],
          ] as const
        ).map(([key, name, Icon]) => (
          <Button key={key} data-lab={key} variant="outline">
            <Icon />
            {name}
          </Button>
        ))}
      </div>
      <div className="prefsGrid">
        <section className="p-panel p-preferences">
        <div className="p-title">
          <h2>学习偏好</h2>
          <small>自动保存到本机</small>
        </div>
        <h3>界面主题</h3>
        <div className="p-swatches">
          {[
            ["light", "浅色"],
            ["dark", "深色"],
            ["auto", "跟随系统"],
          ].map(([id, label]) => (
            <button
              key={id}
              data-a={"skin:" + id}
              className="p-choice"
              aria-pressed={m.theme === id}
              aria-label={label}
            >
              <span className={"p-preview " + id}>
                <Mini />
                {id === "auto" && <Mini />}
              </span>
              <span className="p-pick">
                <i />
                {label}
              </span>
            </button>
          ))}
        </div>
        <h3>默认答题方式</h3>
        <div className="p-layouts">
          {[
            ["one", "逐题模式", "每次专注一道题"],
            ["all", "整卷模式", "每页 10 题，随时切换"],
          ].map(([id, label, desc]) => (
            <button
              key={id}
              data-a={"layout:" + id}
              className="p-layout"
              aria-pressed={m.layout === id}
              aria-label={label}
            >
              <span className={"p-sheets " + id}>
                <i />
                {id === "all" && <i />}
              </span>
              <span>
                <b>{label}</b>
                <small>{desc}</small>
              </span>
              <i className="p-dot" />
            </button>
          ))}
        </div>
        <small>新试卷使用此设置，已有草稿保留上次的答题方式。</small>
      </section>
      <Source m={m.connection} />
      <LessonCatalog rows={m.catalog} onRefresh={m.catalogRefresh} onToggle={m.catalogToggle} />
      <PhonicsAudit />
      <SpeechSettings />
      <Voice m={m.audio} />
      <Access m={m.ai} />{" "}
      <section className="p-panel p-storage">
        <div className="p-title">
          <h2>本机与备份</h2>
          <Button data-a="backup" className="p-export">
            <Download />
            导出学习记录
          </Button>
        </div>
        <Vault m={m.vault} />
        <small>清除试卷缓存会保留草稿。请勿在交卷前清除浏览器站点数据。</small>
      </section>
      <section className="p-panel p-links">
        <h2>使用手册</h2>
        <button data-a="guide">
          如何让 AI 出卷 <span>→</span>
        </button>
        {[
          ["/ai/", "AI 使用目录"],
          ["/README.md", "操作与部署文档"],
          ["/LICENSE", "原作者 404-Wont-Fix · MIT"],
        ].map(([url, label]) => (
          <a key={url} target="_blank" rel="noopener" href={url}>
            {label}
            <span>↗</span>
          </a>
        ))}
      </section>
      </div>
    </div>
  );
}
export function Tools({ tools }: ToolsPage) {
  return (
    <div className="toolShelf">
      <div className="tabs10">
        <Button data-a="kit:8">
          <History />
          训练记录
        </Button>
      </div>
      {[
        [0, 1, 2],
        [3, 4, 5],
        [6, 7],
      ].map((group, j) => (
        <section key={j} className="bin">
          <h3>{["发音基础", "听 · 说 · 写", "全学科"][j]}</h3>
          {group.map((i) => {
            const [name, num, desc, art] = tools[i];
            return (
              <button
                key={i}
                className={"toolCard kit" + i}
                data-a={"kit:" + i}
              >
                <i>{art}</i>
                <small>
                  0{i + 1}　/　{num}
                </small>
                <b>{name}</b>
                <span>{desc}</span>
              </button>
            );
          })}
        </section>
      ))}
      <small>
        教学采用传统英式 44 音体系 ·{" "}
        <a href="/audio/credits.txt" target="_blank" rel="noopener">
          录音来源与许可
        </a>
      </small>
    </div>
  );
}
