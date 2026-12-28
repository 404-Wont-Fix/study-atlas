// 离线壳：缓存同源静态资源，断网时仍可打开页面；/api/ 请求始终走网络，不进缓存
const CACHE = 'atlas-shell-v__VERSION__'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
))
self.addEventListener('fetch', e => {
    const url = new URL(e.request.url)
    if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
    e.respondWith((async () => {
        const cache = await caches.open(CACHE)
        // 页面导航走网络优先：部署后立刻拿到新的 index.html，断网时回退缓存
        if (e.request.mode === 'navigate') {
            try { const res = await fetch(e.request); if (res.ok) cache.put(e.request, res.clone()); return res }
            catch { return (await cache.match(e.request)) || (await cache.match('/')) || Response.error() }
        }
        const hit = await cache.match(e.request)
        // 有缓存先返回缓存，同时在后台更新；无缓存则等待网络，网络失败再报错
        const fresh = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res }).catch(() => null)
        e.waitUntil(fresh)
        if (hit) return hit
        const res = await fresh
        return res || Response.error()
    })())
})
