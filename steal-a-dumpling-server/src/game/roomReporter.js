// Tells Boxity which rooms this pod has and how many players are in them (every 2 s). Boxity's game
// page builds "Playing now" and "Open Rooms" from these reports: without it the page shows 0.
// Boxity hosting injects MATCHMAKER_REPORT_URL, BLOXITY_REPORT_TOKEN and BLOXITY_GAME_ID; locally
// they are missing and this does nothing.

import colyseus from 'colyseus';

const { matchMaker } = colyseus;
const EVERY_MS = 2000;

export function installRoomReporter() {
  const base = (process.env.MATCHMAKER_REPORT_URL || '').replace(/\/+$/, '');
  const token = process.env.BLOXITY_REPORT_TOKEN;
  const gameId = process.env.BLOXITY_GAME_ID;
  if (!base || !token || !gameId) {
    console.log('[rooms] reporter off (MATCHMAKER_REPORT_URL / BLOXITY_REPORT_TOKEN / BLOXITY_GAME_ID not set)');
    return;
  }
  const url = `${base}/${encodeURIComponent(gameId)}/rooms`;
  const podName = process.env.POD_NAME || process.env.HOSTNAME || 'local';
  let warned = false;

  const tick = async () => {
    try {
      const listings = await matchMaker.query({});
      const rooms = listings.map((r) => ({
        colyseusRoomId: r.roomId,
        name: r.name,
        clients: r.clients,
        maxClients: r.maxClients,
        locked: !!r.locked,
        private: !!r.private,
        started: !!r.metadata?.started,
        metadata: r.metadata || {},
      }));
      const players = rooms.reduce((n, r) => n + (r.clients || 0), 0);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ podName, players, rooms }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok && !warned) { warned = true; console.warn('[rooms] report refused:', res.status, await res.text()); }
      if (res.ok) warned = false;
    } catch (err) {
      if (!warned) { warned = true; console.warn('[rooms] report failed:', err.message); }
    }
  };
  tick();
  setInterval(tick, EVERY_MS).unref();
  console.log(`[rooms] reporting to ${url} as ${podName}`);
}
