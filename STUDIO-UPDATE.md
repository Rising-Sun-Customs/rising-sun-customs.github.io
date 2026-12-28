# RSC Studio — GitHub Pages update

The selected Studio redesign is already installed in the HTML source. This
release contains the public and employee website and existing admin frontend.

## Deploy (existing GitHub repository)
1. Back up your existing repo; extract this archive and merge its contents into
   the repository root. Retain any files and content you edited separately.
2. Commit/push to the existing default branch. The existing workflow runs
   scripts/pages.py and publishes _site with GitHub Pages.
3. In GitHub Pages settings, keep Source set to GitHub Actions.
4. Verify the public homepage, sign-in, employee dashboard, invoice and admin.

If you have locally customized HTML, the safest option is to copy ONLY
rsc-theme.css, rsc-experience.js, rsc-studio-hero.png and scripts/pages.py
into the repository root, and run python scripts/pages.py --install-theme
if serving directly from the branch. The GitHub Actions workflow automatically
installs the theme at build time. No new backend setup is needed.

No Supabase migration or Edge Function redeployment is necessary for this
design update. This package deliberately omits database seeds, credentials,
and backend files. Do not delete your existing Supabase directory or database.
The frontend retains the previous browser-safe Supabase configuration.

This release is built from the latest project copy available in the conversation,
not a fresh checkout of the live repository. Preserve any newer custom edits.
