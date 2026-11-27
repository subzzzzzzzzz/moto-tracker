# App (React Native)

Not started. First steps (PRD section 19):

1. Create the React Native project with TypeScript and run it on one Android phone and one iPhone.
2. Connect to the server (`ride:join`, then `pos:update` every 3 to 10 s with a sequence number).
3. Show other riders on a MapLibre map.
4. Add background location with a foreground service on Android and Always permission on iOS; lock the screen and walk 20 minutes.

Open decision: Expo dev build or bare React Native. Pick the one whose background-location plugin keeps tracking alive with the screen off on both platforms.
