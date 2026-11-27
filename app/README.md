# App (Expo, React Native, TypeScript)

Phase 0 test app: join a ride, share your position in the background, see the group on a map.
It needs a **development build**. Expo Go cannot do background location or MapLibre.

## What is in it

| File | Role |
| --- | --- |
| `index.ts` | Entry; imports the background task before the app renders |
| `App.tsx` | Join screen (server URL, ride ID, name, role) |
| `src/RideScreen.tsx` | Map, status strip (online, tracking, sent, queued), rider list with age, alert log |
| `src/rideClient.ts` | Socket.IO client: sequence numbers, offline queue, reconnect and re-join, heartbeat |
| `src/tracking/tracking.ts` | Permissions (foreground, then "Always") and start or stop of background updates |
| `src/tracking/task.ts` | Background task that forwards each location to the ride client |
| `src/riders.ts` | Map data, age text, stale colour (greys after 30 s) |
| `src/config.ts` | Server URL, map style, intervals |

## Checks that run without a phone

```bash
npm install
npm test            # ride client against the real server, map helpers
npm run typecheck
```

## Build and install on your phones

You need a free Expo account for cloud builds. Run these on your own computer.

```bash
npm install -g eas-cli
eas login
eas build --profile development --platform android   # gives an APK link; open it on the phone
eas build --profile development --platform ios        # needs a paid Apple Developer account to install on a real iPhone
```

Then set the server and start the dev client:

```bash
EXPO_PUBLIC_SERVER_URL=https://your-server.example.com npx expo start --dev-client
```

Notes:
- The server must be **https**. Android and iOS block plain http by default.
- Package versions were taken from the npm `latest` tag for Expo SDK 58 because Expo's own version API was not reachable when this was written. Run `npx expo-doctor` and `npx expo install --fix` once on your computer and commit any changes.
- The map style defaults to MapLibre's demo style, which is low detail and for testing only. Set `EXPO_PUBLIC_MAP_STYLE` to a real style URL (PRD section 9).
- Changing app.json plugins or native packages needs a new development build.

## Phase 0 field test

1. Phone A: Create test ride, then Join as lead. Phone B: Join the same ride ID.
2. Lock both screens and walk 20 minutes. Unlock and check the status strip: `sent` should keep rising and each rider's age should stay under a few seconds.
3. Turn on airplane mode for a minute, then off: `queued` rises and then drops to 0, and the other phone catches up.
4. Repeat on a 2-hour ride with 3 to 5 phones. Note battery drop per hour and any gaps.

## Not in Phase 0

Sign-in, invite links, route builder, navigation, break call, need-a-stop and SOS buttons, voice prompts, sub-groups.
