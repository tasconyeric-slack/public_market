"""Refresh only data files from the public upstream; never install downloaded code."""
from pathlib import Path
from urllib.request import urlopen
import io, json, zipfile, re

root=Path(__file__).resolve().parents[1]/'macro'
revision=json.loads((root.parent/'upstream.json').read_text('utf8'))['commit']
if not re.fullmatch('[0-9a-f]{40}',revision): raise ValueError('Invalid upstream revision')
url='https://codeload.github.com/tasconyeric-slack/CC-Macro-Analysis-OS-public/zip/'+revision
def refresh():
    with urlopen(url,timeout=35) as response:
        raw=response.read(80_000_000)
    with zipfile.ZipFile(io.BytesIO(raw)) as package:
        entries={}
        for info in package.infolist():
            name=info.filename.partition('/')[2]
            if not re.fullmatch(
                r'data/news/(?:latest|ai_cache|archive/[0-9-]+|editions/[0-9-]+)\.json'
                r'|data/demo/observations/[\w-]+\.csv'
                r'|data/events/(?:inbox/|texts/)?[\w.-]+\.(?:jsonl?|txt)'
                r'|data/dictionary/(?:release_calendar|international_calendar)\.yaml'
                r'|data/demo/cn-japanification/(?:charts/02-housing|v3/v3_bundle)\.json'
                r'|research/monthly/[0-9-]+\.yaml|research/editions\.yaml'
                r'|research/cases/cn-nominal/(?:inputs|refreshes|eval|reviews|updates)/(?:[\w-]+/)*[\w.-]+\.json',
                name): continue
            data=package.read(info)
            if name.endswith('.json'):json.loads(data)
            entries[name]=data
        for required in ('data/news/latest.json','data/events/events.jsonl','data/demo/observations/','research/cases/cn-nominal/inputs/','research/cases/cn-nominal/refreshes/'):
            if not any(k.startswith(required) for k in entries):
                raise ValueError('Missing upstream inputs: '+required)
        for chart in ('charts/02-housing.json', 'v3/v3_bundle.json'):
            if 'data/demo/cn-japanification/' + chart not in entries:
                raise ValueError('Missing published Japanification artifact: ' + chart)
        for name,data in entries.items():
            dest=root/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
        print('Updated',len(entries),'public inputs from',revision)
if __name__=='__main__':refresh()
