<template>
  <div v-if="ui.screen === 'title'" data-menu-root class="overlay title-screen" :class="{ 'title-gate': titleStep === 'gate' }" @click="titleStep === 'gate' && openTitleMenu()">
    <div v-if="titleStep === 'gate'" class="title-gate-hero">
      <div class="title-lockup">
        <h1 class="game-title">SNACK<span>RUN</span></h1>
        <p class="tagline">drive · dash · deliver · repeat</p>
      </div>
    </div>

    <div v-if="titleStep === 'gate'" class="press-start-wrap">
      <button class="press-start" @click.stop="openTitleMenu()">TAP / PRESS TO START</button>
    </div>

    <div v-if="titleStep === 'menu' && !ui.multiplayer.panelOpen" class="title-modal" @click.stop>
      <div class="title-inner title-modal-card">
        <p class="title-modal-label">SELECT LEVEL</p>
        <div class="level-picker">
          <button
            v-for="lv in ui.levels"
            :key="lv.id"
            class="btn level-chip"
            :class="{ 'level-active': lv.id === ui.levelId }"
            :disabled="!lv.unlocked"
            @click="pickLevel(lv.id)"
          >
            <span class="level-code">{{ lv.id }}</span>
            <span class="level-name">{{ lv.name }}</span>
          </button>
        </div>
        <button class="btn primary big" @click="start">START SHIFT</button>
        <button class="btn ghost" @click="openMultiplayer">MULTIPLAYER</button>
        <div class="controls-panel">
          <div v-for="row in controls" :key="row[0]" class="ctrl-row">
            <kbd>{{ row[0] }}</kbd><span>{{ row[1] }}</span>
          </div>
          <div v-if="padConnected" class="pad-note">Gamepad: {{ padName || 'detected' }}</div>
        </div>
        <button class="btn ghost" @click="closeTitleMenu">BACK</button>
      </div>
    </div>

    <div v-else-if="titleStep === 'menu' && ui.multiplayer.panelOpen" class="title-modal" @click.stop>
      <div class="title-inner mp-panel title-modal-card">
        <h2 class="mp-title">MULTIPLAYER</h2>
        <p class="mp-sub">Same city. Your own shift. Proximity voice.</p>

        <div v-if="!ui.multiplayer.inRoom" class="mp-body">
          <label class="mp-field">
            <span>DRIVER NAME</span>
            <input v-model="ui.multiplayer.name" class="mp-input" type="text" maxlength="16" spellcheck="false" autocomplete="off" />
          </label>

          <button class="btn primary" :disabled="ui.multiplayer.busy" @click="createRoom">
            {{ ui.multiplayer.busy ? 'CONNECTING…' : 'CREATE ROOM' }}
          </button>

          <div class="mp-join-row">
            <input
              v-model="ui.multiplayer.joinCode"
              class="mp-input mp-code"
              type="text"
              maxlength="5"
              placeholder="ROOM CODE"
              spellcheck="false"
              autocomplete="off"
              @keyup.enter="joinRoom"
            />
            <button class="btn ghost" :disabled="ui.multiplayer.busy" @click="joinRoom">JOIN</button>
          </div>

          <label class="mp-field">
            <span>SERVER</span>
            <input v-model="ui.multiplayer.serverUrl" class="mp-input mp-server" type="text" spellcheck="false" autocomplete="off" />
          </label>

          <div class="mp-voice-row">
            <button class="btn ghost" @click="toggleVoice">VOICE: {{ ui.multiplayer.voiceEnabled ? 'ON' : 'OFF' }}</button>
            <button v-if="ui.multiplayer.voiceEnabled" class="btn ghost" @click="toggleMic">
              MIC: {{ ui.multiplayer.micMuted ? 'MUTED' : 'PUSH TO TALK' }}
            </button>
          </div>

          <p v-if="ui.multiplayer.message" class="mp-note">{{ ui.multiplayer.message }}</p>
          <p v-if="ui.multiplayer.error" class="mp-error">{{ ui.multiplayer.error }}</p>

          <p class="mp-help">
            Up to 32 drivers share a city. Hold V or gamepad Select / Back to talk.
            Voice connects to the 8 closest drivers near you.
          </p>
        </div>

        <div v-else class="mp-body">
          <div class="mp-room-code">ROOM {{ ui.multiplayer.roomCode }}</div>
          <p class="mp-note">Return to the pause menu to manage the room.</p>
        </div>

        <button class="btn ghost" @click="closeMultiplayer">BACK</button>
      </div>
    </div>

    <div v-else-if="titleStep === 'difficulty'" class="title-modal" @click.stop>
      <div class="title-inner title-modal-card difficulty-card">
        <p class="title-modal-label">SELECT DIFFICULTY</p>
        <button class="btn primary difficulty-btn" :class="{ 'difficulty-active': ui.difficulty === 'casual' }" @click="confirmDifficulty('casual')">
          <span class="difficulty-name">CASUAL</span>
          <span class="difficulty-desc">No vehicle maintenance. Just drive and deliver.</span>
        </button>
        <button class="btn ghost difficulty-btn" :class="{ 'difficulty-active': ui.difficulty === 'normal' }" @click="confirmDifficulty('normal')">
          <span class="difficulty-name">NORMAL</span>
          <span class="difficulty-desc">Vehicle damage and repairs are on.</span>
        </button>
        <button class="btn ghost" @click="titleStep = 'menu'">BACK</button>
      </div>
    </div>
  </div>

  <div v-if="ui.screen === 'playing' && ui.paused" data-menu-root class="overlay pause-screen">
    <div v-if="ui.pauseMenu === 'main'" class="pause-card">
      <h2>PAUSED</h2>
      <button class="btn primary" @click="resume">RESUME</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'levels'">LEVELS</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'settings'">SETTINGS</button>
      <button v-if="ui.multiplayer.inRoom" class="btn ghost" @click="ui.pauseMenu = 'multiplayer'">
        ROOM {{ ui.multiplayer.roomCode }}
      </button>
      <div class="controls-panel small">
        <div v-for="row in controls" :key="row[0]" class="ctrl-row">
          <kbd>{{ row[0] }}</kbd><span>{{ row[1] }}</span>
        </div>
      </div>
    </div>

    <div v-else-if="ui.pauseMenu === 'settings'" class="pause-card">
      <h2>SETTINGS</h2>
      <button class="btn ghost" @click="ui.pauseMenu = 'songs'">SONG CHOICE</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'sound'">SOUND</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'ui'">UI</button>
      <button class="btn ghost" @click="handleToggleTraffic">TRAFFIC (BETA): {{ ui.trafficEnabled ? 'ON' : 'OFF' }}</button>
      <button class="btn ghost" @click="toggleCameraSnapBack">
        RIGHT STICK CAMERA: {{ ui.cameraSnapBack ? 'SNAP BACK' : 'FREE' }}
      </button>
      <button class="btn danger" @click="handleReset">{{ resetArmed ? 'CONFIRM RESET?' : 'RESET GAME DATA' }}</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'main'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'ui'" class="pause-card">
      <h2>UI</h2>
      <button class="btn ghost" @click="handleToggleMobile">TOUCH CONTROLS: {{ ui.mobileOverride === null ? (detectedMobile ? 'AUTO (ON)' : 'AUTO (OFF)') : (ui.mobileOverride ? 'ON' : 'OFF') }}</button>
      <button class="btn ghost" @click="handleUiScale">{{ uiScaleLabel() }}</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'settings'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'sound'" class="pause-card sound-card">
      <h2>SOUND</h2>
      <button class="btn ghost" @click="toggleMute">{{ ui.muted ? 'MASTER SOUND: OFF' : 'MASTER SOUND: ON' }}</button>
      <div class="volume-setting">
        <div class="volume-setting-head">
          <span>RADIO VOLUME</span>
          <span class="volume-setting-value">{{ radioVolumePct }}%</span>
        </div>
        <input
          class="volume-range"
          type="range"
          min="0"
          max="200"
          step="5"
          aria-label="Radio volume"
          :value="radioVolumePct"
          @input="onRadioVolume"
        />
        <div class="volume-scale"><span>0%</span><span>100%</span><span>200%</span></div>
      </div>
      <p class="volume-note">R3 in game opens the radio volume slider. Rotate the right stick clockwise to raise it, counterclockwise to lower it. When AUX is set to SPOTIFY, this also sets Spotify's volume (0-100%).</p>
      <button class="btn ghost" @click="ui.pauseMenu = 'freestyle'">FREESTYLE KING</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'spotify'">SPOTIFY</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'soundcloud'">SOUNDCLOUD</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'settings'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'freestyle'" class="pause-card sound-card">
      <h2>FREESTYLE KING</h2>
      <div class="volume-setting">
        <div class="volume-setting-head">
          <span>AUTO WRAP</span>
          <span class="volume-setting-value">{{ autoWrapLabel }}</span>
        </div>
        <input
          class="volume-range"
          type="range"
          min="250"
          max="5000"
          step="250"
          aria-label="Freestyle King auto wrap interval"
          :value="ui.radio.freestyle.autoWrapMs"
          @input="onAutoWrap"
        />
        <div class="volume-scale"><span>0.25s</span><span>2.5s</span><span>5s</span></div>
      </div>
      <p class="volume-note">Auto wrap rolls a new random word from the current bank on this interval. Holding LB and pressing Up, Down, Left or Right picks a bank and restarts the timer.</p>
      <button class="btn ghost" @click="ui.pauseMenu = 'sound'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'spotify'" class="pause-card spotify-card">
      <h2>SPOTIFY</h2>
      <div class="spotify-status" :class="ui.radio.spotify.connected ? 'ok' : 'idle'">
        <span class="spotify-dot"></span>
        <span>{{ ui.radio.spotify.connected ? 'CONNECTED' : 'NOT CONNECTED' }}</span>
        <span v-if="ui.radio.spotify.deviceName" class="spotify-device">{{ ui.radio.spotify.deviceName }}</span>
      </div>
      <p class="spotify-note">
        SNACKRUN controls the Spotify app already running on your phone. Spotify keeps
        playing its own audio. Playback control needs Spotify Premium and an active device.
      </p>
      <label class="spotify-field">
        <span>CLIENT ID</span>
        <input
          class="spotify-input"
          type="text"
          spellcheck="false"
          autocomplete="off"
          placeholder="Paste your Spotify app client ID"
          :value="ui.radio.spotify.clientId"
          @input="onClientId"
        />
      </label>
      <div class="spotify-redirect">
        <span class="spotify-redirect-label">REDIRECT URI</span>
        <code>{{ ui.radio.spotify.redirectUri }}</code>
        <button class="btn ghost tiny" @click="copyRedirect">COPY</button>
      </div>
      <p v-if="ui.radio.spotify.error" class="spotify-error">{{ ui.radio.spotify.error }}</p>
      <button class="btn primary" @click="connectSpotify">
        {{ ui.radio.spotify.connected ? 'RECONNECT SPOTIFY' : 'CONNECT SPOTIFY' }}
      </button>
      <button v-if="ui.radio.spotify.connected" class="btn danger" @click="disconnectSpotify">
        DISCONNECT SPOTIFY
      </button>
      <div class="spotify-steps">
        <div>1. Create an app at developer.spotify.com/dashboard</div>
        <div>2. Add the redirect URI above to that app</div>
        <div>3. Paste the client ID here and connect</div>
        <div>4. Open Spotify on the phone, then pick AUX and switch to SPOTIFY in game</div>
      </div>
      <button class="btn ghost" @click="ui.pauseMenu = 'sound'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'soundcloud'" class="pause-card spotify-card">
      <h2>SOUNDCLOUD</h2>
      <div class="spotify-status" :class="ui.radio.soundcloud.configured ? 'ok' : 'idle'">
        <span class="spotify-dot"></span>
        <span>{{ ui.radio.soundcloud.label }}</span>
        <span v-if="ui.radio.soundcloud.builtIn" class="spotify-device">BUILT-IN</span>
        <span v-if="ui.radio.soundcloud.artist" class="spotify-device">{{ ui.radio.soundcloud.artist }}</span>
      </div>
      <p class="spotify-note">
        Soulection Radio Sessions is built in, so every player starts with a SoundCloud
        station. Paste any public profile, playlist or track link below to replace it.
        SNACKRUN plays SoundCloud inside the game through the official player and cannot
        take over a soundcloud.com tab that is already open.
      </p>
      <label class="spotify-field">
        <span>PROFILE OR PLAYLIST LINK</span>
        <input
          v-model="soundCloudDraft"
          class="spotify-input"
          type="text"
          spellcheck="false"
          autocomplete="off"
          placeholder="https://soundcloud.com/you/sets/your-playlist"
        />
      </label>
      <p v-if="ui.radio.soundcloud.error" class="spotify-error">{{ ui.radio.soundcloud.error }}</p>
      <button class="btn primary" @click="loadSoundCloud">LOAD SOUNDCLOUD</button>
      <button v-if="!ui.radio.soundcloud.builtIn" class="btn ghost" @click="clearSoundCloud">
        RESTORE BUILT-IN STATION
      </button>
      <button
        v-if="ui.radio.soundcloud.configured"
        class="btn"
        :class="ui.radio.shuffle ? 'primary' : 'ghost'"
        @click="toggleShuffle"
      >
        SHUFFLE {{ ui.radio.shuffle ? 'ON' : 'OFF' }}
      </button>
      <p v-if="ui.radio.soundcloud.trackCount" class="spotify-note">
        Loaded {{ ui.radio.soundcloud.trackCount }} tracks. Shuffle keeps the playlist
        going in a new random order each pass.
      </p>
      <div class="spotify-steps">
        <div>1. Soulection Radio Sessions is already loaded for every player</div>
        <div>2. Paste another public link above and press LOAD SOUNDCLOUD to replace it</div>
        <div>3. In game, hold R / LB, pick AUX, then press ← / → for SOUNDCLOUD</div>
        <div>4. X on a controller or H on the keyboard toggles shuffle in the radio menu</div>
        <div>5. Private tracks and on.soundcloud.com short links may not load</div>
      </div>
      <button class="btn ghost" @click="ui.pauseMenu = 'sound'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'songs'" class="pause-card songs-card">
      <h2>SONG CHOICE</h2>
      <p v-if="!ui.radio.hasTracks" class="songs-empty">No radio songs loaded.<br>Drop music files into src/audio/tracks/radio/</p>
      <div v-else class="song-list">
        <div
          v-for="t in ui.radio.tracks"
          :key="t.name"
          class="song-row"
          :class="{ 'song-off': !t.enabled }"
        >
          <button class="song-toggle" @click="toggleSong(t)">
            <span class="song-name">{{ t.name }}</span>
            <span class="song-state" :class="t.enabled ? 'on' : 'off'">{{ t.enabled ? 'ON' : 'OFF' }}</span>
          </button>
          <div class="song-volume">
            <input
              class="volume-range song-range"
              type="range"
              min="0"
              max="200"
              step="5"
              :aria-label="'Volume for ' + t.name"
              :value="songVolumePct(t)"
              @input="onSongVolume(t, $event)"
            />
            <span class="song-volume-value">{{ songVolumePct(t) }}%</span>
          </div>
        </div>
      </div>
      <button class="btn ghost" @click="ui.pauseMenu = 'settings'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'levels'" class="pause-card">
      <h2>LEVELS</h2>
      <button
        v-for="lv in ui.levels"
        :key="lv.id"
        class="btn ghost level-chip"
        :class="{ 'level-active': lv.id === ui.levelId }"
        :disabled="!lv.unlocked"
        @click="pickLevel(lv.id)"
      >
        <span class="level-code">{{ lv.id }}</span>
        <span class="level-name">{{ lv.name }}</span>
      </button>
      <button class="btn ghost" @click="ui.pauseMenu = 'main'">BACK</button>
    </div>

    <div v-else-if="ui.pauseMenu === 'multiplayer'" class="pause-card">
      <h2>MULTIPLAYER</h2>
      <div class="mp-room-code">ROOM {{ ui.multiplayer.roomCode }}</div>
      <div class="mp-roster">
        <div v-for="p in ui.multiplayer.players" :key="p.id" class="mp-roster-row">
          <span class="mp-roster-name">{{ p.name }}</span>
          <span class="mp-roster-tag">{{ p.host ? 'HOST' : p.id === ui.multiplayer.localId ? 'YOU' : '' }}</span>
        </div>
      </div>
      <p class="mp-help">{{ ui.multiplayer.players.length }} / {{ ui.multiplayer.max }} drivers · {{ ui.multiplayer.nearby }} nearby · voice {{ ui.multiplayer.voiceConnected }}/{{ ui.multiplayer.voicePeers }}</p>
      <p class="mp-help">{{ ui.multiplayer.voiceTurn ? 'TURN READY' : 'STUN ONLY' }} · {{ ui.multiplayer.nearest === null ? 'NO DRIVERS YET' : Math.round(ui.multiplayer.nearest) + 'm TO NEAREST' }}</p>
      <button class="btn ghost" @click="toggleVoice">VOICE: {{ ui.multiplayer.voiceEnabled ? 'ON' : 'OFF' }}</button>
      <button v-if="ui.multiplayer.voiceEnabled" class="btn ghost" @click="toggleMic">
        MIC: {{ ui.multiplayer.micMuted ? 'MUTED' : 'PUSH TO TALK' }}
      </button>
      <p class="mp-help">Hold V or gamepad Select / Back to talk. Voice reaches the 8 closest drivers.</p>
      <button class="btn danger" @click="leaveRoom">LEAVE ROOM</button>
      <button class="btn ghost" @click="ui.pauseMenu = 'main'">BACK</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { ui, toggleTraffic, toggleCameraSnapBack, setMobile, detectMobile, cycleUiScale, uiScaleLabel, toast, setDifficulty } from '../store.js';
