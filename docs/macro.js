(() => {
  const groups = [
    ['价格','prices','生产端与消费端的价格差距','国家统计局',['cn_ppi_yoy','PPI 同比'],['cn_cpi_yoy','CPI 同比'],['cn_core_cpi_yoy','核心 CPI 同比']],
    ['增长','growth','工业生产与消费需求是否同步？','国家统计局',['cn_ip_yoy','工业增加值同比'],['cn_retail_sales_yoy','社零同比']],
    ['景气','pmi','制造业与新订单是否重回扩张？','国家统计局',['cn_pmi_mfg','制造业 PMI'],['cn_pmi_new_orders','新订单指数']],
    ['信用','credit','货币活化程度与广义货币增速','中国人民银行',['cn_m1_yoy','M1 同比'],['cn_m2_yoy','M2 同比']],
    ['财政','fiscal','公共预算收入与支出的累积增速','财政部',['cn_budget_rev_ytd_yoy','收入累计同比'],['cn_budget_exp_ytd_yoy','支出累计同比']],
    ['贸易','trade','美元计价的出口与进口增速','海关总署',['cn_exports_usd_yoy','出口同比'],['cn_imports_usd_yoy','进口同比']],
    ['外部','external','美元兑人民币月度汇率','FRED',['gl_usdcny','美元兑人民币']]
  ];
  const link=(path,label)=>`<a href="/public_market/cc/zh/${path}.html">${label}</a>`;
  const colors=['#245da8','#cf6d31','#188875'];
  const load=async ([id,label])=>{
    const response=await fetch('/public_market/cc/data/series/'+id+'.json');
    if(!response.ok) throw Error(id);
    const {points,unit,as_of}=await response.json();
    const suffix=unit==='%'?'%':'';
    const fmt=x=>Number.isFinite(x)?x.toFixed(id==='gl_usdcny'?4:1)+suffix:'—';
    return {id,label,points:points.filter(p=>Number.isFinite(p.value)),fmt,as_of};
  };
  window.renderMacro=async root=>{
    const box=document.createElement('div');
    box.className='pm-macro';
    root.replaceChildren(box);
    box.innerHTML=`
      <div class="mm-head"><h1>中国宏观</h1><a href="/public_market/cc/en/index.html">English ↗</a></div>
      <div class="mm-note"><div><small>中国名义增长　/　研究判断　·　2026.10.04</small>
      <h2>价格端已经转向，内需尚未广泛跟上</h2>
      <p>上游与外部价格推动名义增长反弹。判断需求能否接力，仍需跟踪核心通胀、居民信贷与房地产。</p></div>
      ${link('memo','阅读全文 →')}</div>
      <div class="mm-layout">
        <section class="mm-pane">
          <div class="mm-tabs">${groups.map(([name],i)=>`<button data-group="${i}">${name}</button>`).join('')}</div>
          <div class="mm-plot"></div>
        </section>
        <aside class="mm-pane"><div class="mm-bar"><h3>宏观指标</h3>${link('data','全部指标 →')}</div>
          <div class="mm-list">读取指标…</div></aside>
      </div>
      <div class="mm-reading">
        <section><h3>名义增长</h3>${link('index','名义增长监测')}${link('evidence','研究命题与证据')}${link('method','研究方法与数据口径')}</section>
        <section><h3>价格与需求</h3>${link('data-prices','工业品与消费价格传导')}${link('data-growth','生产与消费')}${link('data-pmi','景气与新订单')}</section>
        <section><h3>政策与融资</h3>${link('data-credit','货币与信用')}${link('data-fiscal','财政收支')}${link('updates','数据更新记录')}</section>
      </div>`;
    const $=s=>box.querySelector(s);
    const plot=$('.mm-plot');
    let selected=0,months=36,table=false;
    const data=groups.map(group=>Promise.all(group.slice(4).map(load)).catch(()=>null));
    const draw=async index=>{
      selected=index;
      box.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.group===index));
      plot.textContent='读取序列…';
      const series=await data[index];
      if(index!==selected)return;
      const [,slug,title,source]=groups[index];
      if(!series?.every(s=>s.points.length)){
        plot.innerHTML=link('data-'+slug,'暂无本地序列，打开原始指标页 →');
        return;
      }
      const latest=series.map(s=>s.points.at(-1).period).sort().at(-1);
      const [year,month]=latest.split('-').map(Number);
      const dates=Array.from({length:months},(_,i)=>new Date(Date.UTC(year,month-months+i,1)).toISOString().slice(0,7));
      const rows=series.map(s=>dates.map(d=>s.points.find(p=>p.period===d)?.value));
      const values=rows.flat().filter(Number.isFinite);
      const lo=Math.min(...values),hi=Math.max(...values);
      const step=Math.pow(10,Math.floor(Math.log10((hi-lo||1)/4)));
      const unit=[1,2,2.5,5,10].map(n=>n*step).find(n=>n>=(hi-lo||1)/4);
      const min=Math.floor(lo/unit)*unit,max=Math.ceil(hi/unit)*unit+Number(hi===lo)*unit;
      const width=Math.max(280,plot.clientWidth),x=i=>48+i*(width-64)/(months-1),y=v=>18+195*(max-v)/(max-min);
      const ticks=Array.from({length:1+Math.round((max-min)/unit)},(_,i)=>min+i*unit);
      const fmt=(s,i)=>s.fmt(rows[series.indexOf(s)][i]);
      const legend=i=>series.map((s,j)=>`<span><i style="background:${colors[j]}"></i>${s.label} <b>${fmt(s,i)}</b></span>`).join('');
      plot.innerHTML=`
        <div class="mm-bar"><h3>${title}</h3><div class="mm-range">${[12,36,60].map(n=>`<button aria-pressed="${months===n}" data-range="${n}">${n/12}年</button>`).join('')}</div></div>
        <div class="mm-legend">${legend(months-1)}<small>${latest}</small></div>
        ${table?`<div class="mm-scroll"><table><thead><tr><th>月份</th>${series.map(s=>`<th>${s.label}</th>`).join('')}</tr></thead><tbody>${dates.map((d,i)=>`<tr><td>${d}</td>${series.map(s=>`<td>${fmt(s,i)}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div>`:`
        <svg viewBox="0 0 ${width} 250" role="img" aria-label="${title}" tabindex="0">
        ${ticks.map(v=>`<path d="M48 ${y(v)}H${width-16}" stroke="${v===0?'#9daec4':'#e5eaf1'}"/><text x="40" y="${y(v)+4}" text-anchor="end">${+v.toFixed(3)}${index===2||index===6?'':'%'}</text>`).join('')}
        ${dates.map((d,i)=>i%Math.ceil(months/(width<480?3:6))===0&&i<months-2||i===months-1?`<text x="${x(i)}" y="239" text-anchor="${i===months-1?'end':'middle'}">${d}</text>`:'').join('')}
        ${rows.map((row,j)=>`<path d="${row.map((v,i)=>Number.isFinite(v)?(Number.isFinite(row[i-1])?'L':'M')+x(i)+' '+y(v):'').join(' ')}" fill="none" stroke="${colors[j]}" stroke-width="2.3" stroke-linejoin="round"/>${row.map((v,i)=>Number.isFinite(v)?`<circle cx="${x(i)}" cy="${y(v)}" r="${i===months-1?3.5:1.6}" fill="${colors[j]}"/>`:'').join('')}`).join('')}
        <path class="mm-cross" stroke="#78889d" stroke-dasharray="4 3"/></svg>`}
        <div class="mm-foot"><small>${source} · 数据截至 ${series[0].as_of.slice(0,10)}</small><button data-table>${table?'返回图表':'查看底表'}</button>${link('data-'+slug,'指标详情 →')}</div>`;
      const svg=plot.querySelector('svg');
      if(svg){
        let cursor=months-1;
        const inspect=i=>{
          cursor=Math.min(months-1,Math.max(0,i));
          $('.mm-cross').setAttribute('d',`M${x(cursor)} 10V214`);
          $('.mm-legend').innerHTML=legend(cursor)+'<small>'+dates[cursor]+'</small>';
        };
        svg.onpointermove=e=>inspect(Math.round(((e.clientX-svg.getBoundingClientRect().left)*width/svg.clientWidth-48)*(months-1)/(width-64)));
        svg.onpointerleave=()=>{inspect(months-1);$('.mm-cross').removeAttribute('d')};
        svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(cursor+(e.key==='ArrowLeft'?-1:1))}};
      }
    };
    box.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-table'))table=!table;
      if(b.dataset.range)months=+b.dataset.range;
      if(b.dataset.group)table=false;
      draw(+(b.dataset.group??selected));
      if(b.closest('aside')&&window.innerWidth<900) $('.mm-tabs').scrollIntoView({block:'center'});
    };
    await draw(0);
    const all=await Promise.all(data);
    $('.mm-list').innerHTML='<div><span>指标</span><span>报告期</span><span>本期</span><span>前值</span></div>'+all.map((list,i)=>{
      if(!list)return link('data-'+groups[i][1],groups[i][0]+' · 查看源数据');
      const s=list[0],last=s.points.at(-1);
      if(!last)return '';
      return `<button data-group="${i}"><span>${s.label}</span><span>${last.period.slice(2).replace('-','/')}</span><b>${s.fmt(last.value)}</b><span>${s.fmt(s.points.at(-2)?.value)}</span></button>`;
    }).join('');
    let lastWidth=plot.clientWidth;
    const observer=new ResizeObserver(()=>{
      if(!box.isConnected){observer.disconnect();return}
      if(plot.clientWidth!==lastWidth){lastWidth=plot.clientWidth;draw(selected)}
    });
    observer.observe(plot);
    draw(selected);
  };
})();