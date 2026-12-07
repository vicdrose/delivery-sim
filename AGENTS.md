# AGENTS.md — SNACKRUN

Guide for AI agents working on this project. Read before making changes.

## What this is

SNACKRUN is a browser low-poly delivery driving simulator: drive a procedurally
generated city, accept food-delivery jobs, park, run inside on foot, collect and
deliver before the timer runs out. Money persists between sessions.

Bigger picture — the user's vision: the game is a **real-life simulator** built on
their own "Life Engine" resource-management design. Gig-work economy
(DoorDash-style, Uber later). The game loop as it exists today is essentially
**the finished game**; future work is *adding cells to a complete organism*, not
building phases of something bigger. Repeating the proven loop across new
vehicles and re-skinned cities, layering gas-style living systems on top, and
finally the destination: the user's own released songs as **playable rhythm-game
levels (animated music videos)**.

Do not over-scope. Every feature slots into the context below even though we
build them one at a time.

## Stack & commands

- Three.js (rendering), Tone.js (audio), Vue 3 (HUD/menus), Vite (bundle), ESM.
- `npm install`, `npm run dev`, `npm run build`, `npm run preview`.
- No automated test suite. Verify changes with a fresh `npm run build` and manual play.
- GitHub repo `vicdrose/delivery-sim`, branch `master`.
  Pushing to `master` auto-deploys to GitHub Pages
  (`https://vicdrose.github.io/delivery-sim/`) via `.github/workflows/deploy.yml`.
  Web builds are a PWA: `src/main.js` listens for `controllerchange` and reloads
  once when a new service worker takes control. The generated `registerSW.js` is
  only a plain registration, so without that handler an open tab keeps running
  cached JS from an older deploy (stray wheels can look like an unfixed bug).
- Desktop/Steam: `electron/main.cjs`, `electron/preload.cjs`,
  `electron/steam.cjs`, `electron-builder.yml`, `scripts/electron-build.cjs`,
  `scripts/steam-build.cjs`, and `steam/`. Commands are
  `npm run build:electron`, `npm run electron:start`, `npm run electron:build`,
  and `npm run steam:build`. The Electron renderer build sets
  `ELECTRON_BUILD=1` so `vite.config.js` skips PWA generation. Steam upload is
  still a deliberate SteamCMD/SteamPipe step; GitHub Pages pushes never update
  the Steam depot. Full instructions live in `steam/README.md`.

### Dev server (Windows)

Bind to `127.0.0.1:5173` with `--strictPort`. Plain `Start-Process npm` fails
(npm is a `.cmd` shim). Use:

```
Start-Process cmd.exe /c "npx vite --host 127.0.0.1 --port 5173 --strictPort"
```

## Hard rules

1. **No comments in source files.** Never. If an explanation is needed, put it in
   the README.
2. **No special characters in audio filenames.** `#`, `(`, `)`, apostrophes, etc.
   break Vite's `import.meta.glob` and fail the build (`[UNRESOLVED_IMPORT]`).
   Rename files to safe ASCII (`#2.mp3` -> `2.mp3`). If a build fails on imports,
   suspect filenames first.
3. **Keep the current play untouched.** The player loves the game as it is right
   now. Changes must not regress existing feel. No major rewrites without asking.
4. Always end with a green build.
5. **Always deploy.** After a green build, commit and push to `master`
   immediately; do not wait to be asked. Pushing to `master` auto-deploys
   GitHub Pages.

## Codebase map

Full architecture in `README.md` (`src/` tree). Key files:

- `electron/main.cjs` — Electron main process: registers the local
  `app://snackrun/` protocol over `dist/`, creates the game window, grants
  microphone permission only to the game origin, opens external links in the
  system browser, and serves the Spotify loopback callback on
  `127.0.0.1:43879`. `electron/preload.cjs` exposes the `window.snackrun` bridge;
  `electron/steam.cjs` lazily initializes `steamworks.js` when present.
- `scripts/electron-build.cjs` — Electron renderer build + electron-builder
  Windows `dir` package. `scripts/steam-build.cjs` — copies the package to
  `steam/depot/`, writes generated SteamPipe VDFs, and zips the depot.
- `steam/` — upload/submission/store docs and VDF examples. `steam/depot/`,
  `steam/generated/`, and `steam/output/` are build artifacts and gitignored.
- `src/config.js` — all tunables (city size, physics, camera, day cycle, economy).
- `src/game/Game.js` — composition root (renderer, modes, environment sync).
- `src/game/modes/DeliveryMode.js` — the playable mode wiring everything.
- `src/ui/store.js` — reactive HUD state singleton; UI state (incl. persisted
  toggles) lives here, imported as module-level `ui` (never `this.ui`).
- `src/delivery/DeliveryStateMachine.js` — explicit FSM for the delivery flow.
- `src/progression/Progression.js` — localStorage profile (bank, day, stats).
- `src/sleep/SleepSystem.js` — sleepiness meter, sleep spot resolution (home / van),
  the fade-sleep-wake sequence, and the dream roll (`sleep:dream` bus seam).
- `src/sleep/SleepBlur.js` — sleepiness post-process driven by `blurIntensityFor()`.
  Only active while `ui.screen === 'playing'`. Renders the scene straight to the
  default framebuffer, copies it to a display-space `DataTexture` via
  `copyFramebufferToTexture`, blurs it in two half-res separable passes, and draws a
  fullscreen composite (sharp/blur mix + radial smear + desaturation + vignette) over
  the top. Copying the already-tone-mapped screen is deliberate: a plain render-target
  path skips tone mapping and clears `scene.background` in linear space, which
  over-brightens the sky once the composite tone-maps it. `Game.render()` always goes
  through here; below the onset it short-circuits to a plain render.
