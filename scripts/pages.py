"""Build and publish the static portal; standard library only."""
import argparse, datetime, json, os, pathlib, re, shutil, sys, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parents[1]
ANN = ROOT / "announcements"
FILE_RE = re.compile(r"announcement-[0-9]+\.json")
WEBSITE_FILES = ("index.html", "app.js", "portal.js", "portal.css", "styles.css", "admin.js", "admin.css", "rsc-logo.png", "catalog.json", "portal-data.json", "github-config.json", ".nojekyll")
WEBSITE_DIRS = ("admin", "announcements", "current-memberships", "employee-handbook", "flyers", "materials-calculator", "membership-work-logs", "partners", "portal", "roster", "shop-information")

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")

def announcements():
    result=[]
    for path in sorted(ANN.glob("*.json")):
        if path.name == "index.json":
            continue
        a=read_json(path)
        if not isinstance(a,dict) or not all(isinstance(a.get(k),str) and a[k].strip() for k in ("id","title","body","author","createdAt")):
            raise ValueError("Invalid announcement file: "+path.name)
        if path.stem != a["id"] or len(a["title"])>256 or len(a["body"])>4000:
            raise ValueError("Invalid announcement ID, title or body: "+path.name)
        datetime.datetime.fromisoformat(a["createdAt"].replace("Z","+00:00"))
        result.append({k:a[k] for k in ("id","title","body","author","createdAt")})
    return sorted(result,key=lambda a:a["createdAt"],reverse=True)

def create():
    title=os.environ.get("ANNOUNCEMENT_TITLE","").strip()
    body=os.environ.get("ANNOUNCEMENT_BODY","").strip()
    actor=os.environ.get("GITHUB_ACTOR","").strip()
    run_id=os.environ.get("GITHUB_RUN_ID","")
    if not (0<len(title)<=256 and 0<len(body)<=4000 and actor and re.fullmatch(r"[0-9]+",run_id)):
        raise ValueError("Enter a title (1–256 characters) and message (1–4,000 characters).")
    path=ANN/f"announcement-{run_id}.json"
    created=not path.exists()
    if created:
        write_json(path,{"id":path.stem,"title":title,"body":body,"author":actor,"createdAt":datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00","Z")})
    write_json(ANN/"index.json",{"announcements":announcements()})
    with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf-8") as out:
        out.write(f"created={str(created).lower()}\nfilename={path.name}\n")
    print("Announcement prepared." if created else "Existing run ID: skipping duplicate publication.")

def build():
    output=ROOT/"_site"
    catalog=read_json(ROOT/"catalog.json")
    portal=read_json(ROOT/"portal-data.json")
    config=read_json(ROOT/"github-config.json")
    if not isinstance(catalog.get("categories"),list) or not isinstance(catalog.get("discounts"),list):
        raise ValueError("catalog.json must contain categories and discounts.")
    if not all(k in portal for k in ("handbook","partners","tiers","materials","shop","sheets","flyers")):
        raise ValueError("portal-data.json is missing required sections.")
    if not re.fullmatch(r"[\w.-]+/[\w.-]+",config.get("repository","")):
        raise ValueError("Invalid GitHub repository in github-config.json.")
    if output.exists():shutil.rmtree(output)
    output.mkdir()
    for name in WEBSITE_FILES:shutil.copyfile(ROOT/name,output/name)
    for name in WEBSITE_DIRS:
        # Do not include hidden files or unrelated repository content in the public artifact.
        shutil.copytree(ROOT/name,output/name,ignore=shutil.ignore_patterns(".*","__pycache__","*.pyc"))
    write_json(output/"announcements"/"index.json",{"announcements":announcements()})
    print("Static portal built.")

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def notify():
    filename=os.environ.get("ANNOUNCEMENT_FILE","")
    if not FILE_RE.fullmatch(filename):raise ValueError("Invalid announcement filename.")
    a=read_json(ANN/filename)
    url=os.environ.get("DISCORD_WEBHOOK_URL","")
    if not re.fullmatch(r"https://discord\.com/api/(?:v[0-9]+/)?webhooks/[0-9]+/[A-Za-z0-9_.-]+",url):
        raise ValueError("Set a valid DISCORD_WEBHOOK_URL repository secret (standard discord.com webhook URL).")
    payload={"embeds":[{"title":a["title"],"description":a["body"],"color":0xF30100,"footer":{"text":"Rising Sun Customs · "+a["author"]},"timestamp":a["createdAt"]}],"allowed_mentions":{"parse":[]}}
    req=urllib.request.Request(url+"?wait=true",data=json.dumps(payload).encode(),headers={"Content-Type":"application/json","User-Agent":"RSC-GitHub-Actions"},method="POST")
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as resp:
            if not 200<=resp.status<300:raise ValueError("Discord webhook failed.")
        print("Discord announcement sent.")
    except urllib.error.HTTPError as e:
        raise ValueError(f"Discord webhook returned HTTP {e.code}. No automatic retry.") from None
    except Exception:
        raise ValueError("Discord webhook delivery could not be confirmed. Check the channel before reposting.") from None

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("action",choices=("build","create","notify"));args=p.parse_args()
    try:{"build":build,"create":create,"notify":notify}[args.action]()
    except (ValueError,KeyError,OSError) as e:
        print(str(e),file=sys.stderr);sys.exit(1)
