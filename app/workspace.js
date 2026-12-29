const root = document.querySelector('#workspace')
function companies() {
 root.innerHTML = '<div class="pm-co"><h1>公司研究</h1><p>公司研究将聚焦商业模式、盈利驱动与估值。首篇报告尚未发布。</p><a href="/lt/#nvidia-replay">查看英伟达投资逻辑工作流示例 →</a></div>'
}

function legacyRoute() {
 const legacy = location.hash.match(/^#\/(research|today|macro|companies|theses)(?:\/([A-Z]+))?(\?.*)?$/)
 if (!legacy) return
 const [, section, , query] = legacy
 const paths = { research: '/research/', today: '/today/', macro: '/cc/zh/index.html', companies: '/companies/', theses: '/lt/' }
 const destination = paths[section] + (query || location.search)
 location.replace(destination)
 return true
}

function route() {
 if (legacyRoute()) return
 const [, id] = location.pathname.split('/')
 const tab = ['today', 'companies'].includes(id) ? id : 'research'
 window.pmHeader(tab)
 document.title = ({research: '研究精选', today: '今日速览', companies: '公司研究'})[tab] + ' · At the Margin'
 if (tab === 'research') research(root)
 if (tab === 'today') renderToday(root)
 if (tab === 'companies') companies()
 if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
}

window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) route() })
window.addEventListener('popstate', () => { if (location.pathname === '/research/') research(root) })
route()