- `src/audio/AudioSystem.js` + `src/audio/MusicManager.js` — Tone.js engine.
- `src/audio/FoleySystem.js` — ambient sound (currently waves only).
- `src/audio/tracks/{title,pause,radio,infinite-ep}` — folder-driven music, picked
  up automatically on reload/build. Radio = in-game looping playlist (~88 tracks;
  a few have been dropped). `infinite-ep/` holds the user's three EP tracks,
  named `01 COBB.wav`, `02 I Dont Waste My Time.wav` and `03 Tension.wav` so the
  HUD shows clean names and filename order is the play order. The apostrophe is
  intentionally left out of track 02 because of the filename rule above.
- `src/radio/RadioSystem.js` — station selection (DEFAULT / INFINITE EP / AUX,
  with AUX switching between SPOTIFY and SOUNDCLOUD), persistence
  (`snackrun_radio_station`, `snackrun_aux_source`), vehicle enter/exit and
  pause/resume transitions, debounced playback requests. `src/radio/providers/`
  holds the provider seam: `LocalStationProvider` wraps `MusicManager`,
  `SpotifyProvider` uses Spotify Web API + PKCE to control the user's active
  Spotify Connect device; `SoundCloudProvider` drives the official embedded
  player widget.
- `src/world/NPCTraffic.js` — NPC car traffic (re-enabled; uses lane-offset
  collision, grid-bound turns).
- `src/ui/components/TouchControls.vue` — mobile analog stick + contextual
  action / pause buttons and push-to-talk MIC button, bottom-left. The action
  button becomes **RUN** (hold to sprint) whenever no interaction, offer or exit
  action is available.
- `src/ui/components/FuelGauge.vue` — gas + vehicle-health + sleepiness meters in the HUD.
- `src/rhythm/index.js` — stub seam where the rhythm mode will plug in.
- `src/net/settings.js` — persisted driver name, relay URL, voice and mic prefs.
- `src/net/client.js` — WebSocket relay client: room create/join, presence,
  reconnect with backoff, and voice-signal forwarding.
- `src/net/Multiplayer.js` — room lifecycle, local state publishing at 15 Hz,
  voice proximity (8 closest within 75 m), HUD state, level guard.
- `src/net/RemotePlayers.js` — remote avatar/vehicle visuals, interpolation,
  name tags, mic dots, minimap blips.
- `src/net/VoiceChat.js` — WebRTC mesh with perfect negotiation, PTT gating and
  distance-based gain. Remote streams play through one hidden `<audio>` element
  per peer (`playsInline`, volume by distance) rather than a Web Audio graph, and
  playback is retried on gestures and presence ticks.
- `server/index.js` — standalone `ws` relay (rooms, presence ticks, voice
  signaling, `/health`); `render.yaml` deploys it to Render.
- `src/levels/index.js` — the level registry (`LEVELS`, `getLevel`, `levelList`).
  Every level owns its own `grid` (`zoneOf` + `gridN`), `seed`, `gasSpots`,
  optional `storageBlock`, `spawn`, and the `vehicles` it spawns.
- `src/city/gridMath.js` — `gridMetrics(grid)` returns the derived street
  arithmetic (`P`, `T`, `H`, `lineCoord`, `blockCenter`, ...). Anything that needs
  to know how big the city is must go through this, never module-level constants.
- `src/city/StorageFacility.js` — drive-in storage block (gated aisle, roll-door
  units, vehicle slots). Only built when a level sets `storageBlock`.

Current behavior worth remembering (all landed and stable):

- **Title flow** = the first screen is an attract screen: the spinning city
  backdrop, the **SNACKRUN** logo sitting just above the "drive · dash · deliver ·
  repeat" tagline, which is centered on the top third line of the screen (same
  tight 8px gap), and a hard-blinking **TAP / PRESS TO START** centered on the
  bottom third line (one second on, one second off, no fade). Tapping / pressing
  any key opens a modal with the three level picks, **START SHIFT**, **MULTIPLAYER**
  and the controls list; multiplayer has its own modal in place of that menu. Back
  returns to the attract screen. The attract prompt's letters are stroked in red
  but the button itself never takes the red `.menu-focus` box outline. **START
  SHIFT** opens a final difficulty modal
  before `ui:start`: **CASUAL** or **NORMAL**, persisted in `snackrun_difficulty`.
  Casual hides the gear / vehicle-health meter (`FuelGauge.vue`), disables driving
  wear, collision damage, breakdowns and smoke (`Vehicle.maintenanceEnabled =
  false`, applied in `Game._applyDifficulty()` on boot, level change and run start),
  and removes pump repairs entirely (`DeliveryMode` pump prompt/action and the G
  shortcut). Normal keeps the existing maintenance loop unchanged.
- **Shift** = hold B (gamepad) / N (keyboard), or the small **B** touch button
  that is always on screen, for 1.5s to toggle on/off. The touch button works on
  foot and while driving, clearing its held state on pause / screen changes. Game
  **starts with shift ON**. Flash = "SHIFT STARTED"; ending shows "Shift ended."
  toast; when off, banner reads "HOLD B TO BEGIN SHIFT". B also maps to decline.
- **RT = gas** when driving and **sprint on foot**; LT = brake, and holding it
  past halfway reverses once the car is stopped. Left stick / W,A,S,D move and
  steer.
