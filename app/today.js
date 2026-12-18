(() => {
  const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  let {news, market, date, calendar} = window.pmTodayData
  const fmt = (x, dp=2) => x.toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp})
  const colors = ['var(--ocm-up)','var(--ocm-down)']
  function quote([label,unit,code,rows],i){
    const values=rows.map(x=>x[1]), end=values.at(-1), prev=values.at(-2), up=end>=prev
    const min=Math.min(...values), range=Math.max(...values)-min||1
    const line=values.map((n,j)=>`${(j*100/(values.length-1)).toFixed(2)},${(35-(n-min)/range*30).toFixed(2)}`).join(' ')
    const delta=unit==='%' ? fmt(Math.abs(end-prev)*100,0)+' bp' : fmt(Math.abs(end/prev-1)*100)+'%'
    return `<button class="tdQuote" data-market="${i}"><span>${label} <small>${rows.at(-1)[0]}</small></span>
    <div><b>${fmt(end,i===1?4:2)}${i===0?'%':''}</b><svg viewBox="-1 0 102 40" style="color:${colors[+!up]}" aria-hidden="true"><polygon points="0,39 ${line} 100,39" fill="currentColor" opacity=".09"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <small><strong style="color:${colors[+!up]}">${up?'+':'−'}${delta}</strong> 环比 ${i>0?' · '+unit:''}</small></button>`
  }
  window.renderToday = root => {
    let filter='全部', limit=5, past=false
    root.innerHTML=`<div class="tdDesk">
      <div class="tdTop"><h1>今日速览</h1><span>${date.slice(0,10)}　北京时间 ${date.slice(11)} 快照</span></div>
      <div class="pm-brief"><a href="/#/research">研究精选</a><a href="/cc/zh/japanification.html">房价下行之后，中日走向何处？ →</a><a href="/cc/zh/memo.html">中国名义增长的拐点，能否由内需接力？ →</a></div><div class="tdHeading"><h2>市场快照</h2><small>FRED · 月均值　点击查看历史</small></div>
      <div class="tdRibbon">${market.map(quote).join('')}</div>
      <div class="tdCols"><div>
       <div class="tdHeading"><h2>最新动态</h2><a href="/cc/zh/news.html">更多要闻 →</a></div>
       <div class="tdFilters"></div><div class="tdFeed"></div>
      </div><aside>
       <div class="tdHeading"><h2>经济日历</h2><button data-calendar>往期发布</button></div>
       <div class="tdCalendar"></div>
       <div class="tdHeading"><h2>公司跟踪</h2><a href="#/companies">公司研究 →</a></div>
       <div class="tdCompanies"></div>
       <div class="tdHeading"><h2>投资逻辑</h2><a href="#/theses">全部观点 →</a></div>
       <a class="tdThesis" href="/lt/#nvidia-replay"><small>NVDA　·　历史回放</small><b>利润率修复后，中国业务恢复了吗？</b><span>对照 H20 披露与两季财报，检查市场准入与盈利能力。</span></a>
       <a class="tdThesis" href="#/macro"><small>中国宏观　·　持续跟踪</small><b>生产端与消费端的价格变化是否一致？</b><span>对照 CPI、PPI 和核心通胀走势。</span></a>
      </aside></div>
      <dialog class="tdModal"></dialog></div>`
    const box=root.querySelector('.tdDesk'), q=s=>box.querySelector(s)
    function star(i){
      const on=window.pmSaved(news[i][5])
      return `<button data-star="${i}" aria-label="${on?'取消收藏':'收藏'}：${esc(news[i][2])}" aria-pressed="${on}">${on?'★':'☆'}</button>`
    }
    const anchor = (url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`
    function row(i,open=false){
      const [time,group,title,pub,summary,url,topic]=news[i]
      return `<div class="tdStory"><details ${open?'open':''}><summary><small>${esc(time)}　${esc(pub)}　·　${esc(topic)}</small><b>${esc(title)}</b></summary>
      <p>${esc(summary)} ${anchor(url,'原文')}</p></details>${star(i)}</div>`
    }
    q('.tdCompanies').innerHTML=news.flatMap((x,i)=>x[1]==='公司'?[row(i)]:[]).slice(0,3).join('')+`<div class="tdReport"><small>MSFT　·　FY26 Q2 历史财报</small>${anchor('https://www.microsoft.com/en-us/Investor/earnings/FY-2026-Q2/press-release-webcast','Azure 及其他云服务同比增长 39%')}</div>`
    function renderFeed(){
      const ids=news.flatMap((x,i)=>(filter==='全部'||x[1]===filter||(filter==='已收藏'&&window.pmSaved(x[5])))?[i]:[])
      q('.tdFilters').innerHTML=['全部','宏观','市场','行业','公司','已收藏'].map(k=>`<button data-filter="${k}" aria-pressed="${k===filter}">${k}</button>`).join('')
      q('.tdFeed').innerHTML=ids.slice(0,limit).map(i=>row(i)).join('')+(ids.length>limit?`<button data-more>查看更多（余 ${ids.length-limit} 条）</button>`:!ids.length?'<p>此分类暂无动态。点击新闻旁的星标即可收藏。</p>':'')
    }
    function renderCalendar(){
      const items=calendar.filter(c=>past?c[0]<=date.slice(0,10):c[0]>date.slice(0,10))
      q('[data-calendar]').textContent=past?'即将发布':'往期发布'
      q('.tdCalendar').innerHTML=(past?items.reverse().slice(0,5):items).map(([day,time,title,url,period])=>`<div><strong>${day.slice(5)}<small>${time||'待定'}</small></strong><div>${anchor(url,title)}<small>${period}　·　${past?'往期':'计划发布'}</small></div></div>`).join('')||'<p>暂无后续排期</p>'
    }
    renderCalendar();renderFeed()
    fetch('/api/market/news').then(r=>r.ok?r.json():null).then(update=>{
      if(!update?.news?.length || update.date<=date || !box.isConnected || box.querySelector('details[open]'))return
      news=update.news
      date=update.date
      q('.tdTop span').textContent=date+' 北京时间 · 要闻更新'
      renderFeed()
      renderCalendar()
      const companies=q('.tdCompanies')
      companies.querySelectorAll('.tdStory').forEach(item=>item.remove())
      companies.insertAdjacentHTML('afterbegin',news.flatMap((x,i)=>x[1]==='公司'?[row(i)]:[]).slice(0,3).join(''))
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
      if(a.filter){filter=a.filter;limit=5;renderFeed()}
      if('more' in a){limit+=8;renderFeed()}
      if('calendar' in a){past=!past;renderCalendar()}
      if(a.market){
        const [label,unit,code,rows]=market[a.market], modal=q('dialog')
        modal.innerHTML=`<form method="dialog"><button aria-label="关闭">×</button></form><h2>${label}</h2><p>月均值 · ${unit}　${anchor('https://fred.stlouisfed.org/series/'+code,'FRED '+code)}</p><table><thead><tr><th>月份</th><th>数值</th></tr></thead><tbody>${[...rows].reverse().map(([m,v])=>`<tr><td>${m}</td><td>${fmt(v,4)}</td></tr>`).join('')}</tbody></table>`
        modal.showModal();modal.scrollTop=0
      }
    }
  }
})()


