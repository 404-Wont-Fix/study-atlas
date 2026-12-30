// Scene templates are declarative data. AI may compose these descriptors only;
// it cannot submit JavaScript, HTML, SQL, URLs, or arbitrary component names.
import {pluginById, pluginManifest} from './plugins.js'

export const SCENE_TEMPLATES = Object.freeze([
  {id:'word-picture', version:1, label:'单词选图', slots:['prompt','assets','choices'], plugins:['image'], fallback:'meaning'},
  {id:'audio-choice', version:1, label:'听音选词', slots:['speaker','audio','choices'], plugins:['listen'], fallback:'meaning'},
  {id:'translation-cards', version:1, label:'句子翻译', slots:['speaker','sentence','tiles'], plugins:['tiles'], fallback:'meaning'},
  {id:'dialogue', version:1, label:'情景对话', slots:['characters','lines','gloss'], plugins:['talk','listen'], fallback:'meaning'},
  {id:'story-node', version:1, label:'互动故事节点', slots:['title','characters','narration','lines','question','branches'], plugins:['talk','tiles','meaning'], fallback:'dialogue'},
  {id:'phonics-lab', version:1, label:'自然拼读', slots:['word','parts','phoneme','audio'], plugins:['parts','sound','gap'], fallback:'listen'},
  {id:'review-result', version:1, label:'学习结算', slots:['score','streak','weakness'], plugins:[], fallback:'dialogue'},
])
const templateMap = new Map(SCENE_TEMPLATES.map(x => [x.id, x]))
const plain = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n && !/[<>]/.test(x)
const safeId = x => typeof x === 'string' && /^[a-z][a-z0-9-]{1,47}$/.test(x)

export function sceneManifest() {
  return SCENE_TEMPLATES.map(x => ({...x, slots:[...x.slots], plugins:[...x.plugins]}))
}

export function validateScenePlan(plan, {words = [], assets = [], templates = SCENE_TEMPLATES, plugins = pluginManifest()} = {}) {
  const activeTemplates = new Map(templates.map(x => [x.id, x]))
  const activePlugins = new Map(plugins.map(x => [x.id, x]))
  if (!plan || typeof plan !== 'object' || Array.isArray(plan) ||
      !Array.isArray(plan.nodes) || plan.nodes.length < 1 || plan.nodes.length > 30) {
    throw Object.assign(new Error('场景计划格式无效'), {code:'SCENE_INVALID', status:400})
  }
  const allowedWords = new Set(words.map(x => String(x.word || x).toLowerCase()))
  const allowedAssets = new Set(assets.map(x => String(x.asset || x)))
  const nodes = plan.nodes.map((node, index) => {
    if (!node || !safeId(node.id) || !activeTemplates.has(node.template)) {
      throw Object.assign(new Error('场景模板未登记：' + (node?.template || '')), {code:'SCENE_TEMPLATE', status:400})
    }
    const template = activeTemplates.get(node.template)
    if (!Array.isArray(node.plugins) || node.plugins.length < 1 ||
        node.plugins.length > 8 || node.plugins.some(id => !template.plugins.includes(id) || !activePlugins.has(id))) {
      throw Object.assign(new Error('场景插件不符合模板：' + node.template), {code:'SCENE_PLUGIN', status:400})
    }
    const data = node.data && typeof node.data === 'object' && !Array.isArray(node.data) ? node.data : {}
    const serialized = JSON.stringify(data)
    if (serialized.length > 12000 || /<script|javascript:|on[a-z]+\s*=/i.test(serialized)) {
      throw Object.assign(new Error('场景数据包含不安全内容'), {code:'SCENE_DATA', status:400})
    }
    // An English token does not imply a reference to an illustration.
    const walk = (value, field = '') => {
      if (Array.isArray(value)) return value.forEach(v => walk(v,field))
      if (value && typeof value === 'object') return Object.entries(value).forEach(([key,v])=>walk(v,key))
      if (['asset','assets','prop','avatar','characters','image'].includes(field)) {
        if (value && !allowedAssets.has(value) && !['cat','guest'].includes(value))
          throw Object.assign(new Error('场景引用了未授权素材'), {code:'SCENE_ASSET', status:400})
      } else if (typeof value === 'string' && (field==='word' || /^[a-z][a-z'-]{0,47}$/i.test(value)) && allowedWords.size && !allowedWords.has(value.toLowerCase())) {
        throw Object.assign(new Error('场景引用了未授权词汇'), {code:'SCENE_WORD', status:400})
      }
    }
    walk(data)
    return {id:node.id, template:node.template, version:template.version, plugins:[...node.plugins], data}
  })
  return {version:1, title:plain(plan.title || '互动学习', 80) ? plan.title : '互动学习', nodes}
}

export function deterministicScenePlan(words = []) {
  const rows = words.filter(x => x && x.word && x.meaning).slice(0, 10)
  const nodes = rows.map((x, i) => ({
    id:'word-' + i, template:'word-picture', plugins:['image'],
    data:{word:String(x.word), meaning:String(x.meaning), choices:[String(x.word)]},
  }))
  return {version:1, title:'今日互动练习', nodes, plugins:pluginManifest()}
}