- **Controllers**: `src/input/InputManager.js` accepts any browser-exposed pad,
  not just `mapping: "standard"` Xbox ones. It picks the pad with the most
  activity (so multiple connected pads don't fight), and for non-standard pads
  it also reads triggers off resting axes (single-ended or one combined axis),
  accepts digital trigger buttons that report `value: 0`, and falls back to the
  D-pad when there is no stick. Trigger axes are detected once per pad and their
  rest values are frozen, so moving the right stick or pressing LT partway can
  never turn into a phantom brake; trigger values below 12% read as zero, and a
  reconnect clears the cached profile. On standard pads only axes past the four
  stick axes are considered triggers, so the right stick is never brake/throttle.
  The title screen prints the detected pad name (`ui.padName`) — if nothing shows
  there, the browser is not exposing the pad at all, which no game code can fix.
  The right stick (`rightStickX/Y`, axes 2/3) drives an additive camera look
  offset in `CameraRig` whenever the R3 volume overlay is closed. Camera X is
  inverted before it reaches `CameraRig`, and both look speeds are 3x the
  original values (yaw 4.5 rad/s, pitch 3.3 rad/s); raw axes still feed R3
  volume. Like the Rocket League replay camera, the offset is clamped to
  `stickLookYawLimit` (1.4 rad / ~80 deg) and `stickLookPitchLimit` (0.7 rad /
  ~40 deg) so it cannot spin forever. In SNAP BACK mode (default) the offset
  decays smoothly to zero once the stick is neutral; in FREE mode it holds at
  the clamped angle. This offset never changes driving/walking input,
  `orbitYaw`, mode transitions or `snapBehind()` behavior; mode changes clear it.
- **Settings** = pause menu is a nine-page stack (`ui.pauseMenu` =
  `main` | `levels` | `settings` | `ui` | `sound` | `freestyle` | `songs` | `spotify` | `soundcloud`):
  level picker, sound, UI, traffic, per-song radio on/off + volume, and
  **RESET GAME DATA** (wipes every `snackrun*` localStorage key except the four
  Spotify keys — client ID, token, PKCE verifier and state — then rebuilds the
  profile; `Game.resetAllData()`). The SOUND page holds master mute, the overall
  radio volume (0-200%) and links to Freestyle King, Spotify and SoundCloud;
  Song Choice gives every track its own 0-200% volume. Both persist in
  `snackrun_radio_volume` / `snackrun_song_volumes`. The FREESTYLE KING page sets
  AUTO WRAP (250-5000ms in 250ms steps, default 1000ms), persisted in
  `snackrun_freestyle_auto_wrap`. The UI page holds TOUCH CONTROLS and UI SIZE.
  The settings hub also has RIGHT STICK CAMERA: SNAP BACK (default) or FREE,
  persisted in `snackrun_camera_snap_back`; RESET GAME DATA returns it to SNAP BACK.
- **Menu navigation** = title and pause menus are gamepad-driven from
  `Game._updateMenuInput()`, which turns the InputManager's menu edges into
  `ui:menu-*` bus events. `Screens.vue` highlights the focused button/input
  (`.menu-focus`), cycles with D-pad or arrow keys, activates with A/Enter, goes
  back with B/N, and nudges focused range inputs with D-pad left/right. Initial
  focus prefers the primary button (START SHIFT, CREATE ROOM, RESUME).
- **Radio volume on the controller** = R3 toggles a radio-volume slider overlay;
  rotating the right stick clockwise raises it, counterclockwise lowers it (a full
  turn spans 0-200%). The slider stays open until R3 is pressed again; while it is
  open the right stick is dedicated to volume and camera look is suppressed. The Web
  Audio gain stage is what allows values above 100% (`MusicManager`), and each song's
  volume multiplies on top of the global radio volume. While SPOTIFY is the active
  station, the same setting is mapped to Spotify's device volume (0-100%) and sent
  through `PUT /me/player/volume`, debounced and coalesced so dragging the slider
  does not spam the Web API. Devices that reject remote volume changes are ignored
  without disturbing playback status. When AUX is set to SPOTIFY the slider sets
  the device volume; when AUX is set to SOUNDCLOUD it sets the embedded widget's
  volume (0-100%).
- **Radio stations** = hold LB / R (~0.22s) to open the selector; D-pad Up/Down
  or arrow keys change station, release closes. On AUX, D-pad Left/Right or the
  arrow keys switch the aux source between Spotify and SoundCloud. Y on the
  gamepad, P on the keyboard, or the selector's POWER button toggles playback
  (Y is suppressed as vehicle enter/exit while the selector is held). X on the
  gamepad, H on the keyboard, or the selector's SHUFFLE button toggles SoundCloud
  shuffle (H/X are suppressed as horn/interact while the selector is held). A
  short tap still skips to the next track. `RadioSystem` persists the station in
  `snackrun_radio_station` and the aux source in `snackrun_aux_source`; entering
  a vehicle resumes it, exiting pauses it, and re-entering resumes mid-song.
  Station changes are debounced to avoid duplicate playback requests. DEFAULT uses
  `tracks/radio/`; INFINITE EP plays the three tracks in `tracks/infinite-ep/`
  in filename order (01 COBB, 02 I Dont Waste My Time, 03 Tension); AUX is the aux
  input: SPOTIFY controls the user's active Spotify Connect device through
  `SpotifyProvider`, SOUNDCLOUD plays a public SoundCloud profile, playlist or
  track through `SoundCloudProvider`, which embeds the official player iframe and
  drives it with the Widget API. The station cycle order is DEFAULT → INFINITE EP
  → AUX. The HUD widget shows station, the AUX source chip, track/artist when
  available, and a status such as PLAYING, STANDBY, NO TRACKS, NO ACTIVE DEVICE,
  PREMIUM REQUIRED, SET CLIENT ID, or SET LINK. On shuffled SoundCloud the track
  line is prefixed with `↻`.
- **Freestyle King / Auto Beats** = hold LB / R and press B / keyboard B to toggle
  a separate radio mode; it works on foot or in a vehicle. `FreestyleKingProvider`
  mirrors the Freestyle King website's `rollBeatShuffler()`: it keeps the site's
  257-beat generated list in `src/radio/freestyleBeats.js`, picks a random beat,
  and plays it from `https://freestylekingapp.com/wp-content/themes/thrive-nouveau/audios//`
  through an HTML audio element until `ended`, then picks another random beat.
  A short LB/R tap while the mode is active calls `freestyle.next()` and skips to
  another random beat without toggling the mode. The HUD keeps RADIO and shows FK
  in the red station slot with the beat name below it; the selector title is
  FREESTYLE KING. Shuffle is always on. The auto-rap word controller mirrors the
  site's Rap-tab word buttons with snapshots of the adjective (1,115), verb (330),
  emotion (444) and compound-word (846) banks in
  `src/radio/freestyleWords.js`; while LB/R is held in Freestyle King, D-pad/arrow
  Up rolls an adjective, Down a verb, Left an emotion and Right a compound word.
  The selected word is centered in the popup and repeated in the top-right HUD
  under the beat title; activating the mode starts with a random compound word.
  Releasing LB/R while the mode is active calls `RadioSystem.showFreestyleWord()`,
  which sets `ui.radio.freestyle.wordVisible` and reveals `FreestyleWordOverlay.vue`:
  a fixed, centered white word with a 2px black outline and a short fade/scale
  in/out. It tracks auto wrap and word rolls live, hides on mode deactivation,
  run start, reset, or Astro Beats activation, and is suppressed while paused,
  sleeping, on foot (the beat pauses when you exit the car), or off the playing
  screen; re-entering the car brings it back. The font size is half the original
  (4vw, clamped 20-70px). `Game._updateRadio()` owns the release trigger;
  `RadioSystem` owns the visibility flag so every exit path clears it.
  Auto wrap is always on: while the mode is active the current bank rolls a new
  random word every AUTO WRAP interval (default 1s), and any D-pad/arrow word
  command picks that bank and restarts the timer. Game pause freezes the timer;
  resume restarts it. Normal radio/external playback is paused while this mode
  is active; exiting Freestyle King restores the previous station when in a
  vehicle. Leaving the vehicle pauses the beat just like the normal radio, and
  re-entering resumes the same beat. B is suppressed
  as offer decline while LB is held so the combo has no side effect.
- **Astro Beats cards** = hold LB / R and press A / keyboard E to open a second
  popup mode in the same radio selector. It uses the public Astro Beats card
  images and data from `https://vicdrose.github.io/astrobeats/`, mirrored in
  `src/radio/astroBeatsCards.js` (body, sign, house and crystal decks plus the
  shared card back). The first press draws a shuffled four-card spread face-down;
  the next press flips it face-up, the next flips back and redraws all four cards,
  and subsequent presses alternate reveal / shuffle-reveal. The spread copies
  the Astro Beats app's sizing: the three standard cards use the app's `150x220`
  proportions and the crystal card `150x260`, then each card's `aspect-ratio` is
  refined from its image's natural dimensions on load, so cards have different
  heights, are vertically centered in the row, and show the whole image with no
  letterbox bars. Clicking or tapping a revealed card opens a per-card zoom modal: a clone animates from that card's
  real screen rect to the center at 2.5x while a black scrim eases from 0 to 60%
  opacity. The modal has FLIP (toggles only the zoomed card's face) and CLOSE
  (reverses the animation); clicking the scrim also closes. `RadioStationOverlay.vue`
  owns this as local UI state and resets the zoom when the selector, spread or
  level changes. LB + B switches to Freestyle King, and Y / P or the popup CLOSE
  button just closes the cards.
  Astro Beats is an overlay, not a station: `RadioSystem` keeps the current local
  station, Freestyle King beat or external player running and shows its real
  status / track in the HUD and popup. Only the popup's station, power, shuffle and
  track-skip commands are suppressed while the cards are open; R3 volume still
  works. Vehicle exit and re-entry still pause / resume the underlying station,
  and game pause / resume does too. A / E is suppressed as an interact action
  while LB / R is held so the combo has no side effect.
- **SoundCloud shuffle** = ON by default (`snackrun_soundcloud_shuffle`). On READY
  the provider pulls the widget's full track list with `getSounds` and walks a
  Fisher-Yates bag, `skip(index)`-ing through every track once before reshuffling;
  the last track starts a fresh pass so the playlist never stops. `previous`
  walks a small history in shuffle mode. With shuffle off, next/previous follow
  playlist order and `FINISH` wraps the last track back to index 0. During the
  shuffle FINISH gap the provider mutes the widget before jumping so the
  widget's automatic next-track does not bleed through. The selector shows the
  SHUFFLE button, playlist position (`4 / 23`), and the settings SoundCloud page
  has the same toggle.
- **SoundCloud** = official Widget API (`w.soundcloud.com/player/api.js`) in a
  hidden offscreen iframe, no OAuth and no backend. Every player starts with
  Soulection Radio Sessions built in
  (`https://soundcloud.com/soulection/sets/soulection-radio-sessions`); Pause →
  Settings → Sound → SoundCloud stores a replacement in `snackrun_soundcloud_url`, and
  RESTORE BUILT-IN removes it and returns to the default. The built-in station
  does not preload the widget script; a saved custom link does. Pick AUX in the
  selector and switch the source with Left/Right. Play/pause, next/previous and
  the radio volume slider drive the widget; leaving the vehicle pauses it. It
  cannot control the SoundCloud Android app or an already-open soundcloud.com tab,
  and private tracks or `on.soundcloud.com` short links may fail (`LINK FAILED`).
- **Spotify** = Web API + PKCE from the browser, no backend and no native wrapper.
  Pause → Settings → Sound → Spotify stores the client ID (`snackrun_spotify_client_id`),
  token (`snackrun_spotify_token`), PKCE verifier/state, and shows the exact
  redirect URI. Scopes are `user-read-playback-state
  user-modify-playback-state user-read-currently-playing`. Playback control needs
  Premium and an already-active Spotify app/device; the game cannot launch Spotify.
  `SpotifyProvider.reset()` keeps the stored credentials, and RESET GAME DATA
  preserves the four Spotify keys, so Spotify survives a reset; DISCONNECT SPOTIFY
  is the explicit clear.
  This is the only implementation testable without the Android SDK. A future native
  App Remote provider can plug into the same seam.
- **HUD size is resolution-relative**, not fixed pixels. Every HUD length in
  `src/style.css` is `calc(N * var(--u))`, where `--u` is `--ui` × 1px. `--ui`
  is set by `applyUiScale()` in `src/ui/store.js` on load and on
  resize/orientationchange (`App.vue`). Auto value: desktop/landscape
  `clamp(min(vw/1920, vh/1080) * 0.6, 0.45, 1.2)`, portrait
  `clamp(vw/1080 * 0.6, 0.45, 1.2)`, touch/mobile
  `clamp(min(vw, vh)/430, 0.8, 1.1)`. The settings page cycles
  `[auto, 1, 0.85, 0.7, 0.55, 0.45, 0.35]`, persisted in `snackrun_uiscale`;
  `RESET GAME DATA` returns it to auto. The minimap is deliberately smaller than
  the rest (`180u` landscape, `150u` portrait), and the speedo / fuel gauge /
  toast offsets are keyed to that width (`216u` / `370u` / `216u`). Menus and
  overlays stay at fixed px on purpose, as do the touch controls.
- **Touch controls** auto-enable on coarse-pointer/UA detection but are
  forceable from settings; override persisted in `snackrun_mobile`. Key hints
  render as empty strings on mobile (`_keyHint` in `DeliveryMode.js`). On foot
  or inside with nothing to interact with, the round action button reads **RUN**
  and holding it sprints; it switches back to the contextual action (ACCEPT,
  EXIT, GET IN, etc.) as soon as one is available. While driving it reads
  **HORN** once `ui.vehicleMoving` is true (same 1.6 m/s cutoff as enter/exit)
  and **EXIT** when stopped. The horn press is held through `ui.hornHeld`, which
  `InputManager._mergeTouch()` merges into `state.horn`; a press with `ui.offer`
  pending also sets `acceptPressed`, so the horn and offer acceptance happen on
  the same tap. A stopped press only sets `enterExitPressed` and does not accept
  the offer. `ui.shiftHeld` comes from the always-on **B** button and feeds the
  same 1.5s shift toggle as gamepad B / keyboard N.
- **Fuel & partial refuel** = 40-unit tank at `$0.85` per unit (`$34` empty to
  full). The pump never refuses a fill because the bank is short of a full tank:
  it spends up to the player's whole bank and adds the matching share of a tank.
  The pump prompt quotes the exact charge and tank percentage, e.g.
  `Refuel $20.00 (59%)`; the toast reports the amount added and the remaining
  full-tank cost. With no cash it reads `Refuel — no cash`.
- **Vehicle health** (`CONFIG.vehicle.healthMax` 100) is the second gas-style
  meter, gear icon above the gas. Wears while driving (`driveWearPerSec`), takes
  collision damage scaled by impact speed, and **caps top speed at 12% once
  broken** (limp to a pump). Repairs at a gas station on foot at the pump: `G`
  repairs, or `E` does when the tank is already full, priced at
  `repairCostPerUnit` ($42 per point of missing health). The pump prompt shows the
  exact bill (`[G] Repair $420.00`) and an unaffordable repair toast states the
  amount needed. Persisted in `snackrun_health`; wear rate was cut 30x after
  day-12 breakdowns proved too fast.
- **Gas station store & caffeine** = every `category: 'gas'` POI in 1-1, 1-2 and
  1-3 is enterable. The pump service stays outside at a derived pump point a bit
  further out from the store door; the door itself registers `Enter Gas & Go`, so
  the closer of door / pump wins without losing refuel or G repair. `InteriorManager`
  swaps the shared room's restaurant props for a left-wall fridge row plus a
  front-door cash register when the POI is gas, and rebuilds the interior collision
  layer to match. The fridge interaction sells a **Yerba Mate Can** for `$3`
  (`CONFIG.gas.caffeineCost`) and calls `SleepSystem.drinkCaffeine()` to subtract 40
  (`caffeineSleepReduction`). Only two cans are allowed before sleep; the used count
  persists in `snackrun_caffeine_count`, resets in `_wake()` on actual sleep
  completion (not meditation), and also clears in `SleepSystem.reset()` for RESET
  GAME DATA. The fridge prompt reports the remaining allowance. The gas interior also
  has two double-sided snack dividers running across the store (chips / candy,
  reversed on the second; the door-side one pulled back for walking room) and a glass
  hot-food case by the register with hot dogs and pizza. They have collision so
  the player cannot walk through them, but are visual-only set dressing for the
  future hunger meter: no prompts, purchases, prices or hunger state yet. Hot food is
  intended to cost more and fill more than snacks; tune those numbers when hunger
  actually lands.
- **Sleepiness & sleep** is the third gas-style meter (moon row under fuel and
  health). It rises with time, extra while walking / sprinting / driving, warns at
  80%, caps at 100, and persists in `snackrun_sleepiness`. Each level has one sleep
  spot: 1-1 uses the `home` POI nearest `city.spawn` (a pulsing `Zzz` doorstep
  marker), 1-2 uses the rear of the van and follows it as it moves.
  Sleep is **time-based, not a day skip**: 100% = 8 in-game hours (`hoursAtFull`),
  scaled by the meter (60% = 4 hr 48 min). The lapse animation compresses that into
  roughly `lapseSecondsPerHour` (1.1s) per in-game hour, min `minLapseSeconds`;
  `DayNightCycle.advanceHours()` moves clock + sky while the day cycle stays paused.
  Tiredness drains to 0 and you wake at the resulting clock time, possibly the same
  day. Midnight during sleep still emits `day:ended`, so `progression.endDay()` and
  the today-stats reset happen naturally. The view tilts up to the sky
  (`SleepSystem.updateCamera`) and the HUD fades out for the sequence.
  **Below `minSleep` (85%) you cannot sleep** — the spot offers meditation instead,
  so you can meditate down from e.g. 65% to 30% instead of sleeping: the world runs at
  normal speed and 1 point of tiredness drops every `meditateTickSeconds` (10s); stand
  with E, Esc, or the STAND UP button. At 0 the
  spot prompt disappears entirely. **While a delivery is active the sleep prompt is
  hidden** (sleeping would stall the countdown) although meditation is still allowed;
  `SleepSystem.begin()` also refuses as a safety net. Each sleep is 40% dream: a
  placeholder overlay for the first `dreamSeconds` of the lapse plus a `sleep:dream`
  bus event carrying `{ location, kind, hours, day, clock }` — the seam for future
  dream mini-games; no rewards or mechanics exist yet.
  A **sleepiness blur** post-process ramps in over the 3D view only (HUD/menus stay
  sharp): barely visible at 85% sleepiness, clear at 90%, strong at 95%, very visible
  at 100%. It is a Gaussian blur + radial smear + desaturation + vignette composited
  over the scene from `src/sleep/SleepBlur.js`, tuned by `CONFIG.sleep.blurOnset` /
  `blurFull` / `blurFadeRate`, and only runs while playing. It eases back out as
  tiredness drops (sleep or meditation), so it is a nudge to go sleep it off, not a
  block on play.
  At `criticalAt` (100%) a pulsing **YOU REALLY NEED SLEEP** HUD banner shows the
  distance to the sleep spot (`ui.needSleep`). At `CONFIG.gas.criticalFrac` (5%) or
  less the matching **YOU REALLY NEED GAS** banner shows the distance to the nearest
  gas POI (`ui.needGas`). `src/ui/components/CriticalNeedBanner.vue` renders both at
  once if needed. Distance is measured from the active reference position (vehicle
  when driving, player on foot) in `DeliveryMode._updateHud()`; the banners are
  distance-only — no arrow and no AHEAD/RIGHT/LEFT/BEHIND wording. Banners clear when
  the need is handled; the HUD hides them on the title screen and during the sleep fade.
  The earlier low-fuel toast (25%) and running-on-empty toast (80%) are unchanged.
- **NPC traffic**: ON by default in every level and mode; the pause-menu toggle
  "TRAFFIC (BETA)" remains as a debug override and persists in localStorage
  `snackrun_traffic`. Kept for debugging collisions: traffic uses lane-offset
  positions, wheels use body-rotation angle, and cars are forced to turn at grid
  edges (no driving onto the beach). Its bodies, cabins, wheels and white rims are
  four separate root-level `InstancedMesh` objects holding world-space matrices,
  so `NPCTraffic.destroy()` must remove and dispose all four on level change;
  leaving the wheel/rim meshes behind strands them in the street with no car.
- **Out of gas** = no forward *and* no reverse; braking still decelerates while
  rolling.
- **Cars** (NPC + parked) have four wheels with white rims.
- **Doors** are pushed 0.05 outward from walls to fix z-fighting.
- **Levels**: title screen has a level picker; the pause menu has a LEVELS page
  (`ui.pauseMenu` = `main` | `levels` | `settings` | `sound` | `songs`). Picking a level
  calls `Game.loadLevel(id)`, which tears down the city, clears the `city`
  collision layer, and rebuilds scenery / traffic / minimap / fleet. **1-1 must
  stay byte-identical** — its generator hash is
  `37f6a53545122e02f6eb6123c33a75ad8ec9bd26b4843eecbef815005d89135d`
  (61 POIs, 126 colliders, 36 blocks, 62596 verts, half 180). Re-run that check
  after touching `CityGenerator.js` or the 1-1 level definition.
- **Three levels**: 1-1 "SHIFT START" (gridN 6, 360x360, car only), 1-2 "THE
  MOVE" (gridN 12, 708x708, four corner gas stations, campus top-middle), and
  1-3 "EXPANSION" (gridN 18, 1056x1056 desert, seeded/randomized zones, four
  shuffled corner gas stations, two gym stores, a 12-block campus district, and
  a drive-in storage facility on the south edge holding the van and bike). All
  are unlocked in `DEFAULT_PROFILE.unlocks.levels` for debug, and old saves merge
  new default levels on load. 1-3 uses `biome: 'desert'` (sand city/ground/minimap
  palettes, sandy sky tint, mesas/cactuses/desert trees outside the perimeter).
  Both 1-2 and 1-3 use `sleepSpot: 'van'` (the `Zzz` marker follows the van
  anywhere, so the player can sleep in it wherever parked). 1-3 also has two gym
  stores; every gym lot gets a cyan rounded-square safe-sleep outline while the
  van is the active vehicle and the player is driving it, and the storage lot
  gets the same outline only from 6 AM–9 PM (`CONFIG.storage.openHour` /
  `closeHour`). Safe zones are visual-only: no programmed benefit, disturbance
  RNG, danger change, or storage access gating yet. The gym lot never stores the
  fleet. The gym is a first-party POI/store archetype; its door uses the existing
  interior flow with gym-specific labels. 1-1 and 1-2 generator hashes are
  unchanged by the expansion.
- **The van** (1-2 and 1-3) is the mobile-studio/creative asset. It is a real
  `Vehicle` built from `VEHICLE_PROFILES.van` (bigger, slower, 56L tank, 140 HP,
  own `snackrun_van_fuel` / `snackrun_van_health` keys, boxy mesh) and it **cannot
  take deliveries** (`deliveries: false`). The car is the only delivery vehicle.
  No offers spawn while the van is the active vehicle, the objective reads
  "THE VAN IS NOT FOR DELIVERIES", and the beacon/minimap still point at the car.
  In both 1-2 and 1-3 its rear is the level's sleep spot (the `Zzz` marker moves
  with it). In 1-3 it starts in the storage facility's open bay, then works as a
  bed anywhere the player parks.
  **The van's creative workflow is deliberately TBD** — do not invent a rhythm
  mode; that is roadmap item #10.
- **The bike** (1-2 and 1-3) is a delivery-capable `VEHICLE_PROFILES.bike` with
  its own `snackrun_bike_fuel` / `snackrun_bike_health`, a 12-unit tank and an 18
  m/s (~40 mph) top speed. Its mesh has a front basket: collected food rides there
  (`Vehicle.setFoodBag`) instead of in the player's hands, which are hidden while
  riding. `_buildBikeMesh` builds frame/tank/seat/fork/bars/basket and two wheels.
  Riding uses a single near-first-person camera mode `'bike'`
  (`CONFIG.camera.bike*`: 0.85 m behind the bike center, 2.1 m high, looking 10 m
  ahead) so the bike's own handlebars and basket read in the lower screen as part
  of the same world view — there is no camera-attached overlay. `Player.setRiding()`
  / `syncRiding()` still pose the arms-forward, legs-bent, leaning rider for other
  players. Camera and engine normalize speed by `veh.profile.maxSpeed`. Riding tires
  you out fast: `SleepSystem.update()` adds `CONFIG.sleep.bikeDriveExtra` (0.28)
  instead of the car's `driveExtra` (0.02) while throttling the bike, so the moon
  meter climbs about 2.6x faster than in the car. The bike is parked against the
  back wall of the van's open bay (`storage.bikeSlot`) and can take and complete
  deliveries, so a broken car does not end income.
- **Vehicle switching** happens on foot: walk up to the *other* vehicle and press
  the action key ("Drive the Van", "Drive the Bike"). Each non-active vehicle
  registers a live interaction item at its own position (`_registerVehicleItems`).
  `Game.vehicle` is a getter over `Game.vehicles[Game.activeVehicleId]` — always
  read `g.vehicle`, never cache it. `_bindVehicleCallbacks` rebinds crash/skid
  audio on every switch, not just at mode entry.
- **Storage facility** is a gated drive-in block: 8 roll-door units facing a
  20m aisle that exits through a single gate on the street side. It is used in
  1-2 and 1-3: the van is backed into the west-front unit with its nose facing
  the aisle (so it can pull straight out), the bike shares that open bay against
  the back wall, and the car is parked at the curb outside the gate; the player
  starts on foot at the gate (`spawn.kind: 'storage'`). 1-3 places this block at
  `storageBlock: { col: 8, row: 17, vanUnit: 'west-front' }`; the gym lot never
  holds the fleet. `buildStorageFacility()` returns `safeZone` bounds for the
  gated lot, used only by the cyan visual marker while storage is open.
- **Multiplayer is presence-only co-presence.** Title → MULTIPLAYER creates or
  joins a five-character room (32 cap) on a separate Node `ws` relay
  (`server/index.js`, `render.yaml`). Everyone loads the host's level, but each
  player keeps their own deliveries, money, fuel, health, sleep, radio and
  progression; remotes are visual only (no collision, no shared car). Clients
  publish position/heading/speed/mode/vehicle/mic at 15 Hz; remote avatars and
  cars interpolate, carry name tags and green minimap blips, and hide when
  inside/sleeping. Push-to-talk is V, gamepad Select/Back (button 8), or the
  mobile MIC button; WebRTC voice meshes only the 8 closest drivers within 75 m
  (full volume inside 20 m). The HUD names the nearest driver when nobody is in
  range and distinguishes `VOICE CONNECTING…` from `VOICE UNREACHABLE`; the
  pause-menu room summary shows `TURN READY` or `STUN ONLY`.
  `VITE_MULTIPLAYER_URL` overrides the default relay
  (`ws://<host>:2567` locally, `wss://snackrun-multiplayer.onrender.com` in
  production); the panel SERVER field persists to `snackrun_mp_server`. Joining
  a room switches levels (bypassing the normal in-room level guard), leaving
  while host destroys an empty room, and dropped connections reconnect while the
  room survives. No accounts, friends, chat or shared activities yet.

## Design language — the systems family

Every living resource is a **"gas-style" HUD meter**: depletes over time and via
specific actions, refilled by spending/finding things. All live in the main-game
HUD (not tied to car vs. on-foot). The state of a well-being e.g. thirst/hunger:
water-bottle emoji + meter, burger emoji + meter, run down like fuel.

- **Gas** — vehicle fuel (already in game).
- **Vehicle health** — the gear icon above the gas. **The core lesson of the
  game**: it is the biggest money sink and the penalty for bad driving.
  Crashes deduct heavily (roughly 20 crashes ≈ $2,000 mechanic bill). Repair
  costs money; the mechanic may scam you or refuse you. Without vehicle health
  you cannot make money. **First pass has landed** (meter, collision damage,
  wear, limp mode, paid repairs at the pump) — scam/refusal flavor and the
  remaining money-sink pressure are still open.
- **Fitness / Sleep / Hunger / Thirst** — the same meter family, next systems.
  **Sleep has landed** (meter, home/van sleep spots, time-based sleep, meditation,
  dream roll seam, visual-only cyan van safe zones at gym and storage lots).
  Fitness and hunger/thirst are still open; gym is roadmap #9.

Other pillars:

- **Vehicles are assets, not upgrades.** Bike -> car -> van -> SUV -> bus.
  Van = newer + sleepable + travel to next city. A broken car forces you down to
  the bike for gigs — the bike's first pass has landed (1-2 storage bay, own
  meters, front basket, 40 mph, delivery-capable, close riding camera). Chapters
  unlock by *having the right asset*, not a cash number. Buying a second vehicle
  means parking spaces + storage units (monthly billing every 30 days, like rent).
