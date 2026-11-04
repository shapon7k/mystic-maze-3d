# Offline Co-op Multiplayer (plan, NOT implemented)

Goal: 2 players finish the story together over WiFi or a phone hotspot, no internet. Co-op only, no PvP.

## Rules
- Host runs the story; the guest joins a room and sees the same story (same cutscenes).
- In `control` sections both players steer their own character (own joystick + camera).
- Guest can only move (no attack / dodge / weapon). Host does the fighting and moves the story on.
- Guest uses a plain second skin and is a thin renderer: it never runs the beat runner itself.

## Design
- The app runs on `https://localhost` (capacitor.config.ts androidScheme 'https'), so the WebView cannot open `ws://` (mixed content).
  All sockets live in a native Kotlin Capacitor plugin: the host starts a server, the guest connects, JS only sends/receives messages through the plugin.
- Room code / QR = host IP + port (hotspot host is usually 192.168.43.1). Works on hotspot or the same WiFi.
- Host sends ~20 Hz snapshots: actor states (x, z, yaw, y, fall, visible, moving, weapon), camera pos/look, hour/time, prop visibility, UI events (dialogue, title, toast, objective, control on/off). Guest sends only its hero position/yaw.
- Guest camera: host camera during cutscenes; own orbit camera on its character in `control` sections.
- Needs: a second actor ('hero2') added by the director in multiplayer, collision with scene colliders on both sides.

## Known risks
- Only Android first (iOS needs its own plugin).
- Some hotspots/routers block client-to-client traffic (AP isolation).
- Needs real-device testing; expect a few rounds of fixes.
- Host phone is the server: weak host = lag for both. 2 players is realistic.

## Status
Not started (user chose to skip for now). The combat code (`src/story/Combat.ts`, `StoryDirector.beginBattle`) is already host-authoritative-friendly.
