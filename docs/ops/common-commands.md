# Common commands

Run from `C:\code\2048` in PowerShell.

## First time

```powershell
npm install
```

## Inner loop

| Task | Command |
| --- | --- |
| Dev server (hot reload) | `npm run dev` |
| Test on a phone on the same Wi-Fi | `npm run dev -- --host`, then open the Network address it prints |
| Run all tests once | `npm test` |
| Run tests on save | `npm run test:watch` |
| Type check and build to `dist/` | `npm run build` |
| Build, then serve the way Cloudflare will | `npm run preview`, then open http://localhost:8787 |

## Deploy

Pushing to `main` deploys. Cloudflare Workers Builds watches the repo and, on every push to `main`, runs `npm test && npm run build`, then `npx wrangler deploy`. A failing test stops the deploy. Check progress under the `game-2048` Worker's **Deployments** and **Builds** in the Cloudflare dashboard.

Work in progress goes on a branch, which pushes without deploying:

```powershell
git switch -c <branch>          # start a piece of work
git push -u github <branch>     # push as often as you like
git switch main
git merge <branch>
git push github main            # deploys
```

Manual deploy, if ever needed:

| Task | Command |
| --- | --- |
| Sign in to Cloudflare (once per machine) | `npx wrangler login` |
| Build and deploy to 2048.99credits.games | `npm run deploy` |
