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
 assert.deepEqual(await p.locator('.pm-links a').allTextContents(),['研究','今日','公司','投资观点'],path)
 assert.equal(await p.locator('.pm-footer').count(),1,path)
 assert.equal(await p.locator('.pm-book').count(),1,path)
 const text=await p.locator('body').innerText()
 assert.doesNotMatch(text,/基线|预先登记|预注册|待分析师审核|Owner|falsifier|Track 02|未提交|初稿|证据截止|登录并|CC Macro|宏观周报|宏观日报/,path)
 return text
}
try {
 const pages=readdirSync(dir+cc).filter(n=>n.endsWith('.html')&&n!=='daily.html')
 for(const path of ['/','/companies/','/today/','/lt/',...pages.map(n=>cc+n)]){
  await go(path)
  const url='https://pub.byliyz.com'+path
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),url)
  assert.equal(await p.locator('meta[property="og:url"]').getAttribute('content'),url)
  assert.equal(await p.locator('meta[property="og:site_name"]').getAttribute('content'),'公开市场研究')
  for(const selector of ['meta[property="og:image"]','meta[name="twitter:image"]'])assert.equal(await p.locator(selector).getAttribute('content'),'https://pub.byliyz.com/share.png')
  assert.ok(await p.locator('meta[name=description]').getAttribute('content'))
  await p.setViewportSize({width:390,height:844})
  const width=await p.evaluate(()=>document.documentElement.scrollWidth)
  if(width>391) errors.push(path+' mobile overflow '+width)
  await p.setViewportSize({width:1440,height:950})
 }
 await go('/')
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
 for(const month of ['10','11']){
  assert.ok(await p.locator('a[href="macro-monthly-2026-'+month+'.html"]').count())
 }
 for(const name of pages.filter(x=>x.startsWith('macro-monthly-'))){
  await go(cc+name)
  assert.ok(await p.locator('.research-chart svg').count()>=3)
 }
 await go(cc+'data.html')
 const counts=(await p.locator('.series-book td:first-child small').allTextContents()).map(x=>parseInt(x))
 const total=Number(await p.locator('.data-total strong').innerText())
 assert.equal(counts.length,7)
 assert.equal(counts.reduce((a,b)=>a+b),total)
 assert.equal(await p.locator('.series-book tbody tr').count(),total)
 await p.locator('#series-toggle input').check()
 assert.equal(await p.locator('.series-book tbody tr:visible').count(),total)
 await go(cc+'japanification.html')
 const codes=await p.locator('#monitor-explorer .jp-code-badge').allTextContents()
 assert.deepEqual(codes,['C01','C02','C03','C04','C05','C06'])
 await p.locator('[data-explorer-target="c05-profit-wages"]').click()
 assert.ok(await p.locator('[data-explorer-pane="c05-profit-wages"] svg').first().isVisible())
 await go(cc+'policy.html')
 for(const tag of ['del','ins'])assert.ok(await p.locator('.wording-row '+tag+':visible').count())
 await p.locator('.wording-more summary').first().click()
 assert.ok(await p.locator('.wording-unchanged:visible').count())
 await go('/today/')
 assert.ok(await p.locator('.tdFeed .tdStory').count()>=10)
 assert.equal(await p.evaluate(()=>window.pmTodayData.news.filter(x=>x[3]==='热').length),0)
 assert.doesNotMatch(await p.locator('.tdFeed').innerText(),/\d\d:\d\d|\u3000/)
 assert.equal(await p.locator('[data-calendar-event]:not([data-kind=release]):not([data-kind=international])').count(),0)
 const grid=p.locator('[data-calendar-grid]')
 assert.ok((await grid.innerText()).length>60)
 const initial=await grid.innerText()
 await p.locator('[data-calendar-prev]').click()
 assert.notEqual(await grid.innerText(),initial)
 assert.match(await go('/lt/'),/投资逻辑工作流示例/)
 await go('/lt/#nvidia-baseline')
 await go('/lt/#nvidia-replay')
 await p.locator('details summary').filter({hasText:'查看研究记录'}).first().click()
 assert.doesNotMatch(await p.locator('body').innerText(),/Owner|falsifier|NVIDIA/)
 await go(cc+'memo.html#sec-09')
 assert.match(await p.locator('#sec-09').innerText(),/改变/)
 assert.deepEqual(errors,[])
 console.log('通过',pages.length+4,'页',counts,total,codes,summary)
} finally { await browser.close() }
