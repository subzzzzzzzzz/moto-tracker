# Deploying the Phase 0 server to a free host

The server is one Node process with in-memory state. Any host that runs Node and supports WebSockets works.
Checked locally: `npm run build` then `node dist/server.js` serves `/health`, passes the 24 tests and the 30-rider simulator.
Not checked: the Render blueprint and the Dockerfile have not been run on a host yet.

## Option A: Render (free web service), about 5 minutes

1. Push this repo to GitHub (done) and sign in at render.com with GitHub.
2. New, then Blueprint, pick `subzzzzzzzzz/moto-tracker` and the branch (`phase-0-server`, or `main` after merging). Render reads `render.yaml`.
3. Wait for the deploy. Open `https://<your-service>.onrender.com/health`; it should return `{"ok":true,"rides":0}`.
4. In the app, set the server URL to that address (join screen field, or `EXPO_PUBLIC_SERVER_URL` when starting the dev client).

Things to know about free tiers [Check current terms]:
- Free web services on Render sleep after a period without traffic, and the first request after that is slow. Open `/health` a minute before a ride starts, and watch whether a 2-hour ride with live sockets keeps it awake. If it sleeps mid-ride, that is a result for the Phase 0 report, not a bug in the app.
- All state is in memory: a restart or redeploy ends every ride. Fine for Phase 0; MongoDB comes in Phase 1.
- Free hosts change their limits often. If Render does not suit, the same `server/Dockerfile` runs on any container host, and an always-free VM (for example Oracle Cloud) keeps sockets awake but takes more setup.

## Option B: any container host

```bash
cd server
docker build -t moto-tracker-server .
docker run -p 3000:3000 moto-tracker-server
```

Set `PORT` if the host assigns one. The server reads `PORT` (default 3000).

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | 3000 | Listen port |
| `MAX_RIDES` | 20 | Cap on rides created through the open `/dev/rides` endpoint |

## Phase 0 security limits (do not leave this public long term)

- `/dev/rides` has no login and sockets trust the user id sent by the client. Use hard-to-guess ride IDs and take the service down when testing ends.
- Real auth (Google and phone OTP with tokens) is a Phase 1 item (PRD section 15).
