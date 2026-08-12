import './styles.css'

const app = document.querySelector('#app')

app.innerHTML = `
  <main class="app-shell">
    <aside class="left-sidebar panel">
      <div class="brand-block">
        <h1>Tubify</h1>
        <p>Music search and playlists.</p>
      </div>

      <nav class="sidebar-nav" aria-label="Sections">
        <button id="homeNavBtn" type="button" class="nav-btn nav-btn-active">Home</button>
        <button id="playlistsNavBtn" type="button" class="nav-btn">Playlists</button>
        <button id="settingsNavBtn" type="button" class="nav-btn">Settings</button>
      </nav>

      <div class="sidebar-group">
        <div class="sidebar-group-title">Connection</div>
        <div id="networkIndicator" class="network-indicator network-online" role="status" aria-live="polite">
          <span class="network-dot" aria-hidden="true"></span>
          <span id="networkStatusText">Online</span>
        </div>
        <p id="downloadedCountText" class="network-meta">0 downloaded song(s)</p>
      </div>

      <div class="sidebar-group">
        <div class="sidebar-group-title">Theme</div>
        <div class="theme-switch" role="group" aria-label="Theme">
          <button id="lightThemeBtn" type="button" class="theme-btn">Light</button>
          <button id="darkThemeBtn" type="button" class="theme-btn">Dark</button>
        </div>
      </div>

      <div class="sidebar-group">
        <div class="sidebar-group-title">Playlists</div>
        <button id="newPlaylistBtn" type="button" class="full-btn">New Playlist</button>
      </div>
    </aside>

    <section class="main-column">
      <header class="header">
        <div class="header-top">
          <h2 id="pageTitle">Home</h2>
        </div>
        <p id="pageDescription">Search YouTube music videos, add songs to playlists, and play them from the sidebar.</p>
      </header>

      <div id="homeView">
        <section class="panel">
          <label for="query">Search Music</label>
          <div class="row">
            <div class="search-field">
              <input id="query" type="text" placeholder="Try: lofi hip hop" autocomplete="off" />
              <ul id="searchSuggestions" class="suggestions" hidden></ul>
            </div>
            <button id="searchBtn" type="button">Search</button>
          </div>
          <small class="hint">Music filter uses YouTube category 10.</small>
          <p id="status" class="status" aria-live="polite"></p>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h3>Results</h3>
            <span class="panel-note">Add songs to the selected playlist from here.</span>
          </div>
          <ul id="results" class="results"></ul>
        </section>
      </div>

      <div id="settingsView" hidden>
        <section class="panel playlist-manager">
          <div class="panel-head">
            <h3>Settings</h3>
            <span class="panel-note">Customize accent color.</span>
          </div>

          <div class="playlist-layout">
            <div class="playlist-list-column">
              <div class="playlist-list empty-state">Theme tools</div>
            </div>

            <div class="playlist-detail-column">
              <div class="playlist-detail settings-accent-panel">
                <div class="panel-head">
                  <h4>Accent Color (Hue)</h4>
                  <span id="accentPreviewText" class="panel-note">hsl(174, 84%, 32%)</span>
                </div>
                <div class="settings-slider-row">
                  <label for="accentHueSlider">Hue</label>
                  <input id="accentHueSlider" type="range" min="0" max="360" step="1" value="174" />
                </div>
                <button id="resetAccentBtn" type="button" class="mini-btn">Reset Accent</button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div id="playlistsView" hidden>
        <section class="panel playlist-manager">
          <div class="panel-head">
            <h3>Playlists</h3>
            <div class="row">
              <button id="exportPlaylistsBtn" type="button">Export</button>
              <button id="importPlaylistsBtn" type="button">Import</button>
              <input id="importFileInput" type="file" accept="application/json" hidden />
            </div>
          </div>

          <div class="playlist-layout">
            <div class="playlist-list-column">
              <div id="playlistList" class="playlist-list"></div>
            </div>

            <div class="playlist-detail-column">
              <div id="playlistDetail" class="playlist-detail empty-state">Create or select a playlist.</div>
            </div>
          </div>
        </section>
      </div>
    </section>

    <aside class="panel player-sidebar">
      <h3 id="playerTitle">Player</h3>
      <div class="player-controls">
        <button id="loopBtn" type="button" class="control-btn icon-toggle-btn" disabled aria-label="Loop off" title="Loop off">
          <span class="icon-toggle-symbol" aria-hidden="true">↻</span>
        </button>
        <button id="likeBtn" type="button" class="control-btn icon-toggle-btn like-btn" disabled aria-label="Like off" title="Like off">
          <span class="icon-toggle-symbol like-icon" aria-hidden="true">♡</span>
        </button>
        <button id="addToPlaylistBtn" type="button" class="control-btn" disabled>Add to Playlist</button>
        <button id="downloadBtn" type="button" class="control-btn" disabled>Download</button>
      </div>
      <div id="player" class="player player-empty">
        <div class="player-artwork">
          <img id="playerImage" alt="Track artwork" />
        </div>
        <div class="player-info">
          <p id="playerNowPlaying" class="playing">Select a track to play.</p>
          <p id="playerMeta" class="player-meta">The player is hidden and controlled with the slider below.</p>
        </div>
        <input id="seekSlider" class="seek-slider" type="range" min="0" max="0" value="0" step="1" disabled />
        <div class="player-time-row">
          <span id="currentTimeLabel">0:00</span>
          <span id="durationLabel">0:00</span>
        </div>
        <div class="player-play-row">
          <button id="prevSongBtn" type="button" class="control-btn player-step-btn" disabled aria-label="Previous song" title="Previous song">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M7 6h2v12H7zM10 12l9-6v12z" />
            </svg>
          </button>
          <button id="playPauseBtn" type="button" class="control-btn play-toggle-btn" disabled aria-label="Play" title="Play">
            <span class="play-toggle-icon" aria-hidden="true"></span>
          </button>
          <button id="nextSongBtn" type="button" class="control-btn player-step-btn" disabled aria-label="Next song" title="Next song">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M15 6h2v12h-2zM5 6l9 6-9 6z" />
            </svg>
          </button>
        </div>
        <div class="player-volume-row">
          <div class="volume-control">
            <label for="volumeSlider" class="volume-label">Vol</label>
            <input id="volumeSlider" class="volume-slider" type="range" min="0" max="100" step="1" value="80" aria-label="Volume" />
          </div>
        </div>
      </div>
      <div id="ytPlayerMount" class="yt-player-mount" aria-hidden="true"></div>
    </aside>
  </main>

  <footer class="app-footer panel">
    <p class="app-footer-text">Tubify is a minimal YouTube-powered music browser with playlists, offline-aware playback, and local downloads.</p>
    <div class="app-footer-links">
      <a class="footer-link" href="https://github.com/comixvc/tubify" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.2.8-.6v-2.2c-3.4.7-4.1-1.5-4.1-1.5-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.2 1.9 1.2 1.1 1.8 2.9 1.3 3.6 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6A4.8 4.8 0 0 1 5.5 8c-.1-.3-.6-1.5.1-3.2 0 0 1-.3 3.2 1.2a11.2 11.2 0 0 1 5.9 0c2.2-1.5 3.2-1.2 3.2-1.2.7 1.7.2 2.9.1 3.2a4.8 4.8 0 0 1 1.3 3.3c0 4.6-2.8 5.7-5.5 6 .5.4.9 1.1.9 2.3v3.5c0 .4.2.7.8.6A12 12 0 0 0 12 .3Z" />
        </svg>
        <span>Support me! GitHub repo</span>
      </a>
      <a class="footer-link" href="https://x.com/comixvc" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M18.9 2h3.4l-7.4 8.5L23.5 22h-6.7l-5.2-6.8L5.7 22H2.3l7.9-9-8.2-11h6.8l4.7 6.3L18.9 2Zm-1.2 18h1.9L7.8 3.9H5.7L17.7 20Z" />
        </svg>
        <span>X @comixvc</span>
      </a>
    </div>
  </footer>
`

