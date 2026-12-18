const studies=[
 ['宏观专题','房价下行之后，中日走向何处？','中日住宅价格与部门信用对照','/public_market/cc/zh/japanification.html'],
 ['宏观专题','中国名义增长的拐点，能否由内需接力？','价格传导、核心通胀与居民信贷','/public_market/cc/zh/memo.html']
]
function research(root){
 root.innerHTML=`<div class="pm-research">
 <div class="pm-sec"><h1>研究精选</h1><div class="pm-filters"></div></div>
 <p class="pm-empty" hidden role="status"></p>
 <div class="pm-items">
 <article class="pm-feature"><div><small>宏观专题　 /　 日本化研究</small>
 <h2><a href="/public_market/cc/zh/japanification.html">房价下行之后，<br>中日走向何处？</a></h2>
 <p>见顶后第 19 个季度，中国实际房价较峰值下跌 25.3%，日本同期下跌 16.4%。但中国企业信用仍在扩张。理解这一差异，需要把居民、企业和银行的资产负债表分开看。</p>
 <div class="pm-actions"><a href="/public_market/cc/zh/japanification.html">阅读专题　→</a><a href="/public_market/cc/zh/japanification-research.html">深度实证</a><button data-save="/public_market/cc/zh/japanification.html"></button></div></div>
 <figure><figcaption>住宅实际价格走势 <span>各自峰值 = 100</span></figcaption>
 <div class="pm-figure"></div>
 <div class="pm-source">来源：BIS　·　中国 2021Q3、日本 1991Q1 为各自峰值</div></figure></article>

 <article class="pm-feature"><div><small>宏观专题　 /　 中国宏观</small>
 <h2><a href="/public_market/cc/zh/memo.html">中国名义增长的拐点，<br>能否由内需接力？</a></h2>
 <p>2026 年 11 月，工业生产者出厂价格同比上涨 5.3%，居民消费价格仅上涨 0.6%。上游价格回升能否传到终端，还要看核心通胀、居民信贷与房地产。</p>
 <div class="pm-actions"><a href="/public_market/cc/zh/memo.html">阅读研究　→</a><a href="/public_market/cc/zh/memo.html#sec-09">反证条件</a><button data-save="/public_market/cc/zh/memo.html"></button></div></div>
 <figure><figcaption>工业品与消费价格 <span>同比增速 · %</span></figcaption>
 <div class="pm-figure pm-prices"></div>
 <div class="pm-source">来源：国家统计局　·　2025 年 12 月至 2026 年 11 月</div></figure></article>
 </div></div>`
 const filters=root.querySelector('.pm-filters')
 const empty=root.querySelector('.pm-empty')
 for(const label of ['全部','宏观专题','行业研究','公司研究']){
  const btn=document.createElement('button')
  btn.textContent=label
  btn.setAttribute('aria-pressed',label==='全部')
  btn.onclick=()=>{
   for(const f of filters.children)f.setAttribute('aria-pressed',f===btn)
   let count=0
   root.querySelectorAll('.pm-feature').forEach((article,i)=>{
    article.hidden=label!=='全部'&&studies[i][0]!==label
    if(!article.hidden)count++
   })
   empty.hidden=count>0
   empty.textContent=count?'':label+'暂未发布'
  }
  filters.append(btn)
 }
 root.querySelectorAll('[data-save]').forEach(btn=>{
  const url=btn.dataset.save
  const update=()=>{btn.textContent=pmSaved(url)?'★ 已收藏':'☆ 收藏';btn.setAttribute('aria-pressed',pmSaved(url))}
  btn.onclick=()=>{pmSave({url,title:studies.find(s=>s[3]===url)[1],kind:'研究'});update()}
  update()
 })
 const prices=root.querySelector('.pm-prices')
 Promise.all(['ppi','cpi'].map(async id=>{
   const r=await fetch('/public_market/cc/data/series/cn_'+id+'_yoy.json')
   return (await r.json()).points.filter(p=>p.period>='2025-12'&&p.period<='2026-11')
 })).then(sets=>{
   if(sets.some(series=>series.length!==12||series.some(p=>!Number.isFinite(p.value))))throw Error()
   const x=i=>35+i*437/11,y=v=>15+(6-v)*22
   const colors=['#c2363e','#2b66c3']
   prices.innerHTML=`<svg viewBox="0 0 552 221" role="img" aria-label="PPI 与 CPI 同比"><g>${[6,4,2,0,-2].map(n=>`<path d="M35 ${y(n)}H472" stroke="${n?'#e7e9ed':'#a2a9b4'}"/><text x="0" y="${y(n)+4}">${n}</text>`).join('')}</g>
   ${[0,3,6,9,11].map(i=>`<text text-anchor="middle" x="${x(i)}" y="214">${sets[0][i].period.slice(2).replace('-','/')}</text>`).join('')}
   ${sets.map((series,j)=>`<polyline fill="none" stroke="${colors[j]}" stroke-width="2.6" points="${series.map((p,i)=>x(i)+','+y(p.value)).join(' ')}"/><circle cx="472" cy="${y(series[11].value)}" r="4" fill="${colors[j]}"/><text x="482" y="${y(series[11].value)+4}" style="fill:${colors[j]};font-weight:bold">${j?'CPI':'PPI'} ${series[11].value.toFixed(1)}%</text>`).join('')}
   <g class="pm-cross"></g></svg><output>横轴为数据所属月份</output>`
   const svg=prices.querySelector('svg'),out=prices.querySelector('output'),line=svg.querySelector('.pm-cross')
   svg.onpointermove=e=>{
    const i=Math.max(0,Math.min(11,Math.round(((e.clientX-svg.getBoundingClientRect().left)*552/svg.clientWidth-35)*11/437)))
    line.innerHTML=`<path d="M${x(i)} 12v182" stroke="#646d7b" stroke-dasharray="3 3"/>`
    out.textContent=sets[0][i].period+'　 PPI '+sets[0][i].value.toFixed(1)+'%　 CPI '+sets[1][i].value.toFixed(1)+'%'
   }
   svg.onpointerleave=()=>{line.replaceChildren();out.textContent='横轴为数据所属月份'}
 }).catch(()=>prices.textContent='价格序列暂不可用，请查看数据库。')
 const chart=root.querySelector('.pm-figure')
 fetch('/public_market/cc/data/japanification/02-housing.json').then(r=>r.json()).then(({peak_adjusted})=>{
  const sets=['CN','JP'].map(c=>peak_adjusted.find(s=>s.geography===c).series[0].points.slice(0,20))
  const x=i=>35+i*23, y=n=>15+(100-n)*5.9
  const colors=['#c2363e','#2b66c3']
  chart.innerHTML=`<svg viewBox="0 0 552 221" role="img" aria-label="中日实际房价峰值后十九个季度对比">${[100,95,90,85,80,75,70].map(v=>`<path stroke="#e7e9ed" d="M35 ${y(v)}H472"/><text x="0" y="${y(v)+4}">${v}</text>`).join('')}
  ${[0,4,8,12,16,19].map(i=>`<text x="${x(i)}" y="214" text-anchor="middle">${i?'+'+i:'峰值'}</text>`).join('')}
  ${sets.map((pts,j)=>`<polyline fill="none" stroke="${colors[j]}" stroke-width="2.6" points="${pts.map((p,i)=>x(i)+','+y(p.value)).join(' ')}"/><circle cx="472" cy="${y(pts[19].value)}" r="4" fill="${colors[j]}"/><text x="482" y="${y(pts[19].value)+4}" style="fill:${colors[j]};font-weight:bold">${j?'日本':'中国'} ${pts[19].value.toFixed(1)}</text>`).join('')}
  <g class="pm-cross"></g></svg><output>横轴为距峰值的季度数</output>`
  const svg=chart.querySelector('svg'),out=chart.querySelector('output')
  svg.onpointermove=e=>{
   const i=Math.max(0,Math.min(19,Math.round(((e.clientX-svg.getBoundingClientRect().left)*552/svg.clientWidth-35)/23)))
   svg.querySelector('g').innerHTML=`<path d="M${x(i)} 12v182" stroke="#646d7b" stroke-dasharray="3 3"/>`
   out.textContent=sets.map((s,j)=>(j?'日本 ':'中国 ')+s[i].period+'  '+s[i].value.toFixed(1)).join('　 /　 ')
  }
  svg.onpointerleave=()=>{svg.querySelector('g').replaceChildren();out.textContent='横轴为距峰值的季度数'}
 }).catch(()=>chart.textContent='价格序列暂不可用，请查看专题原表。')
}

