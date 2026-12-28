from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[1]
out=root/'_site'
if out.exists():shutil.rmtree(out)
out.mkdir()
for f in root.iterdir():
 if f.is_file() and (f.suffix in ('.html','.js','.css','.png') or f.name=='.nojekyll'):
  shutil.copyfile(f,out/f.name)
for d in root.iterdir():
 if d.is_dir() and d!=out and ((d/'index.html').exists() or d.name=='vendor'):
  shutil.copytree(d,out/d.name,ignore=shutil.ignore_patterns('.*','*.json'))
print('Static shells built; private data excluded.')
