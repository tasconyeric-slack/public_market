(()=>{
const el=document.querySelector('#pm-header')
const icons={search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',book:'<path d="M5 3h14v18l-7-5-7 5z"/>',close:'<path d="m5 5 14 14M5 19 19 5"/>'}
const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+icons[k]+'</svg>'
const saved=()=>JSON.parse(localStorage.getItem('public_market.library')||'[]')
window.pmSaved=url=>saved().some(x=>x.url===url)
window.pmSave=item=>{
 const on=pmSaved(item.url)
 localStorage.setItem('public_market.library',JSON.stringify(on?saved().filter(x=>x.url!==item.url):[item,...saved()]))
 document.dispatchEvent(new Event('pmchange'))
 return !on
}
const nav=[['research','Research'],['today','Today'],['companies','Companies'],['theses','Theses']]
const cc='/public_market/cc/zh/'
const links=[['研究精选','/public_market/#/research'],['中国宏观','/public_market/#/macro'],['日本化研究',cc+'japanification.html']]
const macroPages=[['总览','/public_market/#/macro'],['每日跟踪','daily'],['宏观要闻','news'],['数据库','data'],['政策比较','policy'],['周报与月报','research']]
const japanPages=[['中日对照','japanification'],['深度实证','japanification-research'],['产业与投资机会','japanification-alpha'],['研究库','library']]
const page=location.pathname.split('/').pop().replace(/\.html$/,'')
const japan=japanPages.some(([,slug])=>page===slug)
const localUrl=slug=>slug.startsWith('/')?slug:cc+slug+'.html'
const sections=[...macroPages,...japanPages].map(([title,slug])=>[title,localUrl(slug)])
const drawer=document.createElement('dialog')
drawer.id='pm-drawer'
document.body.append(drawer)
const catalog=fetch('/public_market/index.json').then(r=>r.json()).catch(()=>[])
let archive
function getNews(){
 return archive??=fetch('/public_market/news-index.json').then(r=>r.json()).catch(()=>[])
}
async function openLibrary(mode){
 drawer.innerHTML='<div class="pm-query">'+icon(mode==='search'?'search':'book')+'<input placeholder="'+(mode==='search'?'搜索公司、研究、指标与要闻':'搜索我的收藏')+'" aria-label="搜索"><button aria-label="关闭">'+icon('close')+'</button></div><section></section>'
 if(!drawer.open)drawer.showModal()
 drawer.querySelector('button').onclick=()=>drawer.close()
 const input=drawer.querySelector('input')
 input.focus()
 const results=drawer.querySelector('section')
 let waiting=false
 input.onkeydown=e=>{if(e.key==='Enter')waiting=true}
 const records=mode==='search'?[...(typeof studies==='undefined'?[]:studies.map(([kind,title,summary,url])=>({title,url,kind,summary}))),...[...links,...sections].map(([title,url])=>({title,url,kind:'研究'})),{title:'NVIDIA 英伟达 NVDA',url:'/public_market/#/companies/NVDA',kind:'公司'},{title:'Microsoft 微软 MSFT',url:'/public_market/#/companies/MSFT',kind:'公司'},{title:'Living Thesis · 投资逻辑',url:'/public_market/lt/',kind:'观点'},...(window.pmTodayData?.news||[]).map(n=>({title:n[2],url:n[5],kind:'要闻'})),...await catalog]:saved()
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
   if(!matches.length)results.textContent=records.length?'未找到匹配项':'还没有收藏。点击要闻旁的星标，或在研究页收藏当前页面。'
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
window.pmHeader=tab=>{
 const current=location.pathname.replace(/^\/public_market\/$/,'/')+location.hash
 const secondary=['macro','research'].includes(tab)?links:tab==='today'?[['今日速览','/public_market/#/today'],['市场快照','#market'],['最新动态','#feed'],['经济日历','#calendar'],['公司跟踪','#company'],['投资逻辑','#views']]:[]
 el.innerHTML='<div class="pm-line"><div class="pm-inner"><a class="pm-logo" href="/public_market/#/research"><img alt="" width="32" height="32" src="/public_market/mark.svg"><span>PUBLIC<br>MARKETS</span></a><div class="pm-links">'+nav.map(([id,name])=>'<a '+((tab===id||(tab==='macro'&&id==='research'))?'aria-current="page"':'')+' href="/public_market/#/'+id+'">'+name+'</a>').join('')+'</div><div class="pm-tools"><button class="pm-search" aria-label="搜索">'+icon('search')+'<span>搜索</span><kbd>Ctrl K</kbd></button><button class="pm-book" aria-label="我的收藏">'+icon('book')+'<span>收藏</span></button></div></div></div>'+
 (secondary.length?'<div class="pm-line"><div class="pm-inner pm-sub">'+secondary.map(([name,url],i)=>'<a '+((tab==='macro'?i===(japan?2:1):url===location.pathname+location.hash||(!i&&current==='/'))?'aria-current="page"':'')+' href="'+url+'">'+name+'</a>').join('')+(el.dataset.nav==='macro'?'<button id="pm-pin"></button>':'')+'</div></div>':'')
 if(tab==='macro'){
  const list=japan?japanPages:macroPages
  const slug=japan?page:page.startsWith('data')||page==='charts'?'data':page.startsWith('news')?'news':page.startsWith('macro-')||page==='research'?'research':page==='updates'?'daily':page
  const currentIndex=Math.max(0,list.findIndex(([,id])=>id===slug))
  const row=document.createElement('nav')
  row.className='pm-inner pm-local'
  row.setAttribute('aria-label',japan?'日本化研究':'中国宏观')
  list.forEach(([label,id],i)=>{
   const a=document.createElement('a')
   a.textContent=label
   a.href=localUrl(id)
   if(i===currentIndex)a.setAttribute('aria-current','page')
   row.append(a)
  })
  el.append(row)
  const active=row.children[currentIndex]
  row.scrollLeft=Math.max(0,active.offsetLeft-row.clientWidth/2)
 }
 el.querySelector('.pm-search').onclick=()=>openLibrary('search')
 el.querySelector('.pm-book').onclick=()=>openLibrary('library')
 const pin=el.querySelector('#pm-pin')
 const lang=document.querySelector('header.top a[data-lang]')
 if(pin && lang){
   const toggle=lang.cloneNode(true)
   toggle.removeAttribute('data-lang')
   pin.after(toggle)
   document.querySelector('header.top').hidden=true
 }
 if(pin){
  const redraw=()=>pin.textContent=pmSaved(current)?'★ 已收藏':'☆ 收藏本页'
  pin.onclick=()=>{pmSave({url:current,title:document.title,kind:'研究'});redraw()}
  redraw()
 }
 if(tab==='today')el.querySelector('.pm-sub a').onclick=e=>{
   e.preventDefault(); window.scrollTo(0,0)
   el.querySelector('.pm-sub [aria-current]')?.removeAttribute('aria-current')
   e.currentTarget.setAttribute('aria-current','page')
 }
 if(tab==='today')el.querySelectorAll('.pm-sub a[href^="#"]').forEach((a,i)=>a.onclick=e=>{
  e.preventDefault()
  document.querySelectorAll('.tdHeading')[i]?.scrollIntoView({block:'start'})
  el.querySelector('.pm-sub [aria-current]')?.removeAttribute('aria-current')
  a.setAttribute('aria-current','page')
 })
}
if(el.dataset.nav)pmHeader(el.dataset.nav)
if(el.dataset.nav==='macro'){
 document.querySelectorAll('main a[href="charts.html"]').forEach(a=>{
  a.href=cc+'data.html'
  a.textContent='数据库'
 })
 document.querySelectorAll('main a').forEach(a=>{
  if(a.textContent.trim()==='数据中心')a.textContent='数据库'
 })
 if(page==='data' && document.documentElement.lang.startsWith('zh')){
  const title=document.querySelector('main h1')
  if(title)title.textContent='数据库'
 }
 if(page==='research'){
  const title=document.querySelector('main h1')
  if(title)title.textContent=document.documentElement.lang.startsWith('zh')?'周报与月报':'Weekly & Monthly Reports'
  document.querySelectorAll('main section').forEach(section=>{
   if(section.querySelector('h2')?.textContent.trim()==='研究资料库')section.remove()
  })
  document.querySelector('.research-tracks')?.remove()
  document.querySelector('main a[href="japanification.html"]')?.closest('article')?.remove()
 }
}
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

document.querySelectorAll('.news-story .news-excerpt, .news-rows .news-row-summary').forEach(summary=>{
 if(summary.closest('details'))return
 const details=document.createElement('details'),toggle=document.createElement('summary')
 toggle.textContent=document.documentElement.lang.startsWith('en')?'Summary':'摘要'
 details.className='pm-summary'
 details.append(toggle)
 summary.replaceWith(details)
 details.append(summary)
})

