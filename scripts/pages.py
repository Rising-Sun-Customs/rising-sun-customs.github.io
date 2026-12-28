from pathlib import Path
import shutil, os, json, re, urllib.request
root=Path(__file__).resolve().parents[1]
out=root/'_site'
if out.exists():shutil.rmtree(out)
out.mkdir()
for f in ('index.html','app.js','portal.js','portal.css','styles.css','admin.js','admin.css','rsc-logo.png','catalog.json','portal-data.json','supabase-config.js','navigation.js','guides.js','guides.css','markdown.js','404.html','.nojekyll'):
 shutil.copyfile(root/f,out/f)
for d in ('admin','announcements','current-memberships','employee-handbook','flyers','materials-calculator','membership-work-logs','partners','portal','roster','shop-information','guides','vendor'):
 shutil.copytree(root/d,out/d,ignore=shutil.ignore_patterns('.*'))
# Optional build-time generation of physical URLs for all published guides.
# Content is always fetched live, so unpublished or changed content is never baked into pages.
if os.environ.get('GITHUB_ACTIONS')=='true':
 try:
  config=(root/'supabase-config.js').read_text()
  url=re.search(r'url:"(https://[a-z0-9]+\.supabase\.co)"',config).group(1)
  key=re.search(r'publishableKey:"([^"]+)"',config).group(1)
  req=urllib.request.Request(url+'/rest/v1/rsc_guides?select=slug&published=eq.true&limit=1000',headers={'apikey':key})
  with urllib.request.urlopen(req,timeout=15) as r: rows=json.load(r)
  for row in rows:
   slug=row.get('slug','')
   if len(slug)<=100 and re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',slug):
    dest=out/'guides'/slug;dest.mkdir(exist_ok=True);shutil.copyfile(out/'guides/index.html',dest/'index.html')
  print('Generated published guide URL shells.')
 except Exception:
  print('Guide URL generation unavailable; new slugs will use the custom 404 route fallback.')
print('Static portal built.')
