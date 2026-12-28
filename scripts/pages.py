from pathlib import Path
import shutil
import re
import argparse
root=Path(__file__).resolve().parents[1]
out=root/'_site'
parser=argparse.ArgumentParser(description="Build RSC Pages with the shared preloader.")
parser.add_argument("--install-preloader",action="store_true",help="Also add the shared preloader tags to source HTML files for direct/branch hosting.")
parser.add_argument("--install-theme",action="store_true",help="Add the RSC Studio assets to source HTML for direct/branch hosting.")
args=parser.parse_args()
PRELOADER_TAGS='<link rel="stylesheet" href="/preloader.css?v=2"><script src="/preloader.js?v=2"></script>'
def install_preloader(path):
 html=path.read_text(encoding="utf-8")
 # Replace old tags, including manually added relative references, rather than leaving cached v1.
 html=re.sub(r"""<script\b(?=[^>]*\bsrc\s*=\s*["'](?:[./]*)preloader\.js(?:\?[^"']*)?["'])[^>]*>\s*</script\s*>""","",html,flags=re.I)
 html=re.sub(r"""<link\b(?=[^>]*\bhref\s*=\s*["'](?:[./]*)preloader\.css(?:\?[^"']*)?["'])[^>]*>""","",html,flags=re.I)
 html,n=re.subn(r'(<head(?:\s[^>]*)?>)',lambda m:m.group(1)+PRELOADER_TAGS,html,count=1,flags=re.I)
 if not n: raise ValueError(f"Unable to find head in {path}")
 path.write_text(html,encoding="utf-8")
THEME_TAG='<link rel="stylesheet" href="/rsc-theme.css?v=3"><script defer src="/rsc-experience.js?v=3"></script>'
def install_theme(path):
 html=path.read_text(encoding="utf-8")
 # The management console shares Markdown styles, so do not load this theme there.
 if re.search(r'\bid\s*=\s*["\']admin-shell["\']',html,re.I):return
 html=re.sub(r"""<link\b(?=[^>]*\bhref\s*=\s*["'](?:[./]*)rsc-theme\.css(?:\?[^"']*)?["'])[^>]*>""","",html,flags=re.I)
 html=re.sub(r"""<script\b(?=[^>]*\bsrc\s*=\s*["'](?:[./]*)rsc-experience\.js(?:\?[^"']*)?["'])[^>]*>\s*</script\s*>""","",html,flags=re.I)
 html,n=re.subn(r'(</head\s*>)',lambda m:THEME_TAG+m.group(1),html,count=1,flags=re.I)
 if not n:raise ValueError(f"Unable to find head in {path}")
 path.write_text(html,encoding="utf-8")
if args.install_preloader or args.install_theme:
 for f in root.rglob("*.html"):
  rel=f.relative_to(root)
  if any(part.startswith(".") or part in ("_site","tests","supabase","vendor") for part in rel.parts):continue
  if args.install_preloader:install_preloader(f)
  if args.install_theme:install_theme(f)

if out.exists():shutil.rmtree(out)
out.mkdir()
for f in root.iterdir():
 if f.is_file() and (f.suffix in ('.html','.js','.css','.png') or f.name=='.nojekyll'):
  shutil.copyfile(f,out/f.name)
for d in root.iterdir():
 if d.is_dir() and d!=out and ((d/'index.html').exists() or d.name=='vendor'):
  shutil.copytree(d,out/d.name,ignore=shutil.ignore_patterns('.*','*.json'))
for f in out.rglob('*.html'):
 if 'vendor' not in f.relative_to(out).parts:
  install_preloader(f)
  if 'admin' not in f.relative_to(out).parts:install_theme(f)
print('Static shells built; shared preloader and Studio experience installed (admin excluded); private data excluded.')
