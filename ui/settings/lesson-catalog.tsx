import {useState} from "react";
import {RefreshCw} from "lucide-react";
import {Button} from "../kit/button";
export type CatalogRow={id:string;kind:"plugin"|"scene";version:number;label:string;enabled:number};
type Props={rows?:CatalogRow[];onRefresh?:()=>Promise<CatalogRow[]>;onToggle?:(row:CatalogRow)=>Promise<CatalogRow[]>};
export function LessonCatalog({rows:initialRows=[],onRefresh,onToggle}:Props){
  const [rows,setRows]=useState(initialRows),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const refresh=async()=>{if(!onRefresh)return;setBusy(true);try{setRows(await onRefresh());setMessage("")}catch{setMessage("读取场景目录失败")}finally{setBusy(false)}};
  const toggle=async(row:CatalogRow)=>{if(!onToggle)return;setBusy(true);try{setRows(await onToggle(row));setMessage("已保存")}catch{setMessage("保存失败，请检查连接和权限")}finally{setBusy(false)}};
  return <section className="p-panel lessonCatalog p-wide"><div className="p-title"><div><h2>学习场景与插件</h2><small>AI 只能使用已启用的模板和插件，改动会影响后续编排</small></div><Button variant="outline" onClick={()=>void refresh()} disabled={busy}><RefreshCw/>刷新</Button></div>{message&&<p role="status">{message}</p>}{rows.length===0?<p>目录尚未初始化，将使用内置安全清单。</p>:<div className="catalogRows">{rows.map(row=><div className="catalogRow" key={row.id}><div><b>{row.label}</b><small>{row.kind==='scene'?"场景模板":"题型插件"} · v{row.version} · {row.id}</small></div><Button variant={row.enabled?"default":"outline"} onClick={()=>void toggle(row)} disabled={busy}>{row.enabled?"已启用":"已停用"}</Button></div>)}</div>}<small>素材和知识白名单仍需通过对应审核接口维护；AI 预算沿用现有设置，无预算时自动回退基础课程。</small></section>;
}