- **Rent / parking / storage** are billed monthly on a 30-day cycle.
- **Reputation is lightweight.** Driver reputation is barely a system. Social
  reputation is a *natural byproduct* of talking to random NPCs doing their own
  things — don't build a separate reputation system.
- **Cities are copies of the current map, re-skinned** (island, desert, lake,
  middle-of-nowhere). Invented stand-in cities inspired by real places
  (e.g. "Santa Monica-style", "Atlanta-style"); never real city names.
- **National park travel**: between-cities travel (Phoenix <-> Colorado is the
  natural case) is a **car cutscene** — drive to a travel point, confirm
  "ready to travel?", watch a scenic driving cutscene with optional stops that
  host small mini-games (malls, strip malls).
- **Multi-floor deliveries**: some drop-offs require easy parkour — elevator /
  stairs up multiple floors to the door.
- **Night hazards**: sooner or later (health meter vs. money-based robbery —
  decision still open). **Police** to be added (enforcement family with parking
  tickets). **Gym** and **Study** (coffee shop / college campus) locations.

## The music / rhythm destination

- Rhythm levels = the user's **released songs**, chosen from whatever is most
  popular on their social media. Levels are effectively **animated music videos
  with lore**.
- Tone parity: some songs are serious, some are deliberately goofy. Gameplay and
  cutscene lore must match each song's tone.
