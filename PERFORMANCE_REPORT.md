# Performance review

Checked the supplied bottleneck list against the current source. Most rendering costs were still present. The claim that physics accepted unlimited frame time was outdated: update already bounded elapsed time and used a fixed simulation step.

## Changes

| Reported issue | Result |
| --- | --- |
| Live HUD and modal backdrop blur | Removed all seven blur filters. |
| Terrain clipping, gradients and road strokes every frame | Terrain is baked into a bounded offscreen raster. Rebuilds follow seed, crater geometry, texture readiness, resize or camera coverage changes. Crater glow fading does not rebuild geometry. |
| Unbatched flagstones | Batched into two paths inside the cached road. |
| Stuck-arrow shadow blur | Removed both blur passes. |
| Blood mist, projectile ground lights and fire-zone gradients | Replaced with reusable soft image stamps. |
| Screen vignette and blood-flash gradients | Created on resize; blood flash now applies DPR correctly. |
| Radar offsetHeight read during render | Uses the dock height already measured on resize. |
| Menu and paused-screen painting | Canvas painting limited to four frames per second. Room maintenance continues. Hidden documents skip simulation and rendering. |
| High mobile canvas pixel count | Touch and calm modes cap DPR at 1; cinematic desktop caps at 1.5. Sustained costly rendering reduces resolution further without cancelling aim or moving the camera. |
| Calm mode still expensive | Calm is the default on touch devices, lowers ambient ember work and skips nine material gradient allocations per warrior. Saved effects choices remain respected. |
| Inline images block HTML and invalidate artwork cache | Extracted JPEG/WebP binaries into assets/. Keep that directory when hosting or copying the game. |
| Frame stalls | Main loop additionally caps each elapsed step at 50 ms; existing fixed-step physics remains. |

Animated warrior and weapon gradients still exist in cinematic mode. Not every gradient is a performance defect; their actual cost depends on the browser and device. The cached terrain decorations now remain still.

## Verification

121 automated assertions pass: 56 game, 25 P2P, 18 rooms, 8 fullscreen and 14 performance checks. New checks exercise terrain invalidation, cache size bounds, hidden tabs, idle painting, radar layout access, DPR policy and preserving a drag during resolution changes.

Instrumented 120 warmed-up render calls using the canvas double at the same default arena state:

| Canvas commands | Before | After, cinematic |
| --- | ---: | ---: |
| clip | 120 | 0 |
| gradient creation | 4,440 | 3,720 |
| stroke | 30,480 | 14,400 |

These are command counts, not a device FPS measurement. The double does not decode artwork or model GPU costs. HTML dropped from roughly 600 KB to roughly 340 KB; artwork is now fetched and cached independently. A physical Android performance trace is still needed to quantify FPS improvements.