import { bus } from '../../core/bus.js';
import { CONFIG } from '../../config.js';

const controls = CONFIG.controlsHelp;
const padConnected = computed(() => ui.padConnected);
const padName = computed(() => ui.padName);
const radioVolumePct = computed(() => Math.round((ui.radio.volume ?? 1) * 100));
const autoWrapLabel = computed(
  () => `${((ui.radio.freestyle?.autoWrapMs ?? 1000) / 1000).toFixed(2).replace(/0$/, '')}s`
);
const detectedMobile = detectMobile();
const soundCloudDraft = ref(ui.radio.soundcloud.url || '');
const titleStep = ref('gate');

const menuKey = computed(() =>
  ui.screen === 'title'
    ? `title:${titleStep.value}:${ui.multiplayer.panelOpen ? 'mp' : 'main'}`
    : `pause:${ui.paused ? ui.pauseMenu : 'none'}`
);
const focusIndex = ref(0);
let menuOff = [];

function menuElements() {
  return Array.from(
    document.querySelectorAll(
      '[data-menu-root] button:not([disabled]), [data-menu-root] input:not([disabled])'
    )
  );
}

function applyMenuFocus() {
  if (ui.screen === 'title' && titleStep.value === 'gate') return;
  const els = menuElements();
  if (!els.length) return;
  focusIndex.value = Math.max(0, Math.min(focusIndex.value, els.length - 1));
  for (const el of els) el.classList.remove('menu-focus');
  const el = els[focusIndex.value];
  el.classList.add('menu-focus');
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: 'nearest' });
}

