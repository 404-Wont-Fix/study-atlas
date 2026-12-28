// 生成 GitHub Release 说明：聚合上一次发布之后的全部提交说明。
// 用法：node scripts/release-notes.mjs --tag v8.4.0 [--prev v8.3.0] [--out dist/RELEASE_NOTES.md]
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

function arg(name, fallback = '') {
  const i = process.argv.indexOf('--' + name)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const tag = arg('tag')
if (!tag) {
  console.error('缺少 --tag')
  process.exit(1)
}
const prev = arg('prev')
const out = arg('out', 'dist/RELEASE_NOTES.md')
const version = tag.replace(/^v/, '')
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim()
const head = git('rev-parse', '--short', 'HEAD')
const range = prev ? prev + '..HEAD' : 'HEAD'
const count = prev ? git('rev-list', '--count', range) : git('rev-list', '--count', 'HEAD')

const commits = git('log', '--no-merges', '--reverse', '--format=%h%x1f%s%x1f%b%x1e', range)
  .split('\x1e')
  .map(s => s.trim())
  .filter(Boolean)
  .map(chunk => {
    const [hash, subject, body = ''] = chunk.split('\x1f')
    return {hash: hash.trim(), subject: subject.trim(), body: body.trim()}
  })

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const indexHtml = existsSync('web/index.html') ? readFileSync('web/index.html', 'utf8') : ''
const asset = (indexHtml.match(/\?v=(\d+)/) || [])[1] || ''

const lines = []
lines.push('# 拾页 ' + tag)
lines.push('')
if (prev) {
  lines.push('**基线**：`' + prev + '`　' + git('log', '-1', '--format=%s', prev))
  lines.push('**范围**：`' + prev + '..' + head + '`，共 ' + count + ' 个提交')
} else {
  lines.push('**范围**：截至 `' + head + '`，共 ' + count + ' 个提交')
}
lines.push('**版本**：`' + (pkg.version || version) + '`' + (asset ? '　静态资源 `' + asset + '`' : ''))
lines.push('')
lines.push('## 提交说明')
lines.push('')
if (!commits.length) {
  lines.push('- 本次没有合并提交。')
} else {
  for (const c of commits) {
    lines.push('- `' + c.hash + '` ' + c.subject)
    if (c.body) {
      for (const line of c.body.split('\n')) lines.push('  ' + line)
    }
  }
}
lines.push('')
lines.push('## 资源包')
lines.push('')
lines.push('- `study-atlas-' + version + '-web.zip`：前端部署快照，解压后 `study-atlas-web/` 内为 `web/` 全部文件。')
lines.push('- `study-atlas-' + version + '-api.zip`：后端部署快照，解压后 `study-atlas-api/` 内为 `_worker.js` 与 `index.html`。')
lines.push('')
lines.push('## 部署与数据')
lines.push('')
lines.push('- 前端与后端分别对应 `pages-web`、`pages-api` 分支；Cloudflare Pages 绑定分支即可，构建命令留空、输出目录 `/`。')
lines.push('- 不包含数据库迁移；请勿对现有 D1 执行 `init.sql` 或升级 SQL。')
if (asset) lines.push('- 前端静态资源版本 `' + asset + '`，Service Worker 缓存名随版本更新。')
lines.push('')
lines.push('## 验证')
lines.push('')
const short = version.split('.').slice(0, 2).join('.')
const results = ['verification/results-' + version + '.txt', 'verification/results-' + short + '.txt'].find(f => existsSync(f))
if (results) {
  const shots = ['verification/shots-' + version, 'verification/shots-' + short].find(d => existsSync(d))
  lines.push('- 测试结果：`' + results + '`' + (shots ? '；截图见 `' + shots + '/`。' : '。'))
} else {
  lines.push('- 本地与浏览器回归测试以推送前的最新结果为准。')
}
const releaseDoc = ['RELEASE-' + version + '.md', 'RELEASE-' + short + '.md'].find(f => existsSync(f))
if (releaseDoc) {
  const repo = process.env.GITHUB_REPOSITORY
  lines.push('- 版本说明：' + (repo ? '[`' + releaseDoc + '`](https://github.com/' + repo + '/blob/main/' + releaseDoc + ')' : '`' + releaseDoc + '`') + '。')
}
lines.push('')

mkdirSync(dirname(out), {recursive: true})
writeFileSync(out, lines.join('\n'), 'utf8')
console.log('release notes -> ' + out + ' (' + commits.length + ' commits)')
