const root=document.querySelector('#workspace')
const firms=[
 ['NVDA','英伟达','NVIDIA','数据中心与加速计算','FY26 Q2','H20 相关费用变化，能解释多少毛利率修复？','GAAP 毛利率从 60.5% 回升到 72.4%，剔除 H20 相关影响的非 GAAP 毛利率从 71.3% 升至 72.3%。同期面向中国客户的 H20 销售仍为零。','https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-second-quarter-fiscal-2026'],
 ['MSFT','微软','Microsoft','企业软件与云服务','FY26 Q2','剔除汇率后，Azure 增速是否加快？','Azure 及其他云服务收入同比增长 39%，按固定汇率为 38%。上一季度两项分别为 40% 和 39%，均放缓 1 个百分点。','https://www.microsoft.com/en-us/Investor/earnings/FY-2026-Q2/press-release-webcast']]
function companies(code){
 root.innerHTML='<div class="pm-co"><h1>公司研究</h1><p>科技行业 · 历史财报摘录</p>'+firms.filter(f=>!code||code===f[0]).map(([id,cn,en,industry,period,question,answer,url])=>`<article><button data-symbol="${id}"></button><small>NASDAQ · ${id}　/　${period}</small><h2><a href="#/companies/${id}">${cn} · ${en}</a></h2><p>${industry}</p><b>${question}</b><p>${answer}</p><a href="${url}" target="_blank" rel="noopener">公司原始披露 ↗</a>　${id==='NVDA'?'<a href="/public_market/lt/#nvidia-replay">历史回放 →</a>':'<a href="https://www.microsoft.com/en-us/investor/events/fy-2026/earnings-fy-2026-q1" target="_blank" rel="noopener">上一季电话会 ↗</a>'}</article>`).join('')+(code?'<a href="#/companies">← 全部公司</a>':'')+'</div>'
 root.querySelectorAll('[data-symbol]').forEach(btn=>{
  const symbol=btn.dataset.symbol,url='/public_market/#/companies/'+symbol
  const update=()=>btn.textContent=pmSaved(url)?'★ 已收藏':'☆ 收藏公司'
  btn.onclick=()=>{pmSave({title:symbol+' '+firms.find(f=>f[0]===symbol)[1],url,kind:'公司'});update()}
  update()
 })
}
function route(){
 const [,id,code]=location.hash.split('/')
 const tab=['today','macro','companies','theses'].includes(id)?id:'research'
 if(tab==='theses')return location.replace('/public_market/lt/')
 window.pmHeader(tab)
 document.title=({research:'Research · 研究精选',today:'Today · 今日速览',macro:'Research · 宏观研究',companies:'Companies · 公司研究'})[tab]+' | Public Markets'
 if(tab==='research')research(root)
 if(tab==='today')renderToday(root)
 if(tab==='macro')renderMacro(root)
 if(tab==='companies')companies(code)
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',route)
route()
