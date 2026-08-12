import './styles.css'

const app = document.querySelector('#app')

app.innerHTML = `
  <main class="app-shell">
    <div class="content-column">
      <header class="header">
        <div class="header-top">
          <h1>Tubify</h1>
          <div class="theme-switch" role="group" aria-label="Theme">
            <button id="lightThemeBtn" type="button" class="theme-btn">Light</button>
            <button id="darkThemeBtn" type="button" class="theme-btn">Dark</button>
          </div>
        </div>
        <p>Search YouTube music videos and play audio from the official embed.</p>
      </header>

      <section class="panel">
        <label for="apiKey">YouTube API Key</label>
        <div class="row">
          <input id="apiKey" type="password" placeholder="Paste API key" autocomplete="off" />
          <button id="saveKeyBtn" type="button">Save</button>
        </div>
        <small class="hint">Saved in local browser storage for this app only.</small>
      </section>

      <section class="panel">
        <label for="query">Search Music</label>
        <div class="row">
          <input id="query" type="text" placeholder="Try: lofi hip hop" />
          <button id="searchBtn" type="button">Search</button>
        </div>
        <small class="hint">Music filter uses YouTube category 10.</small>
        <p id="status" class="status" aria-live="polite"></p>
      </section>

      <section class="panel">
        <h2>Results</h2>
        <ul id="results" class="results"></ul>
      </section>
    </div>

    <aside class="panel player-sidebar">
      <h2>Player</h2>
      <div class="player-controls">
        <button id="playPauseBtn" type="button" class="control-btn" disabled>Play</button>
        <button id="loopBtn" type="button" class="control-btn" disabled>Loop Off</button>
      </div>
      <div id="player" class="player player-empty">Select a track to play.</div>
    </aside>
  </main>
`

const apiKeyInput = document.querySelector('#apiKey')
const saveKeyBtn = document.querySelector('#saveKeyBtn')
const queryInput = document.querySelector('#query')
const searchBtn = document.querySelector('#searchBtn')
const resultsList = document.querySelector('#results')
const playerBox = document.querySelector('#player')
const playPauseBtn = document.querySelector('#playPauseBtn')
const loopBtn = document.querySelector('#loopBtn')
const lightThemeBtn = document.querySelector('#lightThemeBtn')
const darkThemeBtn = document.querySelector('#darkThemeBtn')
const statusText = document.querySelector('#status')

const STORAGE_KEY = 'tubify-youtube-api-key'
const THEME_KEY = 'tubify-theme'
const YT_EMBED_BASE = 'https://www.youtube.com/embed/'

let currentVideoId = ''
let currentVideoTitle = ''
let loopEnabled = false
let isPlaying = false

apiKeyInput.value = localStorage.getItem(STORAGE_KEY) || ''

const savedTheme = localStorage.getItem(THEME_KEY) || 'light'
applyTheme(savedTheme)

lightThemeBtn.addEventListener('click', () => applyTheme('light'))
darkThemeBtn.addEventListener('click', () => applyTheme('dark'))

saveKeyBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim()
  if (!key) {
    setStatus('Enter an API key before saving.', true)
    return
  }

  localStorage.setItem(STORAGE_KEY, key)
  setStatus('API key saved.', false)
})

searchBtn.addEventListener('click', async () => {
  const key = apiKeyInput.value.trim()
  const query = queryInput.value.trim()

  if (!key) {
    setStatus('Missing API key. Add one above.', true)
    return
  }

  if (!query) {
    setStatus('Type a search query first.', true)
    return
  }

  setStatus('Searching music videos...', false)
  resultsList.innerHTML = ''

  try {
    const videos = await searchMusicVideos({ key, query })
    renderResults(videos)
    setStatus(`Found ${videos.length} result(s).`, false)
  } catch (error) {
    setStatus(error.message || 'Search failed.', true)
  }
})

playPauseBtn.addEventListener('click', () => {
  if (!currentVideoId) {
    return
  }

  sendPlayerCommand(isPlaying ? 'pauseVideo' : 'playVideo')
  isPlaying = !isPlaying
  playPauseBtn.textContent = isPlaying ? 'Pause' : 'Play'
})

loopBtn.addEventListener('click', () => {
  if (!currentVideoId) {
    return
  }

  loopEnabled = !loopEnabled
  loopBtn.textContent = loopEnabled ? 'Loop On' : 'Loop Off'
  mountPlayer(currentVideoId, currentVideoTitle, isPlaying)
})

function setStatus(message, isError) {
  statusText.textContent = message
  statusText.classList.toggle('status-error', isError)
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

  return (payload.items || []).map((item) => ({
    id: item.id.videoId,
    title: item.snippet.title,
    channel: item.snippet.channelTitle,
    thumbnail: item.snippet.thumbnails?.medium?.url || '',
  }))
}

function renderResults(videos) {
  if (!videos.length) {
    resultsList.innerHTML = '<li class="empty">No music videos found for this query.</li>'
    return
  }

  resultsList.innerHTML = videos
    .map(
      (video) => `
      <li>
        <button class="track" data-video-id="${video.id}" data-title="${escapeHtml(video.title)}">
          <img src="${video.thumbnail}" alt="${escapeHtml(video.title)}" loading="lazy" />
          <span>
            <strong>${escapeHtml(video.title)}</strong>
            <small>${escapeHtml(video.channel)}</small>
          </span>
        </button>
      </li>
    `,
    )
    .join('')

  for (const button of resultsList.querySelectorAll('.track')) {
    button.addEventListener('click', () => {
      const videoId = button.getAttribute('data-video-id')
      const title = button.getAttribute('data-title')
      mountPlayer(videoId, title)
    })
  }
}

function mountPlayer(videoId, title, shouldAutoplay = true) {
  currentVideoId = videoId
  currentVideoTitle = title || 'Track'
  isPlaying = shouldAutoplay

  playPauseBtn.disabled = false
  loopBtn.disabled = false
  playPauseBtn.textContent = isPlaying ? 'Pause' : 'Play'
  loopBtn.textContent = loopEnabled ? 'Loop On' : 'Loop Off'

  const params = new URLSearchParams({
    autoplay: autoplayParam(isPlaying),
    enablejsapi: '1',
  })

  if (loopEnabled) {
    params.set('loop', '1')
    params.set('playlist', videoId)
  }

  playerBox.classList.remove('player-empty')
  playerBox.innerHTML = `
    <p class="playing">Now playing: ${escapeHtml(currentVideoTitle)}</p>
    <iframe
      id="ytPlayerFrame"
      src="${YT_EMBED_BASE}${videoId}?${params.toString()}"
      title="YouTube music player"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
  `
}

function sendPlayerCommand(funcName) {
  const frame = document.querySelector('#ytPlayerFrame')
  const contentWindow = frame?.contentWindow

  if (!contentWindow) {
    return
  }

  contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: funcName,
      args: [],
    }),
    '*',
  )
}

function autoplayParam(playing) {
  return playing ? '1' : '0'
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