const APP_STATE_KEY = 'tubify-app-state'
const queryInput = document.querySelector('#query')
const searchBtn = document.querySelector('#searchBtn')
const searchSuggestions = document.querySelector('#searchSuggestions')
const resultsList = document.querySelector('#results')
const homeNavBtn = document.querySelector('#homeNavBtn')
const playlistsNavBtn = document.querySelector('#playlistsNavBtn')
const settingsNavBtn = document.querySelector('#settingsNavBtn')
const homeView = document.querySelector('#homeView')
const settingsView = document.querySelector('#settingsView')
const playlistsView = document.querySelector('#playlistsView')
const pageTitle = document.querySelector('#pageTitle')
const pageDescription = document.querySelector('#pageDescription')
const newPlaylistBtn = document.querySelector('#newPlaylistBtn')
const playlistList = document.querySelector('#playlistList')
const playlistDetail = document.querySelector('#playlistDetail')
const exportPlaylistsBtn = document.querySelector('#exportPlaylistsBtn')
const importPlaylistsBtn = document.querySelector('#importPlaylistsBtn')
const importFileInput = document.querySelector('#importFileInput')
const playerBox = document.querySelector('#player')
const playerTitle = document.querySelector('#playerTitle')
const playerMeta = document.querySelector('#playerMeta')
const playerNowPlaying = document.querySelector('#playerNowPlaying')
const playerImage = document.querySelector('#playerImage')
const seekSlider = document.querySelector('#seekSlider')
const currentTimeLabel = document.querySelector('#currentTimeLabel')
const durationLabel = document.querySelector('#durationLabel')
const ytPlayerMount = document.querySelector('#ytPlayerMount')
const prevSongBtn = document.querySelector('#prevSongBtn')
const playPauseBtn = document.querySelector('#playPauseBtn')
const nextSongBtn = document.querySelector('#nextSongBtn')
const volumeSlider = document.querySelector('#volumeSlider')
const loopBtn = document.querySelector('#loopBtn')
const likeBtn = document.querySelector('#likeBtn')
const addToPlaylistBtn = document.querySelector('#addToPlaylistBtn')
const downloadBtn = document.querySelector('#downloadBtn')
const lightThemeBtn = document.querySelector('#lightThemeBtn')
const darkThemeBtn = document.querySelector('#darkThemeBtn')
const statusText = document.querySelector('#status')
const networkIndicator = document.querySelector('#networkIndicator')
const networkStatusText = document.querySelector('#networkStatusText')
const downloadedCountText = document.querySelector('#downloadedCountText')
const accentHueSlider = document.querySelector('#accentHueSlider')
const accentPreviewText = document.querySelector('#accentPreviewText')
const resetAccentBtn = document.querySelector('#resetAccentBtn')

const STORAGE_KEY = 'tubify-youtube-api-key'
const THEME_KEY = 'tubify-theme'
const SEARCH_HISTORY_KEY = 'tubify-search-history'
const DOWNLOADED_SONG_IDS_KEY = 'tubify-downloaded-song-ids'
const VOLUME_KEY = 'tubify-volume'
const ACCENT_HUE_KEY = 'tubify-accent-hue'
const LAST_PLAYBACK_KEY = 'tubify-last-playback'
const LIKED_SONG_IDS_KEY = 'tubify-liked-song-ids'
const DEFAULT_API_KEY = 'AIzaSyAQP6nlywNyZvrncoqrdHNc8hLfx9NKBQk'
const MAX_SEARCH_HISTORY = 10
const MAX_VISIBLE_SUGGESTIONS = 10
const MAX_PLAYLIST_COUNT = 10
const BACKEND_BASE_URL = 'http://localhost:8787'

let currentVideoId = ''
let currentVideoTitle = ''
let currentSong = null
let currentPlaylistId = ''
let currentPlaylistIndex = 0
let draggingSongIndex = -1
let loopMode = 'off'
let likedSongIds = new Set(loadLikedSongIds())
let isPlaying = false
let playerApiReady = false
let playerLoadPending = null
let playerTick = null
let seekingFromUser = false
let ytPlayer = null
let isDownloadingSong = false
let isDownloadingAll = false
let searchHistory = loadSearchHistory()
let playlists = loadAppState().playlists
let activeView = 'home'
let selectedPlaylistId = playlists[0]?.id || ''
let downloadedSongIds = new Set(loadDownloadedSongIds())
let isOffline = !window.navigator.onLine
let playbackMode = 'none'
let volumePercent = loadSavedVolume()
let accentHue = loadAccentHue()
let songDownloadProgress = { active: false, ratio: 0, label: '' }
let playlistDownloadProgress = { active: false, ratio: 0, label: '' }
let pendingRestoreSeekSeconds = 0
let lastPersistedSecond = -1

const localAudio = new Audio()
localAudio.preload = 'metadata'
localAudio.volume = volumePercent / 100
volumeSlider.value = String(volumePercent)

const savedTheme = localStorage.getItem(THEME_KEY) || 'light'
applyTheme(savedTheme)
applyAccentHue(accentHue)

lightThemeBtn.addEventListener('click', () => applyTheme('light'))
darkThemeBtn.addEventListener('click', () => applyTheme('dark'))

homeNavBtn.addEventListener('click', () => setActiveView('home'))
playlistsNavBtn.addEventListener('click', () => setActiveView('playlists'))
settingsNavBtn.addEventListener('click', () => setActiveView('settings'))

window.addEventListener('online', async () => {
  isOffline = false
  updateNetworkIndicator()
  await refreshDownloadedSongs()
  renderPlaylistDetail()
})

window.addEventListener('offline', () => {
  isOffline = true
  updateNetworkIndicator()
  renderPlaylistDetail()
})

window.addEventListener('beforeunload', () => {
  persistPlaybackSnapshot()
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    persistPlaybackSnapshot()
  }
})

localAudio.addEventListener('loadedmetadata', () => {
  if (playbackMode !== 'local') {
    return
  }

  if (pendingRestoreSeekSeconds > 0) {
    const safeSeek = Math.min(pendingRestoreSeekSeconds, Math.floor(localAudio.duration || pendingRestoreSeekSeconds))
    localAudio.currentTime = safeSeek
    pendingRestoreSeekSeconds = 0
  }

  const duration = Number.isFinite(localAudio.duration) ? Math.floor(localAudio.duration) : 0
  seekSlider.max = String(Math.max(0, duration))
  durationLabel.textContent = formatTime(duration)
  seekSlider.disabled = false
})

localAudio.addEventListener('timeupdate', () => {
  if (playbackMode !== 'local' || seekingFromUser) {
    return
  }

  syncLocalSeekUi()
})

localAudio.addEventListener('play', () => {
  if (playbackMode !== 'local') {
    return
  }

  isPlaying = true
  updatePlayerControlLabels()
})

localAudio.addEventListener('pause', () => {
  if (playbackMode !== 'local') {
    return
  }

  isPlaying = false
  persistPlaybackSnapshot()
  updatePlayerControlLabels()
})

localAudio.addEventListener('ended', () => {
  if (playbackMode !== 'local') {
    return
  }

  handlePlaybackEnded()
})

newPlaylistBtn.addEventListener('click', () => {
  const name = window.prompt('Playlist name')?.trim()
  if (!name) {
    return
  }

  createPlaylist(name)
})

exportPlaylistsBtn.addEventListener('click', () => exportPlaylists())
importPlaylistsBtn.addEventListener('click', () => importFileInput.click())
importFileInput.addEventListener('change', handleImportFile)

searchBtn.addEventListener('click', async () => {
  await performSearch()
})

queryInput.addEventListener('input', () => {
  renderSuggestions(queryInput.value)
})

queryInput.addEventListener('focus', () => {
  renderSuggestions(queryInput.value)
})

searchSuggestions.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-value]')
  if (!button) {
    return
  }

  queryInput.value = button.getAttribute('data-value') || ''
  hideSuggestions()
  await performSearch()
})

document.addEventListener('click', (event) => {
  if (event.target.closest('.search-field')) {
    return
  }

  hideSuggestions()
})

queryInput.addEventListener('keydown', async (event) => {
  if (event.key !== 'Enter') {
    return
  }

  event.preventDefault()
  await performSearch()
})

async function performSearch() {
  const key = getApiKey()
  const query = queryInput.value.trim()

  if (!key) {
    setStatus('Missing API key. Add one above.', true)
    return
  }

  if (!query) {
    setStatus('Type a search query first.', true)
    return
  }

  addSearchToHistory(query)
  hideSuggestions()

  setStatus('Searching music videos...', false)
  resultsList.innerHTML = ''

  try {
    const videos = await searchMusicVideos({ key, query })
    renderResults(videos)
    setStatus(`Found ${videos.length} result(s).`, false)
  } catch (error) {
    setStatus(error.message || 'Search failed.', true)
  }
}

playPauseBtn.addEventListener('click', () => {
  if (!currentVideoId) {
    return
  }

  if (playbackMode === 'local') {
    if (isPlaying) {
      localAudio.pause()
    } else {
      void localAudio.play()
    }
    return
  }

  if (!ytPlayer) {
    return
  }

  if (isPlaying) {
    ytPlayer.pauseVideo()
  } else {
    ytPlayer.playVideo()
  }

  isPlaying = !isPlaying
  updatePlayerControlLabels()
})

function cycleLoopMode() {
  loopMode = loopMode === 'off' ? 'playlist' : loopMode === 'playlist' ? 'single' : 'off'
  updatePlayerControlLabels()
  renderPlayerFrame()
  if (activeView === 'playlists') {
    renderPlaylistDetail()
  }
}

