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
| Serve the built files locally | `npx vite preview` |
