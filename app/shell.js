(()=>{
const el=document.querySelector('#pm-header')
const icons={search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',book:'<path d="M5 3h14v18l-7-5-7 5z"/>',close:'<path d="m5 5 14 14M5 19 19 5"/>'}
const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+icons[k]+'</svg>'
const cc = '/cc/zh/'
const overview = cc+'index.html'
const legacyPaths = { '/#/research': '/', '/#/macro': overview, '/macro/': overview, '/#/today': '/today/', '/#/companies': '/companies/', '/#/theses': '/lt/' }
const normalize = url => legacyPaths[url] || url
function saved() {
 try {
  const items = JSON.parse(localStorage.getItem('pm.library') || '[]')
  return [...new Map(items.map(item => {
   const url = normalize(item.url)
   return [url, {...item, url}]
  })).values()]
 } catch { return [] }
}
window.pmSaved = url => saved().some(item => item.url === normalize(url))
window.pmSave = item => {
 const url = normalize(item.url)
 const on = pmSaved(url)
 localStorage.setItem('pm.library', JSON.stringify(on ? saved().filter(entry => entry.url !== url) : [{...item, url}, ...saved()]))
 document.dispatchEvent(new Event('pmchange'))
 return !on
}
const nav = [
 ['research','研究','/'], ['today','今日','/today/'], ['companies','公司','/companies/'], ['theses','投资观点','/lt/']
]
const macroPages = [
 ['总览',overview], ['月报',cc+'research.html'], ['深度研究',cc+'memo.html'], ['政策对比',cc+'policy.html'], ['数据库',cc+'data.html']
]
const japanPages = [
 ['日本化研究',cc+'japanification.html'], ['深度实证',cc+'japanification-research.html'],
 ['产业与投资机会',cc+'japanification-alpha.html'], ['研究框架与方法',cc+'library.html']
]
const todaySections = [
 ['市场月度指标','#market'], ['宏观要闻','#feed'], ['宏观日历','#calendar'], ['公司跟踪','#company'], ['投资观点','#views']
]
const drawer=document.createElement('dialog')
drawer.id='pm-drawer'
drawer.setAttribute('role', 'dialog')
drawer.setAttribute('aria-labelledby', 'pm-drawer-label')
document.body.append(drawer)
const catalog=fetch('/index.json').then(r=>r.json()).catch(()=>[])
let archive
function getNews(){
 return archive??=fetch('/news-index.json').then(r=>r.json()).catch(()=>[])
}
async function openLibrary(mode){
 const searching = mode === 'search'
 const label = searching ? '全站搜索' : '我的收藏'
 const documentPage = el.dataset.nav === 'macro' || el.dataset.nav === 'theses'
 const pinUrl = location.pathname
 drawer.innerHTML = '<div class="pm-query">'+icon(searching?'search':'book')+'<label class="pm-sr-only" id="pm-drawer-label" for="pm-query">'+label+'</label><input id="pm-query" type="search" placeholder="'+(searching?'搜索公司、研究、指标与要闻':'搜索我的收藏')+'"><button aria-label="关闭">'+icon('close')+'</button></div>'+
  (!searching && documentPage ? '<div class="pm-library-tools"><button type="button" data-pin></button></div>' : '')+'<section></section>'
 if(!drawer.open)drawer.showModal()
 drawer.querySelector('.pm-query button').onclick=()=>drawer.close()
 const input=drawer.querySelector('input')
 input.focus()
 const results=drawer.querySelector('section')
 let waiting=false
 input.onkeydown=e=>{if(e.key==='Enter')waiting=true}
 let records=searching?[
   ...(typeof studies==='undefined'?[]:studies.map(([kind,title,summary,url])=>({title,url,kind,summary}))),
   ...[...nav.map(([,title,url])=>[title,url]), ...macroPages, ...japanPages].map(([title,url])=>({title,url,kind:'研究'})),
   ...(window.pmTodayData?.news||[]).map(n=>({title:n[2],url:n[5],kind:'要闻'})), ...await catalog
 ]:saved()
 const pin = drawer.querySelector('[data-pin]')
 if (pin) {
  const redraw = () => {
   const on = pmSaved(pinUrl)
   pin.textContent = on ? '★ 取消收藏本页' : '☆ 收藏本页'
   pin.setAttribute('aria-pressed', on)
  }
  pin.onclick = () => {
   pmSave({url:pinUrl,title:document.title,kind:'研究'})
   records = saved()
   redraw()
   show()
  }
  redraw()
 }
 if(mode==='search'){
  const seen=new Set()
  for(let i=0;i<records.length;i++){
   const url=records[i].url
   if(seen.has(url)||url.endsWith('/charts.html'))records.splice(i--,1)
   else seen.add(url)
  }
 }
 function show(){
   results.replaceChildren()
   const matches=records.filter(x=>(x.kind+x.title+x.url+(x.summary||'')).toLowerCase().includes(input.value.trim().toLowerCase()))
   if(!matches.length)results.textContent=records.length?'未找到匹配项':'还没有收藏。你可以收藏当前研究页、公司或一条要闻。'
   for(const item of matches.slice(0,80)){
    const a=document.createElement('a'),tag=document.createElement('small')
    tag.textContent=item.kind||'收藏'
    a.append(tag,item.title)
    a.href=item.url
    a.onclick=()=>drawer.close()
    if(a.origin!==location.origin){a.target='_blank';a.rel='noopener'}
    results.append(a)
   }
 }
 if(mode==='search')getNews().then(rows=>{
  const known=new Set(records.map(x=>x.title))
  records.push(...rows.filter(x=>!known.has(x.title)))
  show()
 })
 input.oninput=show
 input.onkeydown=e=>{if(e.key==='Enter')results.querySelector('a')?.click()}
 show()
 if(waiting)results.querySelector('a')?.click()
}
drawer.onclick=e=>{if(e.target===drawer)drawer.close()}
drawer.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();drawer.close()}}
window.pmHeader = tab => {
 const path = location.pathname
 const japan = japanPages.some(([,url])=>url===path)
 const newsPage = path.startsWith(cc+'news')
 const secondary = tab === 'macro' ? (newsPage ? [] : japan ? japanPages : macroPages) : tab === 'today' ? todaySections : []
 const activePath = path.startsWith(cc+'data-') ? cc+'data.html'
  : path.startsWith(cc+'macro-') ? cc+'research.html'
  : path===cc+'evidence.html' ? cc+'memo.html' : path
 el.innerHTML = `<div class="pm-line"><div class="pm-inner"><a class="pm-logo" href="/"><img alt="" width="32" height="32" src="/mark.svg"><span>公开市场研究</span></a><nav class="pm-links" aria-label="主导航">${nav.map(([id,label,url])=>`<a href="${url}" ${(newsPage?'today':tab==='macro'?'research':tab)===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav><div class="pm-tools"><button class="pm-search" aria-label="搜索">${icon('search')}<span>搜索</span><kbd>Ctrl K</kbd></button><button class="pm-book" aria-label="我的收藏">${icon('book')}<span>收藏</span></button></div></div></div>`+
  (secondary.length ? `<div class="pm-line"><nav class="pm-inner pm-sub" aria-label="${tab==='today'?'本页导航':'宏观研究导航'}">${secondary.map(([label,url])=>`<a href="${url}" ${url===activePath?'aria-current="page"':''}>${label}</a>`).join('')}</nav></div>` : '')+
  '<span class="scroll-progress" aria-hidden="true"></span>'
 el.querySelector('.pm-search').onclick=()=>openLibrary('search')
 el.querySelector('.pm-book').onclick=()=>openLibrary('library')
 const secondaryNav = el.querySelector('.pm-sub')
 const active = secondaryNav?.querySelector('[aria-current]')
 if(active) secondaryNav.scrollLeft = Math.max(0, active.offsetLeft - secondaryNav.clientWidth/2)
}
if(el.dataset.nav)pmHeader(el.dataset.nav)
const search=document.querySelector('#pm-news-search')
if(search){
 const field=document.createElement('input'), list=document.createElement('div')
 field.placeholder=search.dataset.placeholder
 field.type='search'
 search.append(field,list)
 field.oninput=async()=>{
  const news=await getNews(),q=field.value.trim().toLowerCase()
  list.replaceChildren()
  if(!q)return
  const matches=news.filter(n=>(n.title+n.summary).toLowerCase().includes(q))
  list.textContent=matches.length+' / '+news.length+' · '+(matches.length>40?'仅显示前 40 条':'历史要闻')
  for(const row of matches.slice(0,40)){
   const a=document.createElement('a');a.href=row.url;a.textContent=row.date+'  '+row.title
   list.append(a)
  }
 }
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openLibrary('search')}})
})()