function isSongLiked(videoId) {
  return Boolean(videoId && likedSongIds.has(videoId))
}

async function toggleCurrentSongLike() {
  if (!currentSong?.id) {
    return
  }

  const liked = isSongLiked(currentSong.id)
  const nextLiked = !liked

  if (nextLiked) {
    likedSongIds.add(currentSong.id)
  } else {
    likedSongIds.delete(currentSong.id)
  }

  saveLikedSongIds()
  updatePlayerControlLabels()
  await recordListeningEvent(nextLiked ? 'like' : 'unlike')
}

function getCurrentPlaybackMetrics() {
  if (playbackMode === 'local') {
    const duration = Math.max(0, Math.floor(localAudio.duration || 0))
    const secondsPlayed = Math.max(0, Math.floor(localAudio.currentTime || 0))
    return {
      secondsPlayed,
      completionRatio: duration > 0 ? Math.min(1, secondsPlayed / duration) : 0,
    }
  }

  if (ytPlayer && typeof ytPlayer.getDuration === 'function') {
    const duration = Math.max(0, Math.floor(ytPlayer.getDuration() || 0))
    const secondsPlayed = Math.max(0, Math.floor(ytPlayer.getCurrentTime?.() || 0))
    return {
      secondsPlayed,
      completionRatio: duration > 0 ? Math.min(1, secondsPlayed / duration) : 0,
    }
  }

  return { secondsPlayed: 0, completionRatio: 0 }
}

