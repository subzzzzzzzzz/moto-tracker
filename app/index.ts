// The background task must be defined at module load, before the app renders,
// so the OS can run it when the app is in the background.
import './src/tracking/task';

import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
