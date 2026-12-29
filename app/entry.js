// Keep old hash bookmarks working when the root opens Japanification research.
const routes = {research:'/research/', today:'/today/', companies:'/companies/', theses:'/lt/', macro:'/cc/zh/index.html'}
const old = location.hash.match(/^#\/(research|today|macro|companies|theses)(?:\/[A-Z]+)?(\?.*)?$/)
location.replace(old ? routes[old[1]] + (old[2] || location.search) : '/cc/zh/japanification-research.html' + location.search + location.hash)