async function recordListeningEvent(eventType, song = currentSong) {
  if (!song?.id) {
    return
  }

  const { secondsPlayed, completionRatio } = getCurrentPlaybackMetrics()
  try {
    await fetch(`${BACKEND_BASE_URL}/api/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        videoId: song.id,
        event: eventType,
        secondsPlayed,
        completionRatio,
        apiKey: getApiKey(),
        song,
      }),
    })
  } catch {
    // Ignore event recording failures so playback never blocks.
  }
}

async function fetchNextRecommendation(currentVideoId) {
  const key = getApiKey()
  if (!key) {
    return null
  }

  const url = new URL(`${BACKEND_BASE_URL}/api/recommendations`)
  url.searchParams.set('key', key)
  url.searchParams.set('limit', '20')
  if (currentVideoId) {
    url.searchParams.set('currentVideoId', currentVideoId)
  }

  const response = await fetch(url)
  const payload = await response.json()
  if (!response.ok) {
    throw new Error(payload?.error || 'Failed to load recommendations.')
  }

  return payload.recommendations?.[0] || null
}

prevSongBtn.addEventListener('click', () => {
  if (!currentSong) {
    return
  }

  if (currentPlaylistId) {
    const playlist = getPlaylistById(currentPlaylistId)
    if (!playlist || !playlist.songs.length) {
      return
    }

    const previousIndex = currentPlaylistIndex > 0 ? currentPlaylistIndex - 1 : 0
    mountPlaylistSong(currentPlaylistId, previousIndex, true)
    return
  }

  if (playbackMode === 'local') {
    localAudio.currentTime = 0
    void localAudio.play()
    return
  }

  if (ytPlayer && typeof ytPlayer.seekTo === 'function') {
    ytPlayer.seekTo(0, true)
    ytPlayer.playVideo()
  }
})

nextSongBtn.addEventListener('click', () => {
  if (!currentSong) {
    return
  }

  if (currentPlaylistId) {
    const playlist = getPlaylistById(currentPlaylistId)
    if (!playlist || !playlist.songs.length) {
      return
    }

    const nextIndex = currentPlaylistIndex + 1 < playlist.songs.length ? currentPlaylistIndex + 1 : currentPlaylistIndex
    if (nextIndex !== currentPlaylistIndex) {
      void recordListeningEvent('skip')
    }
    mountPlaylistSong(currentPlaylistId, nextIndex, true)
    return
  }

  if (playbackMode === 'local') {
    localAudio.currentTime = Math.min(Math.floor(localAudio.duration || 0), Math.max(0, Math.floor(localAudio.currentTime || 0) + 10))
    void localAudio.play()
    return
  }

  if (ytPlayer && typeof ytPlayer.seekTo === 'function') {
    const nextSeek = Math.min(Math.floor(ytPlayer.getDuration?.() || 0), Math.max(0, Math.floor(ytPlayer.getCurrentTime?.() || 0) + 10))
    ytPlayer.seekTo(nextSeek, true)
    ytPlayer.playVideo()
  }
})

loopBtn.addEventListener('click', () => {
  if (!currentVideoId) {
    return
  }

  cycleLoopMode()
})

likeBtn.addEventListener('click', async () => {
  if (!currentVideoId) {
    return
  }

  await toggleCurrentSongLike()
})

addToPlaylistBtn.addEventListener('click', () => {
  if (!currentSong) {
    return
  }

  addCurrentSongToSelectedPlaylist()
})

downloadBtn.addEventListener('click', async () => {
  await downloadCurrentSong()
})

volumeSlider.addEventListener('input', () => {
  const nextVolume = clamp(Number(volumeSlider.value), 0, 100)
  setPlaybackVolume(nextVolume)
})

accentHueSlider.addEventListener('input', () => updateAccentFromSlider())
resetAccentBtn.addEventListener('click', () => {
  accentHue = 174
  applyAccentHue(accentHue)
  saveAccentHue(accentHue)
})

seekSlider.addEventListener('input', () => {
  seekingFromUser = true
  currentTimeLabel.textContent = formatTime(Number(seekSlider.value))
})

seekSlider.addEventListener('change', () => {
  const seekTo = Number(seekSlider.value)

  if (playbackMode === 'local') {
    localAudio.currentTime = seekTo
    if (isPlaying) {
      void localAudio.play()
    }
    seekingFromUser = false
    return
  }

  if (!ytPlayer) {
    return
  }

  ytPlayer.seekTo(seekTo, true)
  if (isPlaying) {
    ytPlayer.playVideo()
  }
  seekingFromUser = false
})

function setStatus(message, isError) {
  statusText.textContent = message
  statusText.classList.toggle('status-error', isError)
}

function loadLastPlaybackSnapshot() {
  try {
    const raw = localStorage.getItem(LAST_PLAYBACK_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (!parsed || typeof parsed !== 'object') {
      return null
    }

    if (!parsed.song || typeof parsed.song.id !== 'string') {
      return null
    }

    return parsed
  } catch {
    return null
  }
}

function getCurrentPlaybackTimeSeconds() {
  if (playbackMode === 'local') {
    return Math.max(0, Math.floor(localAudio.currentTime || 0))
  }

  if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
    return Math.max(0, Math.floor(ytPlayer.getCurrentTime() || 0))
  }

  return 0
}

function persistPlaybackSnapshot() {
  if (!currentSong?.id) {
    return
  }

  const snapshot = {
    song: currentSong,
    currentVideoTitle,
    currentPlaylistId,
    currentPlaylistIndex,
    selectedPlaylistId,
    isPlaying,
    seekSeconds: getCurrentPlaybackTimeSeconds(),
    timestamp: Date.now(),
  }

  localStorage.setItem(LAST_PLAYBACK_KEY, JSON.stringify(snapshot))
}

function maybePersistOnSecond(second) {
  if (!currentSong?.id) {
    return
  }

  if (second === lastPersistedSecond) {
    return
  }

  lastPersistedSecond = second
  persistPlaybackSnapshot()
}

async function restoreLastPlaybackSnapshot() {
  const snapshot = loadLastPlaybackSnapshot()
  if (!snapshot?.song?.id) {
    return
  }

  selectedPlaylistId = snapshot.selectedPlaylistId || selectedPlaylistId
  const restoreIndex = Number.isFinite(snapshot.currentPlaylistIndex) ? snapshot.currentPlaylistIndex : 0
  const shouldAutoplay = Boolean(snapshot.isPlaying)
  pendingRestoreSeekSeconds = Math.max(0, Math.floor(snapshot.seekSeconds || 0))

  if (snapshot.currentPlaylistId) {
    const playlist = getPlaylistById(snapshot.currentPlaylistId)
    if (playlist?.songs?.length) {
      mountPlaylistSong(snapshot.currentPlaylistId, clamp(restoreIndex, 0, playlist.songs.length - 1), shouldAutoplay)
      setStatus('Restored previous playback.', false)
      return
    }
  }

  const song = snapshot.song
  mountPlayer(song.id, song.title || snapshot.currentVideoTitle || 'Track', shouldAutoplay, song)
  setStatus('Restored previous playback.', false)
}

async function searchMusicVideos({ key, query }) {
  const url = new URL('https://www.googleapis.com/youtube/v3/search')
  url.searchParams.set('part', 'snippet')
  url.searchParams.set('type', 'video')
  url.searchParams.set('videoEmbeddable', 'true')
  url.searchParams.set('videoCategoryId', '10')
  url.searchParams.set('maxResults', '20')
  url.searchParams.set('q', query)
  url.searchParams.set('key', key)

  const response = await fetch(url)
  const payload = await response.json()

  if (!response.ok) {
    const apiError = payload?.error?.message
    throw new Error(apiError || 'YouTube API request failed.')
  }

  return (payload.items || [])
    .map((item) => ({
      id: item.id.videoId,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails?.medium?.url || '',
    }))
    .filter((video) => !isShortFormVideo(video))
}

function renderResults(videos) {
  const filteredVideos = videos.filter((video) => !isShortFormVideo(video))
  if (!filteredVideos.length) {
    resultsList.innerHTML = '<li class="empty">No music videos found for this query.</li>'
    return
  }

  resultsList.innerHTML = filteredVideos
    .map(
      (video) => `
      <li>
        <div class="track-card" data-video-id="${video.id}" data-title="${escapeHtml(video.title)}" data-channel="${escapeHtml(video.channel)}" data-thumbnail="${escapeHtml(video.thumbnail)}">
          <button class="track" type="button">
          <img src="${video.thumbnail}" alt="${escapeHtml(video.title)}" loading="lazy" />
          <span>
            <strong>${escapeHtml(video.title)}</strong>
            <small>${escapeHtml(video.channel)}</small>
          </span>
          </button>
          <button class="mini-btn add-song-btn" type="button">Add to Playlist</button>
        </div>
      </li>
    `,
    )
    .join('')

  for (const card of resultsList.querySelectorAll('.track-card')) {
    const playButton = card.querySelector('.track')
    const addButton = card.querySelector('.add-song-btn')
    const cardSongId = card.getAttribute('data-video-id') || ''
    updateAddButtonState(addButton, cardSongId)

    playButton?.addEventListener('click', () => {
      const videoId = card.getAttribute('data-video-id')
      const title = card.getAttribute('data-title')
      const channel = card.getAttribute('data-channel') || ''
      const thumbnail = card.getAttribute('data-thumbnail') || ''
      if (currentSong?.id && currentSong.id !== videoId) {
        void recordListeningEvent('skip')
      }
      mountPlayer(videoId, title, true, { id: videoId, title: title || '', channel, thumbnail })
      currentPlaylistId = ''
      setStatus('Track loaded.', false)
      playerMeta.textContent = channel ? `Now playing from search result: ${channel}` : 'Now playing from search result.'
      playerTitle.textContent = 'Player'
    })

    addButton?.addEventListener('click', () => {
      const videoId = card.getAttribute('data-video-id')
      const title = card.getAttribute('data-title') || ''
      const channel = card.getAttribute('data-channel') || ''
      const thumbnail = card.getAttribute('data-thumbnail') || ''
      const targetPlaylist = getPlaylistById(selectedPlaylistId) || playlists[0] || null

      if (!targetPlaylist) {
        window.alert('Create a playlist first, then add songs to it.')
        return
      }

      addSongToPlaylist({ id: videoId, title, channel, thumbnail }, targetPlaylist.id)
      selectedPlaylistId = targetPlaylist.id
      updateAddButtonState(addButton, videoId || '')
      renderPlaylists()
      setStatus(`Added to ${targetPlaylist.name}.`, false)
    })
  }
}

function mountPlayer(videoId, title, shouldAutoplay = true, song = null) {
  currentVideoId = videoId
  currentVideoTitle = title || 'Track'
  isPlaying = shouldAutoplay
  currentPlaylistId = ''
  currentPlaylistIndex = 0
  currentSong = song || {
    id: videoId,
    title: title || 'Track',
    channel: '',
    thumbnail: '',
  }

  playPauseBtn.disabled = false
  prevSongBtn.disabled = false
  nextSongBtn.disabled = false
  loopBtn.disabled = false
  addToPlaylistBtn.disabled = false
  downloadBtn.disabled = false
  seekSlider.disabled = true
  updatePlayerControlLabels()
  renderPlayerFrame()
  void recordListeningEvent('play', currentSong)
  loadCurrentMedia({
    videoId,
    autoplay: shouldAutoplay,
    song: currentSong,
    sourceLabel: 'Now playing from search results.',
  })
  persistPlaybackSnapshot()
}

function mountPlaylistSong(playlistId, index, shouldAutoplay = true) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist || !playlist.songs.length) {
    return
  }

  const normalizedIndex = clamp(index, 0, playlist.songs.length - 1)
  const song = playlist.songs[normalizedIndex]

  currentPlaylistId = playlistId
  currentPlaylistIndex = normalizedIndex
  currentVideoId = song.id
  currentVideoTitle = song.title
  currentSong = song
  isPlaying = shouldAutoplay
  playPauseBtn.disabled = false
  prevSongBtn.disabled = false
  nextSongBtn.disabled = false
  loopBtn.disabled = false
  addToPlaylistBtn.disabled = false
  downloadBtn.disabled = false
  seekSlider.disabled = true
  updatePlayerControlLabels()
  renderPlayerFrame()
  void recordListeningEvent('play', currentSong)
  loadCurrentMedia({
    videoId: song.id,
    autoplay: shouldAutoplay,
    song,
    sourceLabel: `Song ${normalizedIndex + 1} of ${playlist.songs.length}`,
    playlistId,
    playlistIndex: normalizedIndex,
  })
  persistPlaybackSnapshot()
}

function updatePlayerControlLabels() {
  const downloaded = isSongDownloaded(currentSong?.id)
  const downloading = isDownloadingSong
  const targetPlaylist = getPlaylistById(selectedPlaylistId) || playlists[0] || null
  const alreadyInSelectedPlaylist = Boolean(
    currentSong?.id && targetPlaylist?.songs?.some((song) => song.id === currentSong.id),
  )

  addToPlaylistBtn.disabled = !currentSong || alreadyInSelectedPlaylist
  addToPlaylistBtn.textContent = alreadyInSelectedPlaylist ? 'Added' : 'Add to Playlist'
  addToPlaylistBtn.classList.toggle('mini-btn-added', alreadyInSelectedPlaylist)
  addToPlaylistBtn.title = alreadyInSelectedPlaylist
    ? 'Already in selected playlist'
    : 'Add to selected playlist'

  downloadBtn.disabled = !currentSong || downloading || downloaded
  downloadBtn.textContent = downloading ? 'Downloading...' : downloaded ? 'Downloaded' : 'Download'
  downloadBtn.classList.toggle('control-btn-downloaded', downloaded)
  downloadBtn.classList.toggle('control-btn-loading', downloading)
  downloadBtn.title = downloaded ? 'This track is already downloaded' : 'Download'
  renderProgressMeterAfter(downloadBtn, songDownloadProgress, 'songDownloadProgress')
  const playIsPaused = !isPlaying
  const hasSong = Boolean(currentSong)
  prevSongBtn.disabled = !hasSong
  nextSongBtn.disabled = !hasSong
  playPauseBtn.setAttribute('aria-label', playIsPaused ? 'Play' : 'Pause')
  playPauseBtn.title = playIsPaused ? 'Play' : 'Pause'
  const playIcon = playPauseBtn.querySelector('.play-toggle-icon')
  if (playIcon) {
    playIcon.innerHTML = playIsPaused
      ? `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M8 5v14l11-7z"></path>
        </svg>
      `
      : `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 5h4v14H6zM14 5h4v14h-4z"></path>
        </svg>
      `
  }
  const liked = isSongLiked(currentSong?.id)
  likeBtn.disabled = !currentSong
  likeBtn.classList.toggle('icon-toggle-active', liked)
  likeBtn.classList.toggle('like-btn-liked', liked)
  likeBtn.setAttribute('aria-label', liked ? 'Unlike song' : 'Like song')
  likeBtn.title = liked ? 'Unlike song' : 'Like song'
  const likeIcon = likeBtn.querySelector('.like-icon')
  if (likeIcon) {
    likeIcon.innerHTML = liked
      ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21.35 10.55 20C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.5L12 21.35z"></path></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.5L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3Zm-4.4 15.55-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5 18.5 5 20 6.5 20 8.5c0 2.89-3.14 5.74-7.9 10.05z"></path></svg>'
  }
  const loopLabel = loopMode === 'off' ? 'Loop off' : loopMode === 'playlist' ? 'Loop playlist' : 'Loop 1'
  loopBtn.classList.toggle('icon-toggle-active', loopMode !== 'off')
  loopBtn.classList.toggle('loop-mode-off', loopMode === 'off')
  loopBtn.classList.toggle('loop-mode-playlist', loopMode === 'playlist')
  loopBtn.classList.toggle('loop-mode-single', loopMode === 'single')
  loopBtn.setAttribute('aria-label', loopLabel)
  loopBtn.title = loopLabel
  const loopIcon = loopBtn.querySelector('.icon-toggle-symbol')
  if (loopIcon) {
    loopIcon.innerHTML =
      loopMode === 'single'
        ? '<span class="loop-one">1</span>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7h9.2l-2.1-2.1L15.5 4l4 4-4 4-.4-.9 2.1-2.1H7a4 4 0 0 0-4 4v2H1v-2a6 6 0 0 1 6-6Zm10 10H7.8l2.1 2.1-.7.9-4-4 4-4 .7.9L7.8 15H17a4 4 0 0 0 4-4V9h2v2a6 6 0 0 1-6 6Z"></path></svg>'
  }
}

async function downloadCurrentSong() {
  if (!currentSong || isAnyDownloading()) {
    return
  }

  isDownloadingSong = true
  songDownloadProgress = { active: true, ratio: 0.1, label: 'Preparing...' }
  updatePlayerControlLabels()
  setStatus('Downloading audio...', false)

  try {
    songDownloadProgress = { active: true, ratio: 0.45, label: 'Fetching stream...' }
    updatePlayerControlLabels()
    const payload = await requestSongDownload(currentSong)
    songDownloadProgress = { active: true, ratio: 1, label: 'Done' }
    updatePlayerControlLabels()

    const fileText = payload?.filePath ? ` Saved to ${payload.filePath}` : ''
    if (currentSong?.id) {
      downloadedSongIds.add(currentSong.id)
      saveDownloadedSongIds()
    }
    updateNetworkIndicator()
    if (activeView === 'playlists') {
      renderPlaylistDetail()
    }
    setStatus(`Download complete.${fileText}`, false)
  } catch (error) {
    setStatus(error.message || 'Download failed.', true)
  } finally {
    isDownloadingSong = false
    songDownloadProgress = { active: false, ratio: 0, label: '' }
    updatePlayerControlLabels()
  }
}

async function requestSongDownload(song) {
  const response = await fetch(`${BACKEND_BASE_URL}/api/download`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      videoId: song.id,
      title: song.title,
    }),
  })

  const payload = await response.json()

  if (!response.ok) {
    throw new Error(payload?.error || 'Download failed.')
  }

  return payload
}

async function downloadAllPlaylistSongs(playlist) {
  if (!playlist?.songs?.length || isAnyDownloading()) {
    return
  }

  const queue = playlist.songs.filter((song) => song?.id && !isSongDownloaded(song.id))
  const skipped = playlist.songs.length - queue.length
  if (!queue.length) {
    setStatus('All songs in this playlist are already downloaded.', false)
    return
  }

  isDownloadingAll = true
  playlistDownloadProgress = { active: true, ratio: 0, label: 'Starting...' }
  updateDownloadAllButtonUi()
  updatePlayerControlLabels()

  let success = 0
  let failed = 0

  for (let index = 0; index < queue.length; index += 1) {
    const song = queue[index]
    playlistDownloadProgress = {
      active: true,
      ratio: index / queue.length,
      label: `${index + 1}/${queue.length}`,
    }
    updateDownloadAllButtonUi()
    setStatus(`Downloading ${index + 1}/${queue.length}: ${song.title}`, false)
    try {
      await requestSongDownload(song)
      downloadedSongIds.add(song.id)
      saveDownloadedSongIds()
      success += 1
    } catch {
      failed += 1
    }
  }

  isDownloadingAll = false
  playlistDownloadProgress = { active: false, ratio: 0, label: '' }
  updateDownloadAllButtonUi()
  updateNetworkIndicator()
  if (activeView === 'playlists') {
    renderPlaylistDetail()
  }
  updatePlayerControlLabels()

  setStatus(`Playlist download complete. ${success} downloaded, ${skipped} skipped, ${failed} failed.`, failed > 0)
}

function updateDownloadAllButtonUi() {
  const button = document.querySelector('#downloadAllPlaylistBtn')
  if (!button) {
    return
  }

  button.disabled = isDownloadingAll
  button.textContent = isDownloadingAll ? 'Downloading...' : 'Download All'
  button.classList.toggle('control-btn-loading', isDownloadingAll)
  renderProgressMeterAfter(button, playlistDownloadProgress, 'playlistDownloadProgress')
}

function getApiKey() {
  return localStorage.getItem(STORAGE_KEY) || DEFAULT_API_KEY
}

function renderPlayerFrame() {
  const song = currentSong
  if (!song) {
    playerBox.classList.add('player-empty')
    playerNowPlaying.textContent = 'Select a track to play.'
    playerMeta.textContent = 'The player is hidden and controlled with the slider below.'
    playerImage.removeAttribute('src')
    playerImage.alt = 'Track artwork'
    playerImage.hidden = true
    currentTimeLabel.textContent = '0:00'
    durationLabel.textContent = '0:00'
    seekSlider.value = '0'
    seekSlider.max = '0'
    seekSlider.disabled = true
    return
  }

  playerBox.classList.remove('player-empty')
  playerNowPlaying.textContent = currentVideoTitle || song.title
  playerImage.src = song.thumbnail || ''
  playerImage.alt = song.title || 'Track artwork'
  playerImage.hidden = !song.thumbnail
  seekSlider.disabled = false
}

async function loadCurrentMedia({ videoId, autoplay, song, sourceLabel, playlistId = '', playlistIndex = 0 }) {
  currentSong = song
  currentPlaylistId = playlistId
  currentPlaylistIndex = playlistIndex
  playerNowPlaying.textContent = song?.title || currentVideoTitle
  const hasLocalFile = isSongDownloaded(song?.id)
  const shouldUseLocal = hasLocalFile

  playerMeta.textContent = shouldUseLocal
    ? `${sourceLabel} • Local file`
    : `${sourceLabel}${hasLocalFile ? ' • Local copy available' : ''}`
  renderPlayerFrame()

  if (shouldUseLocal) {
    stopYouTubePlayback()
    loadLocalMedia({ videoId, autoplay })
    return
  }

  stopLocalPlayback()
  await ensureYouTubeApi()

  loadYouTubeMedia({ videoId, autoplay })
}

function loadLocalMedia({ videoId, autoplay }) {
  playbackMode = 'local'
  localAudio.src = `${BACKEND_BASE_URL}/api/audio/${encodeURIComponent(videoId)}`
  localAudio.currentTime = 0
  localAudio.load()

  if (autoplay) {
    void localAudio.play().catch(() => {
      isPlaying = false
      updatePlayerControlLabels()
    })
  } else {
    isPlaying = false
    updatePlayerControlLabels()
  }

  syncLocalSeekUi()
}

function loadYouTubeMedia({ videoId, autoplay }) {
  playbackMode = 'youtube'

  if (!ytPlayer) {
    ytPlayer = new window.YT.Player(ytPlayerMount, {
      height: '1',
      width: '1',
      videoId,
      playerVars: {
        autoplay: autoplay ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          setPlaybackVolume(volumePercent)
          configurePlayerPlayback(videoId, autoplay)
        },
        onStateChange: handlePlayerStateChange,
      },
    })
    return
  }

  setPlaybackVolume(volumePercent)
  configurePlayerPlayback(videoId, autoplay)
}

function stopYouTubePlayback() {
  if (ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
    ytPlayer.pauseVideo()
  }
  stopPlayerTicker()
}

function stopLocalPlayback() {
  localAudio.pause()
}

function configurePlayerPlayback(videoId, autoplay) {
  if (!ytPlayer) {
    return
  }

  playbackMode = 'youtube'

  if (autoplay) {
    ytPlayer.loadVideoById(videoId)
  } else {
    ytPlayer.cueVideoById(videoId)
  }

  if (pendingRestoreSeekSeconds > 0) {
    const seekSeconds = pendingRestoreSeekSeconds
    window.setTimeout(() => {
      if (ytPlayer && typeof ytPlayer.seekTo === 'function') {
        ytPlayer.seekTo(seekSeconds, true)
      }
      pendingRestoreSeekSeconds = 0
    }, 250)
  }

  applyLowDataPlaybackQuality()
  window.setTimeout(() => {
    applyLowDataPlaybackQuality()
  }, 120)

  isPlaying = autoplay
  updatePlayerControlLabels()
  if (autoplay) {
    startPlayerTicker()
  } else {
    stopPlayerTicker()
    syncSeekUi()
  }
}

function handlePlayerStateChange(event) {
  if (!window.YT) {
    return
  }

  if (event.data === window.YT.PlayerState.PLAYING) {
    applyLowDataPlaybackQuality()
    isPlaying = true
    updatePlayerControlLabels()
    startPlayerTicker()
    syncSeekUi()
    return
  }

  if (event.data === window.YT.PlayerState.PAUSED) {
    isPlaying = false
    updatePlayerControlLabels()
    stopPlayerTicker()
    syncSeekUi()
    return
  }

  if (event.data === window.YT.PlayerState.ENDED) {
    stopPlayerTicker()
    void handlePlaybackEnded()
  }
}

function applyLowDataPlaybackQuality() {
  if (playbackMode !== 'youtube' || !ytPlayer) {
    return
  }

  try {
    if (typeof ytPlayer.setPlaybackQualityRange === 'function') {
      ytPlayer.setPlaybackQualityRange('tiny')
    }
    if (typeof ytPlayer.setPlaybackQuality === 'function') {
      ytPlayer.setPlaybackQuality('tiny')
    }
  } catch {
    // If a specific quality is unavailable, YouTube will select the closest quality.
  }
}

async function handlePlaybackEnded() {
  if (currentPlaylistId) {
    const playlist = getPlaylistById(currentPlaylistId)
    if (!playlist || !playlist.songs.length) {
      return
    }

    await recordListeningEvent('complete')

    if (loopMode === 'single') {
      mountPlaylistSong(playlist.id, currentPlaylistIndex, true)
      return
    }

    const nextIndex = currentPlaylistIndex + 1
    if (nextIndex < playlist.songs.length) {
      mountPlaylistSong(playlist.id, nextIndex, true)
      return
    }

    if (loopMode === 'playlist') {
      mountPlaylistSong(playlist.id, 0, true)
      return
    }

    try {
      const recommendation = await fetchNextRecommendation(currentVideoId)
      if (recommendation?.song?.id) {
        mountPlayer(
          recommendation.song.id,
          recommendation.song.title || recommendation.title || 'Recommended track',
          true,
          recommendation.song,
        )
        setStatus(`Up next: ${recommendation.title || 'Recommended track'}`, false)
        return
      }
    } catch (error) {
      setStatus(error.message || 'No recommendation available.', true)
    }

    isPlaying = false
    updatePlayerControlLabels()
    return
  }

  await recordListeningEvent('complete')

  if (loopMode !== 'off') {
    mountPlayer(currentVideoId, currentVideoTitle, true, currentSong)
    return
  }

  try {
    const recommendation = await fetchNextRecommendation(currentVideoId)
    if (recommendation?.song?.id) {
      mountPlayer(
        recommendation.song.id,
        recommendation.song.title || recommendation.title || 'Recommended track',
        true,
        recommendation.song,
      )
      setStatus(`Up next: ${recommendation.title || 'Recommended track'}`, false)
      return
    }
  } catch (error) {
    setStatus(error.message || 'No recommendation available.', true)
  }

  isPlaying = false
  updatePlayerControlLabels()
}

function startPlayerTicker() {
  stopPlayerTicker()
  playerTick = window.setInterval(() => {
    if (!ytPlayer || seekingFromUser) {
      return
    }

    syncSeekUi()
  }, 250)
}

function stopPlayerTicker() {
  if (playerTick) {
    window.clearInterval(playerTick)
    playerTick = null
  }
}

function syncSeekUi() {
  if (playbackMode === 'local') {
    syncLocalSeekUi()
    return
  }

  if (!ytPlayer || typeof ytPlayer.getDuration !== 'function') {
    return
  }

  const duration = Math.max(0, Math.floor(ytPlayer.getDuration() || 0))
  const currentTime = Math.max(0, Math.floor(ytPlayer.getCurrentTime?.() || 0))
  seekSlider.max = String(duration)
  seekSlider.value = String(Math.min(currentTime, duration))
  currentTimeLabel.textContent = formatTime(currentTime)
  durationLabel.textContent = formatTime(duration)
  maybePersistOnSecond(currentTime)
}

function syncLocalSeekUi() {
  const duration = Number.isFinite(localAudio.duration) ? Math.max(0, Math.floor(localAudio.duration)) : 0
  const currentTime = Number.isFinite(localAudio.currentTime) ? Math.max(0, Math.floor(localAudio.currentTime)) : 0
  seekSlider.max = String(duration)
  seekSlider.value = String(Math.min(currentTime, duration))
  currentTimeLabel.textContent = formatTime(currentTime)
  durationLabel.textContent = formatTime(duration)
  maybePersistOnSecond(currentTime)
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const minutes = Math.floor(safeSeconds / 60)
  const remainingSeconds = String(safeSeconds % 60).padStart(2, '0')
  return `${minutes}:${remainingSeconds}`
}

function ensureYouTubeApi() {
  if (playerApiReady || (window.YT && window.YT.Player)) {
    playerApiReady = true
    return Promise.resolve()
  }

  if (!playerLoadPending) {
    playerLoadPending = new Promise((resolve) => {
      const previousReady = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        playerApiReady = true
        if (typeof previousReady === 'function') {
          previousReady()
        }
        resolve()
      }

      if (!document.querySelector('script[data-tubify-youtube-api]')) {
        const script = document.createElement('script')
        script.src = 'https://www.youtube.com/iframe_api'
        script.async = true
        script.dataset.tubifyYoutubeApi = 'true'
        document.head.appendChild(script)
      }
    })
  }

  return playerLoadPending
}

function loadSearchHistory() {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((item) => typeof item === 'string' && item.trim())
  } catch {
    return []
  }
}

function loadSavedVolume() {
  const raw = Number(localStorage.getItem(VOLUME_KEY))
  if (!Number.isFinite(raw)) {
    return 80
  }

  return clamp(Math.floor(raw), 0, 100)
}

function loadLikedSongIds() {
  try {
    const raw = localStorage.getItem(LIKED_SONG_IDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id))
  } catch {
    return []
  }
}

function saveLikedSongIds() {
  localStorage.setItem(LIKED_SONG_IDS_KEY, JSON.stringify([...likedSongIds]))
}

function loadAccentHue() {
  const raw = Number(localStorage.getItem(ACCENT_HUE_KEY))
  if (!Number.isFinite(raw)) {
    return 174
  }

  return clamp(Math.floor(raw), 0, 360)
}

function saveSearchHistory() {
  localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory))
}

function loadDownloadedSongIds() {
  try {
    const raw = localStorage.getItem(DOWNLOADED_SONG_IDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id))
  } catch {
    return []
  }
}

function isShortFormVideo(video) {
  const title = `${video?.title || ''}`
  const channel = `${video?.channel || ''}`
  return /(?:\bshorts?\b|\breels?\b|#shorts|#reels)/i.test(`${title} ${channel}`)
}

function saveDownloadedSongIds() {
  localStorage.setItem(DOWNLOADED_SONG_IDS_KEY, JSON.stringify([...downloadedSongIds]))
}

function saveAccentHue(hue) {
  localStorage.setItem(ACCENT_HUE_KEY, String(hue))
}

function updateAccentFromSlider() {
  accentHue = clamp(Number(accentHueSlider.value), 0, 360)
  applyAccentHue(accentHue)
  saveAccentHue(accentHue)
}

function applyAccentHue(hue) {
  const safeHue = clamp(Math.floor(hue), 0, 360)
  const accent = `hsl(${safeHue} 84% 32%)`
  const accent2 = `hsl(${safeHue} 72% 26%)`
  const rgb = hslToRgb(safeHue, 84, 32)

  document.documentElement.style.setProperty('--accent', accent)
  document.documentElement.style.setProperty('--accent-2', accent2)
  document.documentElement.style.setProperty('--accent-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`)

  accentHueSlider.value = String(safeHue)
  accentPreviewText.textContent = `hsl(${safeHue}, 84%, 32%)`
}

function hslToRgb(h, s, l) {
  const sat = s / 100
  const light = l / 100
  const c = (1 - Math.abs(2 * light - 1)) * sat
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = light - c / 2

  let rPrime = 0
  let gPrime = 0
  let bPrime = 0

  if (h < 60) {
    rPrime = c
    gPrime = x
  } else if (h < 120) {
    rPrime = x
    gPrime = c
  } else if (h < 180) {
    gPrime = c
    bPrime = x
  } else if (h < 240) {
    gPrime = x
    bPrime = c
  } else if (h < 300) {
    rPrime = x
    bPrime = c
  } else {
    rPrime = c
    bPrime = x
  }

  return {
    r: Math.round((rPrime + m) * 255),
    g: Math.round((gPrime + m) * 255),
    b: Math.round((bPrime + m) * 255),
  }
}

function setPlaybackVolume(nextVolume) {
  volumePercent = clamp(Math.floor(nextVolume), 0, 100)
  volumeSlider.value = String(volumePercent)
  localAudio.volume = volumePercent / 100
  localStorage.setItem(VOLUME_KEY, String(volumePercent))

  if (ytPlayer && typeof ytPlayer.setVolume === 'function') {
    ytPlayer.setVolume(volumePercent)
  }
}

function updateAddButtonState(button, songId) {
  if (!button) {
    return
  }

  const targetPlaylist = getPlaylistById(selectedPlaylistId) || playlists[0] || null
  const alreadyAdded = Boolean(targetPlaylist?.songs?.some((song) => song.id === songId))
  button.disabled = alreadyAdded
  button.textContent = alreadyAdded ? 'Added' : 'Add to Playlist'
  button.classList.toggle('mini-btn-added', alreadyAdded)
  button.title = alreadyAdded ? 'Already in selected playlist' : 'Add to selected playlist'
  button.setAttribute('aria-disabled', alreadyAdded ? 'true' : 'false')
}

function refreshResultAddButtons() {
  for (const card of resultsList.querySelectorAll('.track-card')) {
    const songId = card.getAttribute('data-video-id') || ''
    const button = card.querySelector('.add-song-btn')
    updateAddButtonState(button, songId)
  }
}

function isAnyDownloading() {
  return isDownloadingSong || isDownloadingAll
}

function renderProgressMeterAfter(button, progress, meterId) {
  if (!button) {
    return
  }

  let meter = document.querySelector(`#${meterId}`)
  if (!meter) {
    meter = document.createElement('div')
    meter.id = meterId
    meter.className = 'download-progress'
    meter.innerHTML = '<div class="download-progress-bar"></div><span class="download-progress-text"></span>'
    button.insertAdjacentElement('afterend', meter)
  }

  const bar = meter.querySelector('.download-progress-bar')
  const text = meter.querySelector('.download-progress-text')
  const ratio = clamp(progress.ratio || 0, 0, 1)
  const percent = Math.round(ratio * 100)
  meter.hidden = !progress.active
  bar.style.width = `${percent}%`
  text.textContent = progress.label || `${percent}%`
}

function addSearchToHistory(query) {
  const normalized = query.trim()
  if (!normalized) {
    return
  }

  searchHistory = [normalized, ...searchHistory.filter((item) => item.toLowerCase() !== normalized.toLowerCase())].slice(
    0,
    MAX_SEARCH_HISTORY,
  )

  saveSearchHistory()
  renderSuggestions(queryInput.value)
}

function renderSuggestions(inputValue) {
  const keyword = inputValue.trim().toLowerCase()
  const matches = (keyword
    ? searchHistory.filter((item) => item.toLowerCase().includes(keyword))
    : searchHistory
  ).slice(0, MAX_VISIBLE_SUGGESTIONS)

  if (!matches.length) {
    hideSuggestions()
    return
  }

  searchSuggestions.innerHTML = matches
    .map(
      (item) =>
        `<li><button type="button" class="suggestion-item" data-value="${escapeHtml(item)}">${escapeHtml(item)}</button></li>`,
    )
    .join('')

  searchSuggestions.hidden = false
}

function hideSuggestions() {
  searchSuggestions.hidden = true
  searchSuggestions.innerHTML = ''
}

function loadAppState() {
  try {
    const raw = localStorage.getItem(APP_STATE_KEY)
    if (!raw) {
      return { playlists: [] }
    }

    const parsed = JSON.parse(raw)
    return {
      playlists: Array.isArray(parsed?.playlists) ? parsed.playlists : [],
    }
  } catch {
    return { playlists: [] }
  }
}

function saveAppState() {
  localStorage.setItem(APP_STATE_KEY, JSON.stringify({ playlists }))
}

function createPlaylist(name) {
  if (playlists.length >= MAX_PLAYLIST_COUNT) {
    window.alert(`You can keep at most ${MAX_PLAYLIST_COUNT} playlists for now.`)
    return
  }

  const playlist = {
    id: crypto.randomUUID(),
    name,
    songs: [],
  }

  playlists = [playlist, ...playlists]
  selectedPlaylistId = playlist.id
  saveAppState()
  renderPlaylists()
  setActiveView('playlists')
}

function getPlaylistById(playlistId) {
  return playlists.find((playlist) => playlist.id === playlistId) || null
}

function renamePlaylist(playlistId) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) {
    return
  }

  const nextName = window.prompt('Rename playlist', playlist.name)?.trim()
  if (!nextName) {
    return
  }

  playlist.name = nextName
  saveAppState()
  renderPlaylists()
  refreshResultAddButtons()
}

