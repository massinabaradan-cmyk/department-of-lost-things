// The one shared context. Systems hang themselves on it at boot (see main.js).
import { Events } from './events.js';
export const G = { events: new Events(), time: 0, dt: 0, level: null, xr: false, quality: 1 };