- Unlock pattern: in-world venues you can trigger to play levels (Pokémon-gym
  style, gating progress), **plus a dedicated menu to replay any unlocked
  level** freely.
- Replays need plot justification so lore stays coherent (e.g. a killed rabid dog
  shouldn't be killable again).

## Build roadmap (feature queue)

In this order. Start at #2 when the user says go (#1 is done, #3/#4 have had
their first pass land as the level-select + 1-2 / van / storage facility — see
"Current behavior" above — but the *systems* half is still open).

1. ~~**Vehicle maintenance (gear / vehicle health)**~~ — **shipped** (meter,
   damage, wear, limp mode, paid repairs). Scam/refusal flavor still open.
2. **Rent**
3. **Secondary vehicles** — **first pass landed** as the 1-2 van (drivable, own
   fuel/health, switch on foot) and the 1-2 bike (rideable, front basket, own
   meters, delivery-capable, close camera + rider animation). Still open:
   buying/owning more than one and the van's creative workflow.
4. **Storage unit** — **first pass landed** as the 1-2 drive-in facility (a place
   to keep vehicles, with a time-gated visual-only van safe-sleep zone in 1-2/1-3).
   Still open: monthly storage billing, per-unit assignment, and real 9 PM closing
   / 6 AM opening access gating.