function deletePlaylist(playlistId) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) {
    return
  }

  if (!window.confirm(`Delete playlist "${playlist.name}"?`)) {
    return
  }

  playlists = playlists.filter((item) => item.id !== playlistId)
  if (selectedPlaylistId === playlistId) {
    selectedPlaylistId = playlists[0]?.id || ''
  }

  saveAppState()
  renderPlaylists()
}

function addSongToPlaylist(song, playlistId) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) {
    return
  }

  if (playlist.songs.some((item) => item.id === song.id)) {
    setStatus('That song is already in the playlist.', true)
    return
  }

  playlist.songs.push(song)
  saveAppState()
  renderPlaylists()
  refreshResultAddButtons()
}

function removeSongFromPlaylist(playlistId, songId) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) {
    return
  }

  playlist.songs = playlist.songs.filter((song) => song.id !== songId)
  saveAppState()
  renderPlaylists()
  refreshResultAddButtons()
}

function moveSongToIndex(playlistId, fromIndex, toIndex) {
  const playlist = getPlaylistById(playlistId)
  if (!playlist) {
    return
  }

  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= playlist.songs.length || toIndex >= playlist.songs.length) {
    return
  }

  const copy = [...playlist.songs]
  const [item] = copy.splice(fromIndex, 1)
  copy.splice(toIndex, 0, item)
  playlist.songs = copy
  saveAppState()
  renderPlaylists()
}

