---
name: deploy-web-dual
description: Deploy H5 / PWA web projects on this machine to both GitHub (public repo + GitHub Pages HTTPS via gh API) and the user's Tencent Cloud server (81.68.249.211 under /var/www/<slug>/ with Nginx). Use whenever the user asks to publish, upload, or deploy a web/H5/PWA project to GitHub, GitHub Pages, or their Tencent Cloud server.
---

# Dual Deploy: GitHub Pages + Tencent Cloud

Standard deployment workflow for the user's H5 / PWA projects on this macOS machine.

## Fixed Targets & Conventions

- **GitHub Account**: `Wayne529`
- **GitHub CLI Launcher**: `/Users/liuwei/.gemini/config/plugins/github/skills/github/scripts/gh`
- **GitHub Visibility**: Always create/set as **`--public`** when GitHub Pages is needed.
- **GitHub Pages URL**: `https://wayne529.github.io/<slug>/`
- **Tencent Cloud Server**: `root@81.68.249.211`
- **SSH Key**: `~/.ssh/id_rsa_deploy` (`ssh -i ~/.ssh/id_rsa_deploy -o BatchMode=yes`)
- **Server Web Root**: `/var/www/<slug>/`
- **Server Nginx Config**: `/etc/nginx/conf.d/tcgame.conf`
- **Server URL**: `http://81.68.249.211/<slug>/`

## Step 1: Sub-path Preparation (`/<slug>/`)

Because both GitHub Pages and Tencent Cloud serve under `/<slug>/`:

1. **Vite / React / Vue projects**:
   - Set `base: '/<slug>/'` in `vite.config.ts`.
   - Set PWA manifest `start_url: '/<slug>/'` and `scope: '/<slug>/'`.
   - Reference runtime static assets via `${import.meta.env.BASE_URL}...` (ensure `"vite/client"` is in `tsconfig.app.json` `"types"`).
   - Use relative icon links (`./favicon.svg`, `./apple-touch-icon.png`) in `index.html`.
   - Build with `npm run build`; deploy output is `dist/`.
2. **Pure static HTML projects (no build step)**:
   - Use relative paths (`./assets/...`) and deploy the project root directly (excluding `.git`, `.DS_Store`, etc.).

## Step 2: Deploy to Tencent Cloud (`81.68.249.211`)

1. Sync built files (replace `<build_dir>` with `dist/` for Vite apps or repo root for pure static):
   ```bash
   ssh -i ~/.ssh/id_rsa_deploy -o BatchMode=yes root@81.68.249.211 "mkdir -p /var/www/<slug>"
   rsync -avz --delete --exclude='.git' --exclude='.DS_Store' \
     -e "ssh -i ~/.ssh/id_rsa_deploy -o BatchMode=yes" \
     <build_dir>/ root@81.68.249.211:/var/www/<slug>/
   ssh -i ~/.ssh/id_rsa_deploy -o BatchMode=yes root@81.68.249.211 "chmod -R a+rX /var/www/<slug>"
   ```
2. If `location ^~ /<slug>/` is not yet in `/etc/nginx/conf.d/tcgame.conf`:
   - First back up `/etc/nginx/conf.d/tcgame.conf` to `/etc/nginx/conf.d/tcgame.conf.bak-<slug>-YYYYMMDD`.
   - Insert before the final closing `}`:
     ```nginx
     location = /<slug> {
         return 301 /<slug>/;
     }
     location ^~ /<slug>/ {
         alias /var/www/<slug>/;
         index index.html;
         try_files $uri $uri/ /<slug>/index.html;
         add_header Cache-Control "no-cache";
     }
     ```
   - Validate and reload: `nginx -t && systemctl reload nginx`.
   - Verify: `curl -sI http://127.0.0.1/<slug>/ | head -n 5` returns `HTTP/1.1 200 OK`.

## Step 3: Push to GitHub & Enable GitHub Pages

Plain `git push` on this machine may fail if macOS Keychain holds an expired token. Prefer the plugin `gh` launcher (`GH_TOKEN` from connected account `Wayne529`):

1. **Create public repo** (if new):
   ```bash
   /Users/liuwei/.gemini/config/plugins/github/skills/github/scripts/gh repo create <slug> --public --description "<desc>"
   ```
2. **Push source to `main`** via `gh api` Git Data API (Contents API to initialize `README.md` if empty, then `/git/blobs` → `/git/trees` → `/git/commits` → `PATCH /git/refs/heads/main`).
3. **Publish GitHub Pages**:
   - **Pure static repo**: enable Pages directly on `main` (`path: "/"`):
     ```bash
     /Users/liuwei/.gemini/config/plugins/github/skills/github/scripts/gh api -X POST repos/Wayne529/<slug>/pages -f source[branch]=main -f source[path]=/
     ```
   - **Vite / built repo**: upload `dist/` + empty `.nojekyll` to orphan/force-updated `gh-pages` branch via `gh api`, then enable Pages on `gh-pages` (`path: "/"`):
     ```bash
     /Users/liuwei/.gemini/config/plugins/github/skills/github/scripts/gh api -X POST repos/Wayne529/<slug>/pages -f source[branch]=gh-pages -f source[path]=/
     ```
4. **Verify**: Check `gh api repos/Wayne529/<slug>/pages` until `status` is `built`, and report both URLs:
   - GitHub Repo: `https://github.com/Wayne529/<slug>`
   - GitHub Pages (HTTPS / full PWA): `https://wayne529.github.io/<slug>/`
   - Tencent Cloud (fast China access): `http://81.68.249.211/<slug>/`
