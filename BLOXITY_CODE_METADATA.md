---
game: Steal a Dumpling
gameSlug: steal-a-dumpling
multiplayer: true
roomSize: 7            # one frame per player (PLOTS in shared/gameData.js), StartingPlaceRoom.maxClients
canDie: false          # a guard that catches you knocks you back and takes the pet you carry; you pop back at once (no death, no respawn button)
hasScore: true
leaderboards:          # declared by the client (bloxity.js) and the server (leaderboardReporter.js); the server submits
  - { id: cash_per_sec, label: "Most Cash/s", order: desc, mode: best, format: compact, reset: none }
  - { id: top_speed, label: "Top Speed", order: desc, mode: best, format: compact, reset: none }
  - { id: eggs_stolen, label: "Dumplings Stolen", order: desc, mode: sum, format: number, reset: weekly }
ads:
  screens: [lobby, gameplay]   # ads only while the game loads (lobby); none while playing (gameplay show: false)
  rewarded: none               # the developer wants ads only at loading time
deathScreen: not used (canDie: false)
saves: server-side profiles (MongoDB on Boxity hosting via MONGODB_URI, JSON files locally), every 3 s while playing, on leave and on shutdown
---

# Boxity integration notes

- SDK: `https://sdk.bloxity.io/v1/legion-sdk.min.js`, loaded by script tag before the game code (index.html).
- One module talks to the SDK: `steal-a-dumpling-client/src/bloxity/bloxity.js`; every Boxity URL comes from
  `src/bloxity/boxityEnv.js` (the told environment, prod fallback).
- Multiplayer: `src/net/connection.js` resolves through `Legion.SDK.net.resolveEndpoint` on every connect and never
  opens a socket to `<id>.host.bloxity.io`; `?roomId=` joins that room first.
- Server identity: `steal-a-dumpling-server/src/auth/legionAuth.js` verifies `Legion.SDK.auth.getToken()` with
  `{BLOXITY_API_URL}/v1/auth/game-token/verify`; only `user._id` is used as the account id. Guests are keyed by a
  secret guestKey kept in their browser; their progress moves into their account when they sign in (carriedFrom).
- Everything a player earns is in their server profile (cash, speed, pets, frame/treadmill level, trails,
  passes, potions, rebirths, snowflakes, index, guide steps, and what they carry / have in the machine when they leave).
