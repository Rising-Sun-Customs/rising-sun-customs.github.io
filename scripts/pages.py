from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[1]
out=root/'_site'
if out.exists():shutil.rmtree(out)
out.mkdir()
for f in ('index.html','app.js','portal.js','portal.css','styles.css','admin.js','admin.css','rsc-logo.png','catalog.json','portal-data.json','supabase-config.js','.nojekyll'):
 shutil.copyfile(root/f,out/f)
for d in ('admin','announcements','current-memberships','employee-handbook','flyers','materials-calculator','membership-work-logs','partners','portal','roster','shop-information'):
 shutil.copytree(root/d,out/d,ignore=shutil.ignore_patterns('.*'))
print('Static portal built.')
