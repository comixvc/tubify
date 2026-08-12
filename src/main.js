import './styles.css'

const app = document.querySelector('#app')

app.innerHTML = `
  <main class="container">
    <header class="header">
      <h1>Tubify</h1>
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

    <section class="panel">
      <h2>Player</h2>
      <div id="player" class="player player-empty">Select a track to play.</div>
    </section>
  </main>
`

const apiKeyInput = document.querySelector('#apiKey')
const saveKeyBtn = document.querySelector('#saveKeyBtn')
const queryInput = document.querySelector('#query')
const searchBtn = document.querySelector('#searchBtn')
const resultsList = document.querySelector('#results')
const playerBox = document.querySelector('#player')
const statusText = document.querySelector('#status')

const STORAGE_KEY = 'tubify-youtube-api-key'

apiKeyInput.value = localStorage.getItem(STORAGE_KEY) || ''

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

function mountPlayer(videoId, title) {
  playerBox.classList.remove('player-empty')
  playerBox.innerHTML = `
    <p class="playing">Now playing: ${escapeHtml(title || 'Track')}</p>
    <iframe
      src="https://www.youtube.com/embed/${videoId}?autoplay=1"
      title="YouTube music player"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
  `
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}