function renderPlaylists() {
  if (!playlists.length) {
    playlistList.innerHTML = '<p class="empty-state">No playlists yet.</p>'
    playlistDetail.innerHTML = '<div class="empty-state">Create your first playlist from the sidebar.</div>'
    refreshResultAddButtons()
    return
  }

  playlistList.innerHTML = playlists
    .map(
      (playlist) => `
        <button class="playlist-item ${playlist.id === selectedPlaylistId ? 'playlist-item-active' : ''}" data-playlist-id="${playlist.id}">
          <strong>${escapeHtml(playlist.name)}</strong>
          <span>${playlist.songs.length} song(s)</span>
        </button>
      `,
    )
    .join('')

  for (const button of playlistList.querySelectorAll('[data-playlist-id]')) {
    button.addEventListener('click', () => {
      selectedPlaylistId = button.getAttribute('data-playlist-id') || ''
      renderPlaylists()
    })
  }

  renderPlaylistDetail()
  refreshResultAddButtons()
  updatePlayerControlLabels()
}

function renderPlaylistDetail() {
  const playlist = getPlaylistById(selectedPlaylistId) || playlists[0] || null
  if (!playlist) {
    playlistDetail.innerHTML = '<div class="empty-state">Create or select a playlist.</div>'
    return
  }

  selectedPlaylistId = playlist.id
  const songCount = playlist.songs.length

  playlistDetail.innerHTML = `
    <div class="playlist-detail-head">
      <div>
        <label for="playlistNameInput">Playlist name</label>
        <input id="playlistNameInput" type="text" value="${escapeHtml(playlist.name)}" />
      </div>
      <div class="row playlist-actions">
        <button id="savePlaylistNameBtn" type="button">Rename</button>
        <button id="deletePlaylistBtn" type="button" class="danger-btn">Delete</button>
      </div>
    </div>

    <div class="playlist-toolbar">
      <button id="playPlaylistBtn" type="button">Play Playlist</button>
      <button id="playlistLoopBtn" type="button">${loopMode === 'off' ? 'Loop Off' : loopMode === 'playlist' ? 'Loop Playlist' : 'Loop 1'}</button>
      <button id="downloadAllPlaylistBtn" type="button" ${isDownloadingAll ? 'disabled' : ''}>${isDownloadingAll ? 'Downloading...' : 'Download All'}</button>
    </div>

    <p class="playlist-note">${songCount} song(s) in this playlist.</p>

    <ul class="playlist-songs">
      ${
        playlist.songs.length
          ? playlist.songs
              .map(
                (song, index) => {
                  const downloaded = isSongDownloaded(song.id)
                  const offlineUnavailable = isOffline && !downloaded
                  return `
                  <li class="playlist-song ${offlineUnavailable ? 'playlist-song-offline-unavailable' : ''}" data-song-index="${index}">
                    <button
                      type="button"
                      class="drag-handle"
                      data-action="drag-handle"
                      data-index="${index}"
                      draggable="true"
                      aria-label="Drag to reorder"
                      title="Drag to reorder"
                    >⋮⋮</button>
                    <button
                      type="button"
                      class="playlist-song-hitarea"
                      data-action="play-song"
                      data-index="${index}"
                      ${offlineUnavailable ? 'disabled title="Unavailable offline"' : ''}
                    >
                      <img src="${song.thumbnail}" alt="${escapeHtml(song.title)}" loading="lazy" />
                      <div class="playlist-song-main">
                        <strong>${escapeHtml(song.title)}</strong>
                        <small>${escapeHtml(song.channel)}${downloaded ? ' • downloaded' : ''}</small>
                      </div>
                    </button>
                    <div class="playlist-song-actions">
                      <button type="button" data-action="remove-song" data-index="${index}" class="danger-btn">Remove</button>
                    </div>
                  </li>
                `
                },
              )
              .join('')
          : '<li class="empty-state">No songs in this playlist yet. Add songs from Home search results.</li>'
      }
    </ul>
  `

  document.querySelector('#savePlaylistNameBtn')?.addEventListener('click', () => {
    renamePlaylist(playlist.id)
  })

  document.querySelector('#deletePlaylistBtn')?.addEventListener('click', () => deletePlaylist(playlist.id))
  document.querySelector('#playPlaylistBtn')?.addEventListener('click', () => {
    if (!playlist.songs.length) {
      return
    }
    mountPlaylistSong(playlist.id, 0, true)
  })
  document.querySelector('#playlistLoopBtn')?.addEventListener('click', () => {
    cycleLoopMode()
  })
  document.querySelector('#downloadAllPlaylistBtn')?.addEventListener('click', async () => {
    await downloadAllPlaylistSongs(playlist)
  })
  updateDownloadAllButtonUi()

  for (const button of playlistDetail.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      const action = button.getAttribute('data-action')
      const index = Number(button.getAttribute('data-index'))
      const song = playlist.songs[index]

      if (!song) {
        return
      }

      if (action === 'play-song') {
        const hitArea = button.closest('.playlist-song-hitarea')
        if (hitArea) {
          hitArea.classList.remove('playlist-song-hitarea-react')
          void hitArea.offsetWidth
          hitArea.classList.add('playlist-song-hitarea-react')
        }

        if (isOffline && !isSongDownloaded(song.id)) {
          setStatus('Track is unavailable offline. Download it first.', true)
          return
        }

        if (currentSong?.id && currentSong.id !== song.id) {
          void recordListeningEvent('skip')
        }
        mountPlaylistSong(playlist.id, index, true)
      }

      if (action === 'remove-song') {
        removeSongFromPlaylist(playlist.id, song.id)
      }
    })
  }

  for (const handle of playlistDetail.querySelectorAll('.drag-handle[data-index]')) {
    handle.addEventListener('dragstart', (event) => {
      draggingSongIndex = Number(handle.getAttribute('data-index'))
      const row = handle.closest('.playlist-song')
      row?.classList.add('playlist-song-dragging')
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', String(draggingSongIndex))
      }
    })

    handle.addEventListener('dragend', () => {
      draggingSongIndex = -1
      for (const row of playlistDetail.querySelectorAll('.playlist-song')) {
        row.classList.remove('playlist-song-dragging', 'playlist-song-drop-target')
      }
    })
  }

  for (const row of playlistDetail.querySelectorAll('.playlist-song[data-song-index]')) {
    row.addEventListener('dragover', (event) => {
      if (draggingSongIndex < 0) {
        return
      }
      event.preventDefault()
      row.classList.add('playlist-song-drop-target')
    })

    row.addEventListener('dragleave', () => {
      row.classList.remove('playlist-song-drop-target')
    })

    row.addEventListener('drop', (event) => {
      if (draggingSongIndex < 0) {
        return
      }
      event.preventDefault()
      row.classList.remove('playlist-song-drop-target')
      const toIndex = Number(row.getAttribute('data-song-index'))
      if (!Number.isFinite(toIndex)) {
        return
      }
      moveSongToIndex(playlist.id, draggingSongIndex, toIndex)
      draggingSongIndex = -1
    })
  }
}

