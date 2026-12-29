import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {existsSync, readdirSync} from 'node:fs'
const dir=process.argv[2] || 'dist'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined})
const p=await browser.newPage({viewport:{width:1440,height:950}})
p.setDefaultTimeout(6000)
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
await p.route('**/*',route=>{
 const url=new URL(route.request().url())
 const file=resolve(dir,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
 return url.hostname==='localhost' && existsSync(file) ? route.fulfill({path:file}) : route.fulfill({status:404,body:'{}'})
})
const cc='/cc/zh/'
const go=async path=>{
 await p.goto('http://localhost'+path)
 await p.waitForSelector('.pm-links')
 assert.deepEqual(await p.locator('.pm-links a').allTextContents(),['中国宏观','日本化研究','今日','投资逻辑'],path)
 assert.equal(await p.locator('.pm-footer').count(),1,path)
 assert.equal(await p.getByRole('link',{name:'关于作者'}).getAttribute('href'),'https://fin.byliyz.com/')
 assert.match(await p.locator('.pm-footer').innerText(),/不构成投资建议/)
 assert.equal(await p.locator('.pm-book').count(),1,path)
 const text=await p.locator('body').innerText()
 assert.doesNotMatch(text,/基线|预先登记|预注册|待分析师审核|Owner|falsifier|Track 02|未提交|初稿|证据截止|登录并|CC Macro|宏观周报|宏观日报/,path)
 return text
}
try {
 const pages=readdirSync(dir+cc).filter(n=>n.endsWith('.html')&&n!=='daily.html')
 for(const path of ['/research/','/companies/','/today/','/lt/',...pages.map(n=>cc+n)]){
  await go(path)
  const url='https://pub.byliyz.com'+path
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),url)
  assert.equal(await p.locator('meta[property="og:url"]').getAttribute('content'),url)
  assert.equal(await p.locator('meta[property="og:site_name"]').getAttribute('content'),'At the Margin')
  for(const selector of ['meta[property="og:image"]','meta[name="twitter:image"]'])assert.equal(await p.locator(selector).getAttribute('content'),'https://pub.byliyz.com/share.png')
  assert.ok(await p.locator('meta[name=description]').getAttribute('content'))
  await p.setViewportSize({width:390,height:844})
  const width=await p.evaluate(()=>document.documentElement.scrollWidth)
  if(width>391) errors.push(path+' mobile overflow '+width)
  await p.setViewportSize({width:1440,height:950})
 }
 await go('/')
 assert.equal(new URL(p.url()).pathname,cc+'japanification.html')
 assert.equal(await p.locator('.pm-sub [aria-current]').innerText(),'总览')
 await go(cc+'japanification-research.html')
 assert.equal(await p.locator('.pm-sub [aria-current]').innerText(),'深度实证')
 const rail=p.locator('#pm-header .jp-toc')
 assert.equal(await rail.locator('a').count(),6)
 for(const width of [905,390]){
  await p.setViewportSize({width,height:864})
  for(const id of ['res-employment','sec-thesis-bridge','sec-scorecard']){
   await rail.locator('[href="#'+id+'"]').click()
   await p.waitForFunction(id=>{
    const toc=document.querySelector('#pm-header .jp-toc').getBoundingClientRect()
    const gap=document.getElementById(id).getBoundingClientRect().top-toc.bottom
    return toc.top>=-1&&gap>=0&&gap<30&&document.querySelector('.jp-toc [aria-current]').hash==='#'+id
   },id)
  }
 }
 await p.setViewportSize({width:1440,height:950})
 await go('/#/macro')
 assert.equal(new URL(p.url()).pathname,cc+'index.html')
 assert.match(await p.locator('.overview-implications').innerText(),/六项内需检验/)
 assert.equal(await p.locator('.pm-links [aria-current]').innerText(),'中国宏观')
 assert.doesNotMatch(await p.locator('.release-ledger').innerText(),/收到公开数据/)
 assert.ok(await p.locator('.release-change').count())
 assert.ok(await p.evaluate(()=>[...document.querySelectorAll('[data-release-at]:not([hidden])')].every(el=>Date.parse(el.dataset.releaseAt)>Date.now())))
 assert.equal(await p.locator('.news-fold').count(),0)
 if(await p.locator('#macro-news').count())assert.ok(await p.locator('#macro-news .news-story:visible').count())
 await go('/research/')
 await p.waitForSelector('.pm-prices svg')
 const summary=(await p.locator('.pm-feature p').last().innerText()).split('。')[0]
 assert.equal(await p.locator('.pm-feature svg').count(),2)
 assert.equal(await p.locator('.pm-filters').count(),0)
 await p.keyboard.press('Control+k')
 assert.ok(await p.getByRole('dialog',{name:'全站搜索'}).isVisible())
 await p.keyboard.press('Escape')
 assert.ok((await go(cc+'index.html')).includes(summary))
 assert.equal(await p.locator('.reader-indicator').count(),4)
 assert.equal(await p.locator('.hcell').count(),5)
 assert.equal(await p.locator('.evidence-panels .claim').count(),6)
 await go(cc+'research.html')
 const dates=await p.locator('.research-tile .eyebrow').evaluateAll(labels=>labels.map(el=>el.getBoundingClientRect().top))
 assert.equal(dates[0],dates[1])
 for(const card of await p.locator('.research-tile').all()){
  assert.doesNotMatch(await card.locator('h2').innerText(),/。$/)
  assert.ok(await card.locator('p:not(.eyebrow)').innerText())
 }
 for(const month of ['10','11']){
  assert.ok(await p.locator('a[href="macro-monthly-2026-'+month+'.html"]').count())
 }
 for(const name of pages.filter(x=>x.startsWith('macro-monthly-'))){
  await go(cc+name)
  assert.ok(await p.locator('.research-chart svg').count()>=3)
  assert.equal(await p.locator('.matrix-scroll thead th').nth(-2).innerText(),Number(name.slice(-7,-5))+'月')
  assert.equal(await p.locator('.matrix-scroll tbody tr:first-child .level:visible').count(),6)
  await p.locator('.matrix-key input').check()
  assert.equal(await p.locator('.matrix-scroll tbody tr:first-child .delta:visible').count(),6)
  assert.equal(await p.locator('.month-sources[open]').count(),0)
  assert.ok(await p.locator('.month-sources a').count())
 }
 await go(cc+'data.html')
 const counts=(await p.locator('.series-book td:first-child small').allTextContents()).map(x=>parseInt(x))
 const total=Number(await p.locator('.data-total strong').innerText())
 assert.equal(counts.length,7)
 assert.equal(counts.reduce((a,b)=>a+b),total)
 assert.equal(await p.locator('.series-book tbody tr').count(),total)
 await p.locator('#series-toggle input').check()
 assert.equal(await p.locator('.series-book tbody tr:visible').count(),total)
 await p.locator('.pm-links a',{hasText:'日本化研究'}).click()
 assert.equal(await p.locator('.pm-links [aria-current]').innerText(),'日本化研究')
 assert.equal(await p.locator('.pm-sub [aria-current]').innerText(),'总览')
 await p.locator('.pm-wx>button').hover()
 await p.locator('.wx-tip button').click()
 assert.ok(await p.getByRole('dialog',{name:'微信联系'}).isVisible())
 assert.equal(await p.locator('#pm-contact h2').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px')
 await p.keyboard.press('Escape')
 assert.doesNotMatch(await p.locator('#monitor-explorer').textContent(),/ 周期阶段|Event Time/)
 const codes=await p.locator('#monitor-explorer .jp-code-badge').allTextContents()
 assert.deepEqual(codes,['C01','C02','C03','C04','C05','C06'])
 await p.locator('[data-explorer-target="c05-profit-wages"]').click()
 assert.ok(await p.locator('[data-explorer-pane="c05-profit-wages"] svg').first().isVisible())
 await go(cc+'policy.html')
 const policyIds=await p.locator('.wording-comparison[data-comparison-id]').evaluateAll(els=>els.map(el=>el.dataset.comparisonId))
 assert.deepEqual(policyIds,['pboc-mpc-2026q3-to-q4','pboc-mpc-2026q2-to-q3','politburo-2025-12-to-2026-12','politburo-2025-07-to-2026-07','cewc-2025-to-2026'])
 assert.equal(await p.locator('.wording-comparison:visible').count(),1)
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'pboc-mpc-2026q3-to-q4')
 assert.deepEqual(await p.locator('[data-series-tab]').allTextContents(),['央行货币政策例会','中央政治局会议','中央经济工作会议'])
 // Verify all element IDs on the policy page are unique.
 assert.equal(await p.evaluate(()=>{
  const ids=[...document.querySelectorAll('[id]')].map(el=>el.id)
  return ids.length===new Set(ids).size
 }),true,'duplicate ids on policy.html')
 // Verify every comparison's sources, punctuation hygiene, and merged/before/after text invariants.
 for(const cid of policyIds){
  const sec=p.locator('section#'+cid)
  const hrefs=await sec.locator('.wording-documents a').evaluateAll(as=>as.map(a=>a.href))
  assert.equal(hrefs.length,2,cid+' sources')
  for(const href of hrefs)assert.match(href,/^https:\/\/www\.(pbc\.gov|gov)\.cn\//,cid+' official source '+href)
  for(const change of await sec.locator(':is(.wording-sent,.wording-row) :is(del,ins)').allTextContents()){
   assert.doesNotMatch(change,/^[，,；;。\s]+$/,cid+' punctuation-only diff')
  }
  assert.ok(await sec.evaluate(el=>{
   const sents=[...el.querySelectorAll('.wording-sent')]
   const rows=[...el.querySelectorAll('.wording-row')]
   if(!sents.length||sents.length!==rows.length)return false
   const normPunct=s=>s.replace(/[，,；;。！？、：:\s“”‘’《》（）()]+/g,'')
   return rows.every((row,idx)=>{
    const cells=row.querySelectorAll('.wording-cell p')
    const beforeTxt=cells[0].querySelector('.wording-empty')?'':cells[0].textContent
    const afterTxt=cells[1].querySelector('.wording-empty')?'':cells[1].textContent
    const noDel=sents[idx].cloneNode(true)
    noDel.querySelectorAll('del,.wording-moved-tag').forEach(node=>node.remove())
    const noIns=sents[idx].cloneNode(true)
    noIns.querySelectorAll('ins,.wording-moved-tag').forEach(node=>node.remove())
    return noDel.textContent===afterTxt&&normPunct(noIns.textContent)===normPunct(beforeTxt)
   })
  }),cid+' merged text invariant')
 }
 // Verify switching via tabs + dropdown select, mode/filter persistence, and layout across 390, 821, 905, 1440px.
 const selectComparison=async cid=>{
  if(cid.startsWith('pboc-mpc')){
   await p.locator('[data-series-tab="pboc-mpc"]').click()
   await p.locator('select[data-period-select="pboc-mpc"]').selectOption(cid)
  }else if(cid.startsWith('politburo')){
   await p.locator('[data-series-tab="politburo"]').click()
   await p.locator('select[data-period-select="politburo"]').selectOption(cid)
  }else{
   await p.locator('[data-series-tab="cewc"]').click()
  }
  assert.equal(await p.locator('.wording-comparison:visible').count(),1)
  assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),cid)
 }
 for(const width of [390,821,905,1440]){
  await p.setViewportSize({width,height:900})
  for(const cid of policyIds){
   await selectComparison(cid)
   const sec=p.locator('section#'+cid)
   const merged=sec.locator('.wording-sent:visible'), split=sec.locator('.wording-cell:visible')
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth)
   assert.ok(overflow<=width+1,'policy overflow at '+width+'px on '+cid+': '+overflow)
   if(width===1440){
    const diffs=await merged.count()
    assert.ok(diffs>0,cid+' diffs')
    assert.ok(await sec.locator('.wording-para:visible').count()>0,cid+' merged paragraphs')
    assert.equal(await split.count(),0)
    assert.equal(await sec.locator('.wording-unchanged:visible').count(),0)
    await sec.getByRole('radio',{name:'分栏对照'}).check()
    assert.equal(await split.count(),2*diffs)
    assert.equal(await merged.count(),0)
    // Equal-width split columns on desktop.
    const widths=await sec.locator('.wording-row:visible').first().locator('.wording-cell').evaluateAll(cs=>cs.map(c=>Math.round(c.getBoundingClientRect().width)))
    assert.ok(Math.abs(widths[0]-widths[1])<=2,cid+' equal split widths '+widths)
    await sec.getByRole('checkbox',{name:'只看政策变化'}).uncheck()
    const full=await split.count()
    assert.ok(full>=2*diffs)
    await sec.getByRole('radio',{name:'合并阅读'}).check()
    assert.equal(await merged.count(),full/2)
    await sec.getByRole('checkbox',{name:'只看政策变化'}).check()
    assert.equal(await merged.count(),diffs)
   }
  }
 }
 // Verify reading mode & filter state persist across group switches, plus dropdown & back/forward history.
 await p.setViewportSize({width:1440,height:950})
 await selectComparison('pboc-mpc-2026q3-to-q4')
 await p.locator('section#pboc-mpc-2026q3-to-q4').getByRole('radio',{name:'分栏对照'}).check()
 await p.locator('section#pboc-mpc-2026q3-to-q4').getByRole('checkbox',{name:'只看政策变化'}).uncheck()
 await p.locator('[data-series-tab="cewc"]').click()
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'cewc-2025-to-2026')
 assert.ok(await p.locator('section#cewc-2025-to-2026 .wording-modes input[value="split"]').isChecked())
 assert.ok(!(await p.locator('section#cewc-2025-to-2026 .wording-filter input').isChecked()))
 // Verify browser back/forward history navigation.
 await p.goBack()
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'pboc-mpc-2026q3-to-q4')
 await p.goForward()
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'cewc-2025-to-2026')
 // Verify direct share links, legacy anchor, query param, and invalid parameter fallback.
 await go(cc+'policy.html#pboc-mpc-2026q2-to-q3')
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'pboc-mpc-2026q2-to-q3')
 await go(cc+'policy.html?compare=cewc-2025-to-2026')
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'cewc-2025-to-2026')
 await go(cc+'policy.html#invalid-comparison-id')
 assert.equal(await p.locator('.wording-comparison:visible').getAttribute('id'),'pboc-mpc-2026q3-to-q4')
 await go('/today/')
 assert.ok(await p.locator('.tdFeed .tdStory').count()>=10)
 assert.equal(await p.evaluate(()=>window.pmTodayData.news.filter(x=>x[3]==='热').length),0)
 assert.doesNotMatch(await p.locator('.tdFeed').innerText(),/\d\d:\d\d|\u3000/)
 assert.equal(await p.locator('[data-calendar-event]:not([data-kind=release]):not([data-kind=international])').count(),0)
 const hasCompanies=await p.evaluate(()=>window.pmTodayData.news.some(item=>item[1]==='公司'))
 assert.equal(await p.locator('#company').isVisible(),hasCompanies)
 assert.equal(await p.locator('.pm-sub [href="#company"]').isVisible(),hasCompanies)
 assert.equal(await p.locator('.tdThesis').count(),1)
 await p.locator('#market button').click()
 assert.ok(await p.getByRole('dialog',{name:'市场月度历史'}).isVisible())
 const expected=await p.evaluate(()=>{
  const series=window.pmTodayData.market.map(s=>new Map(s[3]))
  return [...new Set(series.flatMap(s=>[...s.keys()]))].sort().reverse().map(m=>[m,...series.map((s,i)=>s.has(m)?Number(new Intl.NumberFormat('en-US',{useGrouping:false,maximumFractionDigits:i===1?4:2}).format(s.get(m))):null)])
 })
 assert.deepEqual(await p.locator('.tdCompare tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,(c,i)=>i===0?c.innerText:c.innerText==='—'?null:Number(c.innerText.replaceAll(',',''))))),expected)
 await p.locator('.tdModal button').click()
 const grid=p.locator('[data-calendar-grid]')
 assert.ok((await grid.innerText()).length>60)
 const initial=await grid.innerText()
 await p.locator('[data-calendar-prev]').click()
 assert.notEqual(await grid.innerText(),initial)
 await p.locator('[data-calendar-month]').selectOption('2026-12')
 const market=code=>p.locator('.calendar-markets [data-market='+code+']')
 await market('EU').click()
 assert.equal(await grid.locator('.desk-calendar-chip:not([data-market=EU])').count(),0)
 await market('US').click()
 for (const code of ['US','EU']) {
  await grid.locator('button.desk-calendar-chip[data-market='+code+']').first().click()
  assert.ok(await p.locator('.desk-calendar-popover .desk-calendar-readings').isVisible())
  await p.keyboard.press('Escape')
 }
 await market('all').click()
 await p.locator('.tdQuote').first().click()
 assert.equal(await p.locator('.tdModal[open] thead th').count(),2)
 await p.keyboard.press('Escape')
 assert.ok(await grid.locator('.desk-calendar-chip[data-market=JP]').count())
 assert.match(await go('/lt/'),/投资逻辑工作流示例/)
 await go('/lt/#nvidia-baseline')
 await go('/lt/#nvidia-replay')
 await p.locator('details summary').filter({hasText:'查看研究记录'}).first().click()
 assert.doesNotMatch(await p.locator('body').innerText(),/Owner|falsifier|NVIDIA/)
 await go(cc+'memo.html#sec-09')
 assert.equal(await p.locator('.memo-refs[open]').count(),0)
 await p.locator('.memo-refs summary').click()
 assert.ok(await p.locator('.memo-refs ol').isVisible())
 assert.match(await p.locator('#sec-09').innerText(),/改变/)
 assert.deepEqual(errors,[])
 console.log('通过',pages.length+4,'页',counts,total,codes,summary)
} finally { await browser.close() }
