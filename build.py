"""Assemble the public workspace from local build outputs, without a running server."""
import json, re, shutil, html
from pathlib import Path
ROOT=Path(__file__).resolve().parent
APP=ROOT/'app'
CC=ROOT/'macro/site/dist'
LT=ROOT/'hosted/public'
OUT=ROOT/'dist'

def render(file,tab):
    doc=file.read_text('utf8')
    doc=doc.replace('</head>','<link rel="stylesheet" href="/shell.css"><script defer src="/shell.js"></script></head>')
    doc=re.sub(r'(<body\b[^>]*>)',lambda m:m[1]+f'<div id="pm-header" data-nav="{tab}"></div>',doc,count=1)
    return doc.replace('id="news-search"', 'id="pm-news-search"')

def put(name,data):
    dest=OUT/name
    dest.parent.mkdir(parents=True,exist_ok=True)
    if isinstance(data,Path):
        shutil.copyfile(data,dest)
    else:
        dest.write_text(data,encoding='utf8')


for name in ('index.html','macro.js','macro.css','today.js','today.css','research.js','research.css','shell.js','shell.css','workspace.js','mark.svg','ocm.css'):
    put(name,APP/name)

def external(name):
    return name.startswith(('news-archive-','news-edition-')) or name=='charts.html'

catalog=[]
for f in sorted((CC/'zh').glob('*.html')):
    if external(f.name): continue
    title=re.search(r'<title>(.*?)</title>',f.read_text('utf8')[:2200],re.S)
    if title: catalog.append(dict(title=html.unescape(title[1]),url='/cc/zh/'+f.name,kind='研究'))
put('refresh.json',json.dumps({
    **json.loads((ROOT/'upstream.json').read_text('utf8')),
    'built_at':json.loads((CC/'data/briefing.json').read_text('utf8'))['built_at'],
    'news_as_of':json.loads((ROOT/'macro/data/news/latest.json').read_text('utf8'))['as_of'],
    'latest_input':max(p.stem for p in (ROOT/'macro/research/cases/cn-nominal/inputs').glob('*.json')),
    **{k:max(p.stem for p in (CC/'zh').glob('macro-'+k+'-*.html')) for k in ('weekly','monthly')}
}))
put('index.json',json.dumps(catalog,ensure_ascii=False))
for lang in ['zh','en']:
    for f in (CC/lang).glob('*.html'):
        if external(f.name): continue
        name='cc/'+lang+'/'+f.name
        s=render(f,'macro')
        s=re.sub(r'<p class="news-(?:excerpt|row-summary)">.*?</p>','',s,flags=re.S)
        s=re.sub(r'href="(news-(?:archive|edition)-[^"]+)"',r'href="https://ccmacro.byliyz.com/'+lang+r'/\1"',s)
        s=s.replace('href="charts.html"','href="data.html"')
        s=re.sub(r'href="(\.\./data/[^"]+\.(?:xlsx|csv|json))"',lambda m:'href="https://ccmacro.byliyz.com/'+m[1][3:]+'"',s)
        s=s.replace('charts.html#ch-cn_pmi_', 'data-pmi.html#metric-cn_pmi_').replace('charts.html#ch-', 'data-growth.html#metric-')
        put(name,s)
for f in (CC/'static').rglob('*'):
    if f.is_file() and f.suffix in {'.js','.css','.woff2','.txt','.png','.svg','.ico'}:
        put('cc/'+f.relative_to(CC).as_posix(),f)
for slug in re.findall(r"'((?:cn|gl)_[a-z0-9_]+)'",(APP/'macro.js').read_text('utf8')):
    path='data/series/'+slug+'.json'
    d=json.loads((CC/path).read_text('utf8'))
    d['points']=[{'period':p['period'],'value':p['value']} for p in d['points']]
    put('cc/'+path,json.dumps({k:d[k] for k in ('as_of','unit','points')}))
for name in ('02-housing.json','v3/v3_bundle.json'):
    path='data/japanification/'+name
    put('cc/'+path,CC/path)
put('cc/NOTICE.txt',CC.parents[1]/'NOTICE')

put('lt/index.html',render(LT/'index.html','theses'))
shutil.copytree(LT/'assets',OUT/'assets',dirs_exist_ok=True)
