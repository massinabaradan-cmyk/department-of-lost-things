// A clock in a worker: pages in the background get no animation frames and slow timers, workers keep time.
let t = 0; onmessage = ({ data }) => { clearInterval(t); if (data) t = setInterval(() => postMessage(0), data); };
