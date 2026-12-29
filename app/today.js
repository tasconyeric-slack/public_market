(() => {
  const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  let {news, market, date} = window.pmTodayData
  const fmt = (x, dp=2) => x.toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp})
  const colors = ['var(--ocm-up)','var(--ocm-down)']
  function quote([label,unit,code,rows],i){
    const values=rows.map(x=>x[1]), end=values.at(-1), prev=values.at(-2), up=end>=prev
    const min=Math.min(...values), range=Math.max(...values)-min||1
    const line=values.map((n,j)=>`${(j*100/(values.length-1)).toFixed(2)},${(35-(n-min)/range*30).toFixed(2)}`).join(' ')
    const delta=unit==='%' ? fmt(Math.abs(end-prev)*100,0)+' 个基点' : fmt(Math.abs(end/prev-1)*100)+'%'
    return `<button class="tdQuote" data-market="${i}"><span>${label} <small>${rows.at(-1)[0]}</small></span>
    <div><b>${fmt(end,i===1?4:2)}${i===0?'%':''}</b><svg viewBox="-1 0 102 40" style="color:${colors[+!up]}" aria-hidden="true"><polygon points="0,39 ${line} 100,39" fill="currentColor" opacity=".09"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <small><strong style="color:${colors[+!up]}">${up?'+':'−'}${delta}</strong> 环比 ${i>0?' · '+unit:''}</small></button>`
  }
  window.renderToday = root => {
    const initialLimit=12
    let filter='全部', limit=initialLimit
    root.innerHTML=`<div class="tdDesk">
      <div class="tdTop"><h1>今日速览</h1></div>
      <div class="pm-brief"><a href="/research/">研究精选</a><a href="/cc/zh/japanification.html">房价下行之后，中日走向何处？ →</a><a href="/cc/zh/memo.html">中国名义增长是否正在形成可持续拐点？ →</a></div><div id="market" class="tdHeading"><h2>市场月度指标</h2><small>点击查看月度历史</small></div>
      <p class="td-market-note">来源为 FRED。各卡片标注月均值所属月份，红色表示较上月上升，绿色表示下降。</p>
      <div class="tdRibbon">${market.map(quote).join('')}</div>
      <div class="tdCols"><div>
       <div id="feed" class="tdHeading"><h2>宏观要闻</h2><small>按近期重要度排序</small><a href="/cc/zh/news.html">更多要闻 →</a></div>
       <div class="tdFilters"></div><div class="tdFeed"></div>
      </div><aside>
       <div id="company" class="tdHeading"><h2>公司跟踪</h2><a href="/companies/">公司研究 →</a></div>
       <div class="tdCompanies"></div>
       <div id="views" class="tdHeading"><h2>投资观点</h2><a href="/lt/">全部观点 →</a></div>
       <a class="tdThesis" href="/lt/#nvidia-replay"><small>投资逻辑工作流示例</small><b>用英伟达历史披露检验投资逻辑</b><span>查看证据如何影响市场准入与盈利假设。</span></a>
       <a class="tdThesis" href="/cc/zh/index.html"><small>中国宏观 · 持续跟踪</small><b>生产端与消费端的价格变化是否一致？</b><span>对照 CPI、PPI 和核心通胀走势。</span></a>
      </aside></div>
      <div class="td-release-calendar"></div>
      <dialog class="tdModal" aria-labelledby="td-modal-title"></dialog></div>`
    const box=root.querySelector('.tdDesk'), q=s=>box.querySelector(s)
    const calendarTemplate = document.querySelector('#pm-calendar-template')
    if (calendarTemplate) {
      q('.td-release-calendar').append(calendarTemplate.content.cloneNode(true))
      window.initMacroCalendar(q('[data-calendar-root]'))
    }
    function star(i){
      const on=window.pmSaved(news[i][5])
      return `<button data-star="${i}" aria-label="${on?'取消收藏':'收藏'}：${esc(news[i][2])}" aria-pressed="${on}">${on?'★':'☆'}</button>`
    }
    const anchor = (url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`
    function row(i){
      const [time,,title,,summary,url,topic]=news[i]
      const meta = `<small class="tdStory-meta"><span>${esc(time.split(' ')[0].slice(-5))}</span><span>${esc(topic)}</span></small>`
      const story = summary
        ? `<details><summary>${meta}<b>${esc(title)}</b></summary><p>${esc(summary)} ${anchor(url,'原文')}</p></details>`
        : `<div class="tdStory-link">${meta}<b>${anchor(url,title)}</b></div>`
      return `<div class="tdStory">${story}${star(i)}</div>`
    }
    const renderCompanies = () => {
      q('.tdCompanies').innerHTML=news.flatMap((item,i)=>item[1]==='公司'?[`<div class="tdStory"><div class="tdStory-link"><small class="tdStory-meta">${esc(item[0].split(" ")[0].slice(-5))}</small><b>${anchor(item[5],item[2])}</b></div></div>`]:[]).slice(0,3).join('') || '<p>暂无公司动态。</p>'
    }
    function renderFeed(){
      const ids=news.flatMap((x,i)=>(filter==='全部'||x[1]===filter||(filter==='已收藏'&&window.pmSaved(x[5])))?[i]:[])
      q('.tdFilters').innerHTML=['全部','宏观','市场','行业','公司','已收藏'].map(k=>`<button data-filter="${k}" aria-pressed="${k===filter}">${k}</button>`).join('')
      q('.tdFeed').innerHTML=ids.slice(0,limit).map(i=>row(i)).join('')+(ids.length>limit?`<button data-more>查看更多（余 ${ids.length-limit} 条）</button>`:!ids.length?'<p>此分类暂无动态。点击新闻旁的星标即可收藏。</p>':'')
    }
    renderFeed();renderCompanies()
    fetch('/api/market/news').then(r=>r.ok?r.json():null).then(update=>{
      if(!update?.news?.length || update.date<=date || !box.isConnected || box.querySelector('details[open]'))return
      news=update.news.map(row=>row.map((v,i)=>i===3&&v==='热'?'':v))
      date=update.date
      renderFeed()
      renderCompanies()
    }).catch(()=>{})
    box.onclick=e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      const a=btn.dataset
      if(a.star){
        const i=+a.star, entry=news[i]
        window.pmSave({title:entry[2],url:entry[5],kind:'要闻'})
        box.querySelectorAll(`[data-star="${i}"]`).forEach(el=>el.outerHTML=star(i))
        if(filter==='已收藏')renderFeed()
      }
      if(a.filter){filter=a.filter;limit=initialLimit;renderFeed()}
      if('more' in a){limit+=8;renderFeed()}
      if(btn.matches('.tdQuote[data-market]')){
        const [label,unit,code,rows]=market[a.market], modal=q('dialog')
        modal.innerHTML=`<form method="dialog"><button aria-label="关闭">×</button></form><h2 id="td-modal-title">${label}</h2><p>月均值 · ${unit} · ${anchor('https://fred.stlouisfed.org/series/'+code,'FRED '+code)}</p><table><thead><tr><th>月份</th><th>数值</th></tr></thead><tbody>${[...rows].reverse().map(([m,v])=>`<tr><td>${m}</td><td>${fmt(v,4)}</td></tr>`).join('')}</tbody></table>`
        modal.showModal();modal.scrollTop=0
      }
    }
  }
})()


