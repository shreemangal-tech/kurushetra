# Five-character online rooms

The manual reply-code exchange has been replaced with automatic room lookup. Creating a room registers a five-character code with the public signaling service. Joining that code automatically establishes the connection and starts the game after the version handshake.

## Connect

1. Close and reopen the updated index.html on both devices. Both players choose Online P2P.
2. Player 1 chooses **Create Room** and shares the five-character code displayed on screen.
3. Player 2 chooses **Join Room**, enters those five characters, and presses **Join Room**. The game starts automatically.

There is no reply to send back and no second code to paste. The creator must keep the room open. Internet access is required.

## Implementation

Online room discovery now uses PeerJS 1.5.5 and its public signaling service. The pinned client loads only when online play is selected, with a second CDN fallback. Room IDs use a game-specific prefix; only the five-character part is shown. Collisions retry automatically. Incorrect codes, missing rooms, incompatible versions and full rooms display clear errors. Cancelling releases the room and prevents late callbacks from creating a new one.

The existing host-authoritative game protocol, snapshots, fragmentation, input validation, latency indicator, pause and rematches run over a raw, reliable PeerJS data connection. Guests retain their warrior choice. Default library ICE settings are preserved unless a custom TURN server is entered in Connection help. No account or private server credentials are required for the public room directory.

PeerJS documents how its [public signaling service](https://peerjs.com/server/cloud) brokers peers, and the [client API](https://peerjs.com/client/api/peer) describes custom IDs and connections. The implementation pins [PeerJS 1.5.5](https://github.com/peers/peerjs/tree/v1.5.5).

## Verification

- 18 automatic-room checks pass, including complete Create → Join → handshake → match startup using a mocked signaling registry and event-driven connection adapter.
- 25 transport/P2P checks pass.
- All 53 game regressions pass.
- **96 automated checks total.** JavaScript parsing, markup structure and unique element IDs also pass.
- A real TLS WebSocket check successfully registered and immediately released an isolated five-character room on the public PeerJS signaling service.

Tests: [short-room runner](audit/short-room-tests.cjs), [short-room results](audit/short-room-results.json), [transport tests](audit/p2p-tests.cjs), [game regressions](audit/regression-tests.cjs), and [service check](audit/verify-room-service.cjs).

The public service registration check is real. Full device-to-device WebRTC, browser rendering and every NAT/firewall condition have not been verified in this environment. The prior local-page browser restriction remains in place. Service availability and device internet/network permissions still affect online play; a custom relay remains available under Connection help.

Current index.html SHA-256: 0739da5144d7a8ae9188d46a3d0714680edca44a7ea395c27b97cefaba906147.