5. **Parking rentals**
6. **Parking tickets**
7. **Night hazards** (health meter or money-based robbery — decision needed)
8. **Police**
9. **Gym** — first-pass location landed in 1-3 as a first-party store archetype
   with a van-friendly parking lot, enterable interior, and a visual-only cyan
   van safe-sleep zone around every gym lot. Fitness meter and workout mechanics
   are still open; the safe zone's future benefit is avoiding a planned random
   window-knock / complaint wake event.
10. **Study** (coffee shop / college campus) — first-pass location landed in 1-3
    as a seeded campus district. Study mechanics are still open.

Loose / later: hunger + thirst meters (with fitness + sleep — the gas interiors
already have visual-only snack dividers and a hot-food case waiting for them),
multiplayer friends/accounts, roommates, volleyball mini-game, malls,
multi-floor deliveries, more cities, national-park travel cutscenes, then the
rhythm mode.

Multiplayer co-presence has a first pass landed already (rooms, 32-player
presence, remote avatars/cars, minimap blips, 8-peer proximity PTT voice,
reconnect, Render relay). Friends, accounts, text chat and shared mini-games
remain later work.

Track feature work against this file: when a feature ships or its context changes,
update the roadmap here so the next session inherits accurate context.

## Phases

`milestone-1` (git tag) marks the finished single-city delivery loop — the game
as it played before levels existed: one 360x360 city, one car, deliveries, gas,
vehicle health, NPC traffic, audio, touch controls. That is the baseline. **Treat
it as the shipped game, not a prototype**; do not rework it.

**Phase 2** (current) is everything on top of that baseline: the level registry,
level select, 1-2 "THE MOVE", 1-3 "EXPANSION", the van, the bike, and the storage
facility. `milestone-2` marks the current shipped build: that phase-2 first pass,
presence-only multiplayer, Freestyle King / Auto Beats with word banks and auto
wrap, and the right-stick camera with SNAP BACK / FREE settings. The remaining
phase-2 systems work continues from this baseline.