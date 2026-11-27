# Moto Tracker

Group motorcycle ride app: live map for up to 30 riders, one-tap break calls, and targeted alerts
(gap, off route, quiet rider, low battery, SOS). Android and iOS (React Native), Node and Socket.IO backend.

Working name. The product requirements live in the PRD (see `docs/README.md`).

## Layout

| Path | What |
| --- | --- |
| `server/` | Node, Express, TypeScript, Socket.IO backend and the 30-rider simulator |
| `app/` | Expo React Native test app: join, background tracking, live map (see `app/README.md`) |
| `docs/` | Pointers to the PRD and decisions |

## Status: Phase 0 (spike)

Goal: prove that background tracking survives a locked screen on real phones, and that one small
server copes with 30 riders. Steps are in PRD section 19.

- [x] Server with one ride room, position ingest (sequence numbers, de-duplication, out-of-order safe)
- [x] Alert rules as tested pure functions (gap, quiet, off route, battery) with cooldowns and role-targeted delivery
- [x] 30-rider simulator
- [x] Expo React Native app: join, background tracking task, offline queue, live map, rider list, alert log (builds and tests pass; not yet run on a phone)
- [ ] App running on one Android phone and one iPhone
- [ ] Phone position on a second phone's map
- [ ] Server deployed to a free host (config and steps ready: `render.yaml`, `server/Dockerfile`, `docs/DEPLOY.md`)
- [ ] Background tracking with the screen locked (20 minutes, then a 2-hour ride with 3 to 5 phones)

## Run the server

```bash
cd server
npm install
npm test          # unit and integration tests
npm start         # dev run, listens on :3000 (PORT to change)
npm run build && npm run start:prod   # production run
npm run sim       # in another terminal: 30 simulated riders for 40 s
```
