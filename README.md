# Moto Tracker

Group motorcycle ride app: live map for up to 30 riders, one-tap break calls, and targeted alerts
(gap, off route, quiet rider, low battery, SOS). Android and iOS (React Native), Node and Socket.IO backend.

Working name. The product requirements live in the PRD (see `docs/README.md`).

## Layout

| Path | What |
| --- | --- |
| `server/` | Node, Express, TypeScript, Socket.IO backend and the 30-rider simulator |
| `app/` | React Native app (not started; see `app/README.md`) |
| `docs/` | Pointers to the PRD and decisions |

## Status: Phase 0 (spike)

Goal: prove that background tracking survives a locked screen on real phones, and that one small
server copes with 30 riders. Steps are in PRD section 19.

- [x] Server with one ride room, position ingest (sequence numbers, de-duplication, out-of-order safe)
- [x] Alert rules as tested pure functions (gap, quiet, off route, battery) with cooldowns and role-targeted delivery
- [x] 30-rider simulator
- [ ] React Native app on one Android phone and one iPhone
- [ ] Phone position on a second phone's map
- [ ] Background tracking with the screen locked (20 minutes, then a 2-hour ride with 3 to 5 phones)

## Run the server

```bash
cd server
npm install
npm test          # unit and integration tests
npm start         # listens on :3000 (PORT to change)
npm run sim       # in another terminal: 30 simulated riders for 40 s
```
