# Rising Sun Customs — GitHub Pages edition

This version is a static HTML/CSS/JavaScript portal. There is no Cloudflare Worker,
Discord OAuth client, Node server, or browser-side GitHub token.

## Install / migrate
1. Back up your existing GitHub repository. Extract this ZIP into the repository root
   (the root must contain index.html, catalog.json and .github/workflows/publish-pages.yml).
   Preserve any newer catalog.json, portal-data.json or announcement records from your own copy.
   Remove any old Worker files and old admin/login.html from the previous version if present.
2. Edit github-config.json if your repository or default branch differs from the supplied
   rising-sun-customs/rising-sun-customs.github.io / main defaults.
3. Commit and push the files, including the hidden .github directory.
4. In GitHub repository Settings → Pages, change the publishing source to **GitHub Actions**.
   The bundled Publish RSC portal workflow builds a static site, deploys on default-branch
   pushes, and can be dispatched manually.
5. If the initial push happened before selecting GitHub Actions, open Actions →
   Publish RSC portal → Run workflow and select deploy.
6. Under Settings → Collaborators and teams (or Manage access), give only trusted
   administrators repository write access. The portal admin dashboard is visible to
   visitors, but GitHub checks their actual editing and workflow-run permissions.

If your repository enforces branch protection, direct edits and the workflow's announcement
commit may be rejected; use your existing approval/merge workflow or configure a permitted
automation route. Do not weaken existing protection unnecessarily.

## Discord announcements
1. Create a webhook in the intended Discord channel's integration settings.
2. In the GitHub repository go to Settings → Secrets and variables → Actions, and create
   a repository secret named DISCORD_WEBHOOK_URL. Paste the full Discord webhook URL there.
   Never include this in JSON, JavaScript, commits, or public files.
3. From the portal's Admin page, choose Publish via GitHub Actions. In GitHub select
   Run workflow, choose the default branch, set mode to announce, fill in title and message,
   then run the workflow.
4. The workflow creates a unique announcements/announcement-<run-id>.json, commits it,
   regenerates the index, deploys the website, and then sends an embed to Discord.
   The notification step disables Discord mention parsing. If delivery fails, the site
   announcement stays published; review the workflow log and check Discord before sending
   a replacement. Re-running the same workflow run will not create a second file or
   automatically resend a webhook. A deploy-only workflow never sends a notification.
5. Edit/remove previous announcement JSON files in GitHub; the deployed index is rebuilt
   automatically. Ordinary edits/removals do not resend old Discord messages.

## Shared configuration
- catalog.json: categories, item prices, discounts, and exclusion rules.
- portal-data.json: handbook, partners, tiers, materials, shop, flyers, and spreadsheet sources.
- github-config.json: GitHub repository, branch, and workflow link.
- announcements/*.json: individual announcement documents, plus generated index.

Every employee receives the deployed changes; no browser storage is used for shared settings.
Invoice selections and material quantities are still kept in session storage.

Google Sheets pages remain read-only and try direct CSV then the Google Visualization
query endpoint in the browser. For private Sheets, the established sharing permissions still
apply; the static portal does not bypass sign-in or proxy private data. The public roster
is loaded on demand, never copied to the repository. Open the Google Sheet directly if the
browser cannot retrieve it.

**Public visibility:** GitHub Pages and public repositories expose the static pages and JSON
to visitors. Do not put customer records, private employee details, or secrets in the public
repository. The admin panel is a set of editing links, not a separate private area.

## Local check
Run `python3 scripts/pages.py build`, then `python3 -m http.server 8000 --directory _site`.
Open http://localhost:8000. To use the GitHub links correctly edit github-config.json first.
There is no server-side Discord/GitHub authentication on the local web server.
