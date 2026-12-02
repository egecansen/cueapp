// Background tasks and notification handlers must be registered before anything
// renders: the OS can start the app with no screen at all (arriving at a place,
// or a notification button pressed while the app is closed).
import './src/background';

import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