function setActiveView(view) {
  activeView = view === 'playlists' ? 'playlists' : view === 'settings' ? 'settings' : 'home'
  homeView.hidden = activeView !== 'home'
  settingsView.hidden = activeView !== 'settings'
  playlistsView.hidden = activeView !== 'playlists'
  homeNavBtn.classList.toggle('nav-btn-active', activeView === 'home')
  playlistsNavBtn.classList.toggle('nav-btn-active', activeView === 'playlists')
  settingsNavBtn.classList.toggle('nav-btn-active', activeView === 'settings')
  pageTitle.textContent = activeView === 'home' ? 'Home' : activeView === 'settings' ? 'Settings' : 'Playlists'
  pageDescription.textContent =
    activeView === 'home'
      ? 'Search YouTube music videos, add songs to playlists, and play them from the sidebar.'
      : activeView === 'settings'
        ? 'Adjust accent hue slider to recolor the app highlight elements.'
      : 'Create, rename, reorder, import, export, and play playlists.'

  if (activeView === 'playlists') {
    renderPlaylists()
  }
}

function exportPlaylists() {
  const blob = new Blob([JSON.stringify({ playlists }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'tubify-playlists.json'
  link.click()
  URL.revokeObjectURL(url)
}

async function handleImportFile() {
  const file = importFileInput.files?.[0]
  if (!file) {
    return
  }

  try {
    const text = await file.text()
    const payload = JSON.parse(text)
    const imported = Array.isArray(payload?.playlists) ? payload.playlists : []

    playlists = imported
      .filter((playlist) => playlist && typeof playlist.name === 'string')
      .map((playlist) => ({
        id: playlist.id || crypto.randomUUID(),
        name: playlist.name,
        songs: Array.isArray(playlist.songs)
          ? playlist.songs.filter(
              (song) => song && typeof song.id === 'string' && typeof song.title === 'string' && typeof song.channel === 'string',
            )
          : [],
      }))
      .slice(0, MAX_PLAYLIST_COUNT)

    selectedPlaylistId = playlists[0]?.id || ''
    saveAppState()
    renderPlaylists()
    setActiveView('playlists')
  } catch {
    window.alert('That file is not a valid Tubify playlist export.')
  } finally {
    importFileInput.value = ''
  }
}

function addCurrentSongToSelectedPlaylist() {
  if (!currentSong) {
    return
  }

  const targetPlaylist = getPlaylistById(selectedPlaylistId) || playlists[0] || null
  if (!targetPlaylist) {
    window.alert('Create a playlist first, then add songs to it.')
    return
  }

  addSongToPlaylist(currentSong, targetPlaylist.id)
  selectedPlaylistId = targetPlaylist.id
  renderPlaylists()
  setStatus(`Added to ${targetPlaylist.name}.`, false)
}

function isSongDownloaded(videoId) {
  return Boolean(videoId && downloadedSongIds.has(videoId))
}

async function refreshDownloadedSongs() {
  if (isOffline) {
    updateNetworkIndicator()
    if (activeView === 'playlists') {
      renderPlaylistDetail()
    }
    updatePlayerControlLabels()
    return
  }

  try {
    const response = await fetch(`${BACKEND_BASE_URL}/api/downloads`)
    const payload = await response.json()

    if (!response.ok) {
      throw new Error(payload?.error || 'Failed to read local downloads.')
    }

    const ids = Array.isArray(payload?.videoIds) ? payload.videoIds : []
    downloadedSongIds = new Set(ids)
    saveDownloadedSongIds()
  } catch {
    // Keep previously known downloaded songs if backend is temporarily unavailable.
  }

  updateNetworkIndicator()
  if (activeView === 'playlists') {
    renderPlaylistDetail()
  }
  updatePlayerControlLabels()
}

function updateNetworkIndicator() {
  networkIndicator.classList.toggle('network-online', !isOffline)
  networkIndicator.classList.toggle('network-offline', isOffline)
  networkStatusText.textContent = isOffline ? 'Offline' : 'Online'
  downloadedCountText.textContent = `${downloadedSongIds.size} downloaded song(s)`
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function applyTheme(theme) {
  const nextTheme = theme === 'dark' ? 'dark' : 'light'
  document.documentElement.setAttribute('data-theme', nextTheme)
  localStorage.setItem(THEME_KEY, nextTheme)

  lightThemeBtn.classList.toggle('theme-btn-active', nextTheme === 'light')
  darkThemeBtn.classList.toggle('theme-btn-active', nextTheme === 'dark')
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

renderPlaylists()
updatePlayerControlLabels()
setActiveView('home')
updateNetworkIndicator()
void refreshDownloadedSongs()
void restoreLastPlaybackSnapshot()