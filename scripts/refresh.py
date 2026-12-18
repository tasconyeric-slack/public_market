"""Refresh only data files from the public upstream; never install downloaded code."""
from pathlib import Path
from urllib.request import urlopen
import io, json, zipfile, re

root=Path(__file__).resolve().parents[1]/'macro'
url='https://codeload.github.com/tasconyeric-slack/CC-Macro-Analysis-OS-public/zip/refs/heads/main'
def refresh():
    with urlopen(url,timeout=35) as response:
        raw=response.read(80_000_000)
    with zipfile.ZipFile(io.BytesIO(raw)) as package:
        entries={}
        for info in package.infolist():
            name=info.filename.partition('/')[2]
            if not re.fullmatch(r'data/(?:news/(?:latest|archive/[0-9-]+|editions/[0-9-]+)\.json|demo/observations/[\w-]+\.csv)',name):continue
            data=package.read(info)
            if name.endswith('.json'):json.loads(data)
            entries[name]=data
        if not entries.get('data/news/latest.json'):raise ValueError('Missing news edition')
        for name,data in entries.items():
            dest=root/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
        print('Updated',len(entries),'public inputs')
if __name__=='__main__':refresh()
