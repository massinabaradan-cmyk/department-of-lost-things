// Renders recipes away from the game's own thread. In: { name, i }. Out: the samples, or error.
import { render } from './synth.js';
import './bank/index.js';
onmessage = ({ data: { name, i } }) => { try { const r = render(name, i); postMessage({ name, i, ...r }, [r.data.buffer]); } catch (e) { postMessage({ name, i, error: String(e?.message ?? e) }); } };
postMessage({ ready: true });