function resetMenuFocus() {
  nextTick(() => {
    const els = menuElements();
    const preferred = els.findIndex((el) => el.classList.contains('primary'));
    focusIndex.value = preferred >= 0 ? preferred : 0;
    applyMenuFocus();
  });
}

function moveMenuFocus(delta) {
  const els = menuElements();
  if (!els.length) return;
  focusIndex.value = (focusIndex.value + delta + els.length) % els.length;
  applyMenuFocus();
}

function activateMenuFocus() {
  const el = menuElements()[focusIndex.value];
  if (el) el.click();
}

function adjustMenuFocus(delta) {
  const el = menuElements()[focusIndex.value];
  if (!el || el.type !== 'range') return;
  const min = Number(el.min);
  const max = Number(el.max);
  const step = Number(el.step) || 1;
  const next = Math.max(min, Math.min(max, Number(el.value) + delta * step));
  el.value = String(next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function menuBack() {
  if (ui.screen === 'title') {
    if (titleStep.value === 'difficulty') {
      titleStep.value = 'menu';
      return;
    }
    if (ui.multiplayer.panelOpen) {
      closeMultiplayer();
      return;
    }
    if (titleStep.value === 'menu') {
      titleStep.value = 'gate';
      return;
    }
    return;
  }
  if (!ui.paused) return;
  if (ui.pauseMenu === 'main') {
    resume();
    return;
  }
  const parents = {
    levels: 'main',
    settings: 'main',
    ui: 'settings',
    sound: 'settings',
    songs: 'settings',
    freestyle: 'sound',
    spotify: 'sound',
    soundcloud: 'sound',
    multiplayer: 'main'
  };
  ui.pauseMenu = parents[ui.pauseMenu] || 'main';
}

function onMenuFocusIn(e) {
  const els = menuElements();
  const i = els.indexOf(e.target);
  if (i < 0) return;
  focusIndex.value = i;
  for (const el of els) el.classList.remove('menu-focus');
  e.target.classList.add('menu-focus');
}

function onGateKey(e) {
  if (ui.screen !== 'title' || titleStep.value !== 'gate') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  openTitleMenu();
}

watch(menuKey, () => resetMenuFocus());

onMounted(() => {
  menuOff = [
    bus.on('ui:menu-up', () => moveMenuFocus(-1)),
    bus.on('ui:menu-down', () => moveMenuFocus(1)),
    bus.on('ui:menu-left', () => adjustMenuFocus(-1)),
    bus.on('ui:menu-right', () => adjustMenuFocus(1)),
    bus.on('ui:menu-accept', () => activateMenuFocus()),
    bus.on('ui:menu-back', () => menuBack())
  ];
  document.addEventListener('focusin', onMenuFocusIn);
  window.addEventListener('keydown', onGateKey);
  resetMenuFocus();
});

onUnmounted(() => {
  for (const off of menuOff) off();
  document.removeEventListener('focusin', onMenuFocusIn);
  window.removeEventListener('keydown', onGateKey);
});

watch(() => ui.pauseMenu, (menu) => {
  if (menu === 'soundcloud') soundCloudDraft.value = ui.radio.soundcloud.url || '';
});

watch(() => ui.radio.soundcloud.url, (url) => {
  if (ui.pauseMenu === 'soundcloud') soundCloudDraft.value = url || '';
});

watch(() => ui.paused, (v) => {
  if (!v) ui.pauseMenu = 'main';
});

function openTitleMenu() {
  titleStep.value = 'menu';
}

function closeTitleMenu() {
  titleStep.value = 'gate';
}

function start() {
  titleStep.value = 'difficulty';
}

function confirmDifficulty(mode) {
  setDifficulty(mode);
  bus.emit('ui:start');
}

function openMultiplayer() {
  bus.emit('ui:mp-open');
}
function closeMultiplayer() {
  bus.emit('ui:mp-close');
}
function createRoom() {
  bus.emit('ui:mp-create');
}
function joinRoom() {
  bus.emit('ui:mp-join');
}
function leaveRoom() {
  ui.pauseMenu = 'main';
  bus.emit('ui:mp-leave');
}
function toggleVoice() {
  bus.emit('ui:mp-voice');
}
function toggleMic() {
  bus.emit('ui:mp-mic');
}
function pickLevel(id) {
  if (id === ui.levelId) return;
  ui.levelId = id;
  bus.emit('ui:level', id);
}
function resume() {
  bus.emit('ui:pause', false);
}
function toggleMute() {
  bus.emit('ui:mute');
}
function handleToggleTraffic() {
  toggleTraffic();
}
function handleToggleMobile() {
  const next = ui.mobileOverride === null ? !detectedMobile : !ui.mobileOverride;
  setMobile(next);
}
function handleUiScale() {
  cycleUiScale();
}
function toggleSong(t) {
  ui.pauseMenu = 'songs';
  bus.emit('ui:song', { name: t.name, enabled: !t.enabled });
}
function songVolumePct(t) {
  return Math.round((t.volume ?? 1) * 100);
}
function onRadioVolume(e) {
  bus.emit('ui:radio-volume', Number(e.target.value) / 100);
}
function onAutoWrap(e) {
  bus.emit('ui:freestyle-auto-wrap', Number(e.target.value));
}
function onSongVolume(t, e) {
  bus.emit('ui:song-volume', { name: t.name, volume: Number(e.target.value) / 100 });
}
function onClientId(e) {
  bus.emit('ui:spotify-client-id', e.target.value);
}
function connectSpotify() {
  bus.emit('ui:spotify-connect');
}
function disconnectSpotify() {
  bus.emit('ui:spotify-disconnect');
}
function loadSoundCloud() {
  bus.emit('ui:soundcloud-url', soundCloudDraft.value);
}
function clearSoundCloud() {
  bus.emit('ui:soundcloud-clear');
}
function toggleShuffle() {
  bus.emit('ui:radio-shuffle');
}
async function copyRedirect() {
  try {
    await navigator.clipboard.writeText(ui.radio.spotify.redirectUri);
    toast('Redirect URI copied.', 'success', 2200);
  } catch {
    toast('Could not copy. Select the URI manually.', 'warn', 2600);
  }
}
const resetArmed = ref(false);
let resetTimer = null;
function handleReset() {
  if (!resetArmed.value) {
    resetArmed.value = true;
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      resetArmed.value = false;
    }, 4000);
    return;
  }
  if (resetTimer) clearTimeout(resetTimer);
  resetArmed.value = false;
  bus.emit('ui:reset-data');
}
</script>
