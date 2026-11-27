# Server

Node 22, Express, Socket.IO, TypeScript. State is in memory for Phase 0 (MongoDB comes in Phase 1, see PRD section 14).

## Files

| File | Role |
| --- | --- |
| `src/server.ts` | HTTP and Socket.IO wiring, 1-second position fan-out, 3-second alert tick |
| `src/rides.ts` | Ride store: join (30-rider cap), position rules (dedupe, ordering, impossible jumps, route progress) |
| `src/alerts.ts` | Pure alert rules and cooldowns |
| `src/alertEngine.ts` | Runs the rules and sends each alert only to the people who need it |
| `src/geo.ts` | Haversine and snapping a point to the route |
| `sim/simulate.ts` | 30-rider load and alert scenario |

## Socket events (Phase 0 subset of PRD section 15)

Client to server: `ride:join {rideId, userId, name?, role?}` (ack with snapshot), `pos:update`, `pos:bulk`, `heartbeat`.
Server to client: `pos:batch` (one per second), `alert:gap`, `alert:offroute`, `alert:quiet`, `alert:battery`.

Phase 0 has no real auth: the user id is trusted. JWT comes in Phase 1.
Rides are created through `POST /dev/rides {id, route, rules}`.
