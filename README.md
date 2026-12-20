# Kurukshetra: Astra Duel

A browser archery game inspired by the Mahabharata, with local duels, AI battles, a four-stage campaign, a target trial and online P2P play.

## Play

Open index.html in a modern browser, keeping the assets directory beside it, or deploy the whole repository to Vercel. Starting a match requests fullscreen on supported browsers. The corner-expand icon beside zoom also enters or exits fullscreen. Landscape gives the battlefield more space. Touch devices start with calm effects; the Effects button can restore cinematic effects.

## Online rooms

Both players need the latest game and internet access.

1. Choose Online P2P.
2. Player 1 selects Create Room and shares the five-character room code.
3. Player 2 selects Join Room, enters that code and joins. The game starts automatically.

Keep the creator's room open. Online discovery uses the public PeerJS signaling service and loads the pinned PeerJS 1.5.5 client on demand. Connection help contains optional custom TURN relay settings for restrictive networks.

## Controls

- Drag and release: aim and shoot.
- A / D or Left / Right: move the chariot.
- Up / Down: adjust keyboard aim; [ / ]: adjust power; Enter: fire.
- 1–6: select an arrow or astra.
- S: shield. Space: trigger the mid-air ability.
- F: change camera view. M: mute. Escape: cancel aim or pause.

## Checks

The tests use Node.js with no package installation:

~~~sh
node audit/regression-tests.cjs
node audit/p2p-tests.cjs
node audit/short-room-tests.cjs
node audit/fullscreen-tests.cjs
node audit/performance-tests.cjs
~~~

Current result: 56 game, 25 P2P transport, 18 automatic-room, 8 fullscreen and 14 performance assertions pass (121 total). Tests use DOM, canvas and network doubles. Public signaling registration and the deployed mobile layout were separately checked; physical-phone FPS and complete device-to-device WebRTC remain unverified.

See P2P_FIX_REPORT.md for connection details and verification limits.

See PERFORMANCE_REPORT.md for the bottleneck review and rendering changes.
