import Database from 'better-sqlite3'
import { promises as fs } from 'fs'
import path from 'path'

const CACHE_KEY = 'main'
const CACHE_TTL_MS = 6 * 60 * 60 * 1000
const HALF_LIFE_MS = 30 * 24 * 60 * 60 * 1000
const MAX_HISTORY_LOOKBACK = 80
const RECOMMENDATION_RESHOW_COOLDOWN_COUNT = 50
const MAX_AUTOPLAY_RECOMMENDATION_DURATION_SECONDS = 5 * 60
const PLAYLIST_PREFERENCE_BOOST = 2.5

const EVENT_WEIGHTS = {
  play: 1,
  complete: 4,
  like: 6,
  dislike: -10,
  unlike: -6,
}

export async function createRecommendationService({ databasePath }) {
  await fs.mkdir(path.dirname(databasePath), { recursive: true })
  const db = new Database(databasePath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  initSchema(db)

  const statements = {
    upsertSong: db.prepare(`
      INSERT INTO songs (
        youtube_video_id,
        title,
        channel_id,
        channel_name,
        category,
        language,
        tags,
        published_at,
        thumbnail_url,
        duration,
        created_at,
        last_seen_at
      ) VALUES (
        @youtube_video_id,
        @title,
        @channel_id,
        @channel_name,
        @category,
        @language,
        @tags,
        @published_at,
        @thumbnail_url,
        @duration,
        @created_at,
        @last_seen_at
      )
      ON CONFLICT(youtube_video_id) DO UPDATE SET
        title = excluded.title,
        channel_id = excluded.channel_id,
        channel_name = excluded.channel_name,
        category = excluded.category,
        language = excluded.language,
        tags = excluded.tags,
        published_at = excluded.published_at,
        thumbnail_url = excluded.thumbnail_url,
        duration = excluded.duration,
        last_seen_at = excluded.last_seen_at
    `),
    insertEvent: db.prepare(`
      INSERT INTO listening_events (
        youtube_video_id,
        event_type,
        seconds_played,
        completion_ratio,
        timestamp
      ) VALUES (
        @youtube_video_id,
        @event_type,
        @seconds_played,
        @completion_ratio,
        @timestamp
      )
    `),
    selectSong: db.prepare('SELECT * FROM songs WHERE youtube_video_id = ?'),
    selectPreferences: db.prepare('SELECT * FROM user_preferences ORDER BY updated_at DESC'),
    selectHistory: db.prepare('SELECT * FROM listening_events ORDER BY timestamp DESC LIMIT ?'),
    selectRecentRecommendations: db.prepare(
      'SELECT * FROM recommendation_history ORDER BY shown_at DESC LIMIT ?',
    ),
    selectCache: db.prepare('SELECT * FROM recommendation_cache WHERE cache_key = ?'),
    upsertCache: db.prepare(`
      INSERT INTO recommendation_cache (cache_key, payload, generated_at, dirty)
      VALUES (?, ?, ?, 0)
      ON CONFLICT(cache_key) DO UPDATE SET
        payload = excluded.payload,
        generated_at = excluded.generated_at,
        dirty = 0
    `),
    markCacheDirty: db.prepare('UPDATE recommendation_cache SET dirty = 1 WHERE cache_key = ?'),
    insertRecommendationHistory: db.prepare(`
      INSERT INTO recommendation_history (youtube_video_id, score, shown_at, played)
      VALUES (?, ?, ?, 0)
    `),
    markPlayedHistory: db.prepare(`
      UPDATE recommendation_history
      SET played = 1
      WHERE youtube_video_id = ?
    `),
    upsertPreference: db.prepare(`
      INSERT INTO user_preferences (preference_type, preference_value, score, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(preference_type, preference_value) DO UPDATE SET
        score = excluded.score,
        updated_at = excluded.updated_at
    `),
    selectPreference: db.prepare(
      'SELECT score, updated_at FROM user_preferences WHERE preference_type = ? AND preference_value = ?',
    ),
    deletePreference: db.prepare('DELETE FROM user_preferences WHERE preference_type = ? AND preference_value = ?'),
    touchedPreferenceTypes: db.prepare('SELECT DISTINCT preference_type FROM user_preferences'),
    clearRecommendations: db.prepare('DELETE FROM recommendation_history WHERE shown_at < ?'),
  }

  return {
    async recordEvent(payload = {}) {
      return recordEvent(db, statements, payload)
    },
    async getPreferences() {
      return getPreferences(db, statements)
    },
    async getHistory() {
      return getHistory(db, statements)
    },
    async getRecommendations({ apiKey, currentVideoId = '', limit = 20, forceRefresh = false, searchSource = 'api', excludeVideoIds = [], preferredVideoIds = [] } = {}) {
      return getRecommendations(db, statements, {
        apiKey,
        currentVideoId,
        limit,
        forceRefresh,
        searchSource,
        excludeVideoIds,
        preferredVideoIds,
      })
    },
    async refreshRecommendations(options = {}) {
      return getRecommendations(db, statements, {
        ...options,
        forceRefresh: true,
      })
    },
  }
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS songs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      youtube_video_id TEXT NOT NULL UNIQUE,
      title TEXT,
      channel_id TEXT,
      channel_name TEXT,
      category TEXT,
      language TEXT,
      tags TEXT,
      published_at TEXT,
      thumbnail_url TEXT,
      duration INTEGER,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS listening_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      youtube_video_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      seconds_played INTEGER NOT NULL DEFAULT 0,
      completion_ratio REAL NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      preference_type TEXT NOT NULL,
      preference_value TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(preference_type, preference_value)
    );

    CREATE TABLE IF NOT EXISTS recommendation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      youtube_video_id TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      shown_at TEXT NOT NULL,
      played INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recommendation_cache (
      cache_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      dirty INTEGER NOT NULL DEFAULT 1
    );

    CREATE INDEX IF NOT EXISTS idx_events_video_id ON listening_events(youtube_video_id);
    CREATE INDEX IF NOT EXISTS idx_preferences_type ON user_preferences(preference_type, score DESC);
    CREATE INDEX IF NOT EXISTS idx_history_video_id ON recommendation_history(youtube_video_id, shown_at DESC);
    CREATE INDEX IF NOT EXISTS idx_cache_dirty ON recommendation_cache(dirty, generated_at DESC);
  `)
}

async function recordEvent(db, statements, payload) {
  const videoId = normalizeVideoId(payload.videoId)
  const eventType = normalizeEventType(payload.event)
  if (!videoId || !eventType) {
    throw new Error('Invalid event payload.')
  }

  const secondsPlayed = clampInteger(Number(payload.secondsPlayed || 0), 0, 24 * 60 * 60)
  const completionRatio = clampFloat(Number(payload.completionRatio || 0), 0, 1)
  const timestamp = new Date().toISOString()
  const apiKey = `${payload.apiKey || ''}`.trim()

  let song = normalizeSongPayload(payload.song, videoId)
  if ((!song.title || !song.channelName || !song.tags.length || !song.category || !song.language) && apiKey) {
    const fetched = await fetchVideoMetadata(apiKey, videoId)
    song = mergeSongMetadata(song, fetched)
  }

  upsertSong(statements, song, timestamp)

  statements.insertEvent.run({
    youtube_video_id: videoId,
    event_type: eventType,
    seconds_played: secondsPlayed,
    completion_ratio: completionRatio,
    timestamp,
  })

  const weight = getBehaviorWeight(eventType, secondsPlayed, completionRatio)
  if (weight !== 0) {
    updatePreferences(db, statements, song, weight, timestamp)
  }

  if (eventType === 'complete' || eventType === 'like') {
    statements.markPlayedHistory.run(videoId)
  }

  statements.markCacheDirty.run(`${CACHE_KEY}:api`)
  statements.markCacheDirty.run(`${CACHE_KEY}:web`)

  return {
    ok: true,
    song,
    eventType,
    weight,
  }
}

function getPreferences(db, statements) {
  const now = Date.now()
  return statements.selectPreferences.all().map((row) => {
    const updatedAt = Date.parse(row.updated_at) || now
    const effectiveScore = row.score * decayFactor(updatedAt, now)
    return {
      id: row.id,
      preferenceType: row.preference_type,
      preferenceValue: row.preference_value,
      score: roundNumber(effectiveScore),
      updatedAt: row.updated_at,
    }
  })
}

function getHistory(db, statements) {
  const events = statements.selectHistory.all(MAX_HISTORY_LOOKBACK)
  return events.map((event) => ({
    id: event.id,
    videoId: event.youtube_video_id,
    event: event.event_type,
    secondsPlayed: event.seconds_played,
    completionRatio: event.completion_ratio,
    timestamp: event.timestamp,
  }))
}

async function getRecommendations(db, statements, { apiKey, currentVideoId = '', limit = 20, forceRefresh = false, searchSource = 'api', excludeVideoIds = [], preferredVideoIds = [] } = {}) {
  const normalizedLimit = clampInteger(Number(limit || 20), 1, 40)
  const normalizedCurrentVideoId = normalizeVideoId(currentVideoId)
  const normalizedExcludedVideoIds = normalizeExcludedVideoIds(excludeVideoIds)
  const normalizedPreferredVideoIds = normalizeExcludedVideoIds(preferredVideoIds)
  const source = normalizeRecommendationSource(searchSource)
  const cacheKey = `${CACHE_KEY}:${source}`
  const now = Date.now()

  const cached = statements.selectCache.get(cacheKey)
  if (!forceRefresh && cached && Number(cached.dirty) === 0 && now - Date.parse(cached.generated_at) < CACHE_TTL_MS) {
    const cooldownBlockedIds = getCooldownBlockedIds(statements)
    const cachedRecommendations = safeParseJson(cached.payload, [])
    const filteredCached = filterAndTrimRecommendations(
      cachedRecommendations.filter((item) => !cooldownBlockedIds.has(item.videoId)),
      normalizedCurrentVideoId,
      normalizedLimit,
      normalizedExcludedVideoIds,
    )
    persistRecommendationHistory(db, statements, filteredCached)
    return filteredCached
  }

  if (source === 'api' && !apiKey) {
    if (cached?.payload) {
      const cooldownBlockedIds = getCooldownBlockedIds(statements)
      const filteredCached = filterAndTrimRecommendations(
        safeParseJson(cached.payload, []).filter((item) => !cooldownBlockedIds.has(item.videoId)),
        normalizedCurrentVideoId,
        normalizedLimit,
        normalizedExcludedVideoIds,
      )
      persistRecommendationHistory(db, statements, filteredCached)
      return filteredCached
    }
    throw new Error('Missing YouTube API key for recommendations.')
  }

  const preferences = getPreferences(db, statements)
  const recentHistory = statements.selectRecentRecommendations.all(MAX_HISTORY_LOOKBACK)
  const cooldownWindow = recentHistory.slice(0, RECOMMENDATION_RESHOW_COOLDOWN_COUNT)
  const recentShownIds = new Set(cooldownWindow.map((row) => row.youtube_video_id))
  if (normalizedCurrentVideoId) {
    recentShownIds.add(normalizedCurrentVideoId)
  }
  for (const excludedVideoId of normalizedExcludedVideoIds) {
    recentShownIds.add(excludedVideoId)
  }

  const candidateQueries = buildCandidateQueries(preferences)
  const candidateMap = new Map()

  for (const query of candidateQueries) {
    const items = source === 'web'
      ? await searchYouTubeWebVideos(query.query)
      : await searchYouTubeVideos(apiKey, query.query)
    for (const item of items) {
      if (!item?.videoId || recentShownIds.has(item.videoId) || candidateMap.has(item.videoId)) {
        continue
      }
      candidateMap.set(item.videoId, {
        videoId: item.videoId,
        querySource: query,
        searchSnippet: item,
      })
    }
  }

  const candidateIds = [...candidateMap.keys()]
  if (!candidateIds.length) {
    throw new Error('No recommendation candidates were found.')
  }

  const metadataMap = apiKey ? await fetchVideoMetadataBatch(apiKey, candidateIds) : new Map()
  const rankedCandidates = candidateIds
    .map((videoId) => {
      const candidate = candidateMap.get(videoId)
      const metadata = metadataMap.get(videoId) || {}
      return scoreCandidate({
        videoId,
        metadata,
        searchSnippet: candidate.searchSnippet,
        querySource: candidate.querySource,
        preferences,
        recentHistory,
        recentShownIds,
        preferredVideoIds: normalizedPreferredVideoIds,
      })
    })
    .filter(Boolean)

  rankedCandidates.sort((a, b) => {
    if (b.bucketRank !== a.bucketRank) {
      return a.bucketRank - b.bucketRank
    }

    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore
    }

    return a.videoId.localeCompare(b.videoId)
  })

  const selected = selectWithExplorationMix(rankedCandidates, normalizedLimit)
  const response = selected.map((candidate) => ({
    videoId: candidate.videoId,
    title: candidate.title,
    channel: candidate.channel,
    thumbnail: candidate.thumbnail,
    score: roundNumber(candidate.finalScore),
    reason: candidate.reason,
    song: {
      id: candidate.videoId,
      title: candidate.title,
      channel: candidate.channel,
      thumbnail: candidate.thumbnail,
    },
  }))

  statements.upsertCache.run(cacheKey, JSON.stringify(response), new Date().toISOString())
  const filteredResponse = filterAndTrimRecommendations(response, normalizedCurrentVideoId, normalizedLimit, normalizedExcludedVideoIds)
  persistRecommendationHistory(db, statements, filteredResponse)

  return filteredResponse
}

function persistRecommendationHistory(db, statements, recommendations) {
  if (!Array.isArray(recommendations) || !recommendations.length) {
    return
  }

  db.transaction((items) => {
    const shownAt = new Date().toISOString()
    for (const item of items) {
      statements.insertRecommendationHistory.run(item.videoId, roundNumber(item.score || 0), shownAt)
    }
  })(recommendations)
}

function getCooldownBlockedIds(statements) {
  const recentHistory = statements.selectRecentRecommendations.all(RECOMMENDATION_RESHOW_COOLDOWN_COUNT)
  return new Set(recentHistory.map((row) => row.youtube_video_id).filter(Boolean))
}

function normalizeRecommendationSource(source) {
  return `${source || ''}`.toLowerCase() === 'web' ? 'web' : 'api'
}

function upsertSong(statements, song, timestamp) {
  statements.upsertSong.run({
    youtube_video_id: song.youtubeVideoId,
    title: song.title || '',
    channel_id: song.channelId || '',
    channel_name: song.channelName || '',
    category: song.category || '',
    language: song.language || '',
    tags: JSON.stringify(song.tags || []),
    published_at: song.publishedAt || '',
    thumbnail_url: song.thumbnailUrl || '',
    duration: Number.isFinite(song.duration) ? Math.max(0, Math.floor(song.duration)) : 0,
    created_at: timestamp,
    last_seen_at: timestamp,
  })
}

function updatePreferences(db, statements, song, weight, timestamp) {
  const normalizedFeatures = buildPreferenceFeatures(song)
  db.transaction((features) => {
    for (const feature of features) {
      const existing = statements.selectPreference.get(feature.type, feature.value)
      const decayedScore = existing ? existing.score * decayFactor(Date.parse(existing.updated_at) || Date.now(), Date.now()) : 0
      const delta = weight * feature.multiplier
      const nextScore = roundNumber(decayedScore + delta)
      if (Math.abs(nextScore) < 0.01) {
        statements.deletePreference.run(feature.type, feature.value)
        continue
      }

      statements.upsertPreference.run(feature.type, feature.value, nextScore, timestamp)
    }
  })(normalizedFeatures)
}

function buildPreferenceFeatures(song) {
  const features = []
  const channelName = normalizePreferenceValue(song.channelName)
  const title = normalizePreferenceValue(song.title)
  const category = normalizePreferenceValue(song.category)
  const language = normalizePreferenceValue(song.language)
  const tags = Array.isArray(song.tags) ? song.tags : []

  if (channelName) {
    features.push({ type: 'artist', value: channelName, multiplier: 1 })
  }
  if (title) {
    features.push({ type: 'title', value: title, multiplier: 0.6 })
  }
  if (category) {
    features.push({ type: 'category', value: category, multiplier: 0.2 })
  }
  if (language) {
    features.push({ type: 'language', value: language, multiplier: 0.5 })
  }
  for (const tag of tags) {
    const normalizedTag = normalizePreferenceValue(tag)
    if (normalizedTag) {
      features.push({ type: 'tag', value: normalizedTag, multiplier: 0.3 })
    }
  }

  return features
}

function getBehaviorWeight(eventType, secondsPlayed, completionRatio) {
  if (eventType === 'skip') {
    if (secondsPlayed < 10) {
      return -3
    }
    if (secondsPlayed < 30) {
      return -2
    }
    if (completionRatio >= 0.5) {
      return -1
    }
    return -1
  }

  if (eventType === 'play') {
    let weight = EVENT_WEIGHTS.play
    if (completionRatio >= 0.9) {
      weight += 2
    } else if (completionRatio >= 0.7) {
      weight += 1
    } else if (completionRatio >= 0.3) {
      weight += 0.5
    }
    return weight
  }

  return EVENT_WEIGHTS[eventType] || 0
}

function buildCandidateQueries(preferences) {
  const ranked = preferences
    .map((item) => ({
      ...item,
      absScore: Math.abs(item.score),
    }))
    .filter((item) => item.absScore > 0.01)
    .sort((a, b) => b.absScore - a.absScore)

  const topArtists = ranked.filter((item) => item.preferenceType === 'artist').slice(0, 3)
  const topTags = ranked.filter((item) => item.preferenceType === 'tag').slice(0, 5)
  const topLanguages = ranked.filter((item) => item.preferenceType === 'language').slice(0, 2)
  const topCategories = ranked.filter((item) => item.preferenceType === 'category').slice(0, 2)
  const topTitles = ranked.filter((item) => item.preferenceType === 'title').slice(0, 2)

  const queries = []
  const addQuery = (query, sourceType, preferenceValue, score) => {
    const normalized = `${query || ''}`.trim()
    if (!normalized || queries.some((item) => item.query === normalized)) {
      return
    }
    queries.push({ query: normalized, sourceType, preferenceValue, score })
  }

  for (const item of topArtists) {
    addQuery(item.preferenceValue, item.preferenceType, item.preferenceValue, item.score)
  }
  for (const item of topTags) {
    addQuery(item.preferenceValue, item.preferenceType, item.preferenceValue, item.score)
  }
  for (const item of topLanguages) {
    addQuery(`${item.preferenceValue} music`, item.preferenceType, item.preferenceValue, item.score)
  }
  for (const item of topCategories) {
    addQuery(item.preferenceValue, item.preferenceType, item.preferenceValue, item.score)
  }
  for (const item of topTitles) {
    addQuery(item.preferenceValue, item.preferenceType, item.preferenceValue, item.score)
  }

  if (!queries.length) {
    addQuery('music', 'fallback', 'music', 0)
    addQuery('official audio', 'fallback', 'official audio', 0)
  }

  const lowerTier = ranked.slice(5, 10)
  for (const item of lowerTier) {
    addQuery(item.preferenceValue, `${item.preferenceType}-explore`, item.preferenceValue, item.score)
  }

  return queries.slice(0, 10)
}

async function searchYouTubeVideos(apiKey, query) {
  const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search')
  searchUrl.searchParams.set('part', 'snippet')
  searchUrl.searchParams.set('type', 'video')
  searchUrl.searchParams.set('videoEmbeddable', 'true')
  searchUrl.searchParams.set('videoCategoryId', '10')
  searchUrl.searchParams.set('maxResults', '10')
  searchUrl.searchParams.set('q', query)
  searchUrl.searchParams.set('key', apiKey)

  const response = await fetch(searchUrl)
  const payload = await response.json()
  if (!response.ok) {
    throw new Error(payload?.error?.message || 'YouTube search failed.')
  }

  return (payload.items || [])
    .map((item) => ({
      videoId: item.id?.videoId || '',
      title: item.snippet?.title || '',
      channel: item.snippet?.channelTitle || '',
      thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
      publishedAt: item.snippet?.publishedAt || '',
      sourceQuery: query,
    }))
    .filter((item) => item.videoId && !isShortFormVideo(item))
}

async function searchYouTubeWebVideos(query) {
  const url = new URL('https://www.youtube.com/results')
  url.searchParams.set('search_query', `${query} music`)
  url.searchParams.set('sp', 'EgIQAQ==')

  const response = await fetch(url, {
    headers: {
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
  })

  if (!response.ok) {
    throw new Error(`YouTube web search failed (${response.status}).`)
  }

  const html = await response.text()
  const initialData = extractYouTubeInitialData(html)
  if (!initialData) {
    throw new Error('Failed to parse YouTube web search response.')
  }

  const renderers = []
  collectVideoRenderers(initialData, renderers, 80)

  return renderers
    .map((renderer) => mapVideoRenderer(renderer))
    .filter((item) => item?.videoId && !isShortFormVideo(item))
}

function extractYouTubeInitialData(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = ']
  for (const marker of markers) {
    const start = html.indexOf(marker)
    if (start < 0) {
      continue
    }

    const json = extractJsonObject(html, start + marker.length)
    if (!json) {
      continue
    }

    try {
      return JSON.parse(json)
    } catch {
      // Try next marker.
    }
  }

  return null
}

function extractJsonObject(source, startIndex) {
  const firstBrace = source.indexOf('{', startIndex)
  if (firstBrace < 0) {
    return null
  }

  let depth = 0
  let inString = false
  let escaped = false

  for (let index = firstBrace; index < source.length; index += 1) {
    const char = source[index]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
      continue
    }

    if (char === '"') {
      inString = true
      continue
    }

    if (char === '{') {
      depth += 1
      continue
    }

    if (char === '}') {
      depth -= 1
      if (depth === 0) {
        return source.slice(firstBrace, index + 1)
      }
    }
  }

  return null
}

function collectVideoRenderers(node, output, maxResults) {
  if (!node || output.length >= maxResults) {
    return
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      if (output.length >= maxResults) {
        break
      }
      collectVideoRenderers(item, output, maxResults)
    }
    return
  }

  if (typeof node !== 'object') {
    return
  }

  if (node.videoRenderer) {
    output.push(node.videoRenderer)
  }

  for (const value of Object.values(node)) {
    if (output.length >= maxResults) {
      break
    }
    collectVideoRenderers(value, output, maxResults)
  }
}

function mapVideoRenderer(renderer) {
  const videoId = normalizeVideoId(renderer?.videoId || '')
  if (!videoId) {
    return null
  }

  const thumbs = Array.isArray(renderer?.thumbnail?.thumbnails) ? renderer.thumbnail.thumbnails : []
  const bestThumb = thumbs[thumbs.length - 1] || thumbs[0] || {}
  const title = readRendererText(renderer?.title)
  if (!title) {
    return null
  }

  return {
    videoId,
    title,
    channel: readRendererText(renderer?.ownerText) || readRendererText(renderer?.longBylineText) || 'YouTube',
    thumbnail: bestThumb.url || '',
    thumbnailWidth: Number(bestThumb.width || 0),
    thumbnailHeight: Number(bestThumb.height || 0),
    durationSeconds: parseClockDurationToSeconds(readRendererText(renderer?.lengthText)),
    badgeText: readRendererText(renderer?.headline),
    publishedAt: '',
  }
}

function readRendererText(node) {
  if (!node) {
    return ''
  }
  if (typeof node.simpleText === 'string') {
    return node.simpleText
  }
  if (Array.isArray(node.runs)) {
    return node.runs.map((run) => run?.text || '').join('').trim()
  }
  return ''
}

function parseClockDurationToSeconds(value) {
  const text = `${value || ''}`.trim()
  if (!text) {
    return 0
  }

  const parts = text.split(':').map((part) => Number(part.trim()))
  if (!parts.length || parts.some((part) => !Number.isFinite(part) || part < 0)) {
    return 0
  }

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1]
  }
  if (parts.length === 1) {
    return parts[0]
  }
  return 0
}

async function fetchVideoMetadata(apiKey, videoId) {
  const metadataMap = await fetchVideoMetadataBatch(apiKey, [videoId])
  return metadataMap.get(videoId) || {}
}

async function fetchVideoMetadataBatch(apiKey, videoIds) {
  const ids = [...new Set(videoIds.map(normalizeVideoId).filter(Boolean))]
  const metadataMap = new Map()
  if (!ids.length) {
    return metadataMap
  }

  const chunkSize = 50
  for (let index = 0; index < ids.length; index += chunkSize) {
    const chunk = ids.slice(index, index + chunkSize)
    const url = new URL('https://www.googleapis.com/youtube/v3/videos')
    url.searchParams.set('part', 'snippet,contentDetails')
    url.searchParams.set('id', chunk.join(','))
    url.searchParams.set('key', apiKey)

    const response = await fetch(url)
    const payload = await response.json()
    if (!response.ok) {
      throw new Error(payload?.error?.message || 'YouTube video metadata lookup failed.')
    }

    for (const item of payload.items || []) {
      const videoId = item.id || ''
      metadataMap.set(videoId, {
        videoId,
        title: item.snippet?.title || '',
        channelId: item.snippet?.channelId || '',
        channelName: item.snippet?.channelTitle || '',
        category: item.snippet?.categoryId || '',
        language: item.snippet?.defaultAudioLanguage || item.snippet?.defaultLanguage || inferLanguage(item.snippet?.title, item.snippet?.channelTitle),
        tags: Array.isArray(item.snippet?.tags) ? item.snippet.tags : [],
        publishedAt: item.snippet?.publishedAt || '',
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
        duration: parseIsoDuration(item.contentDetails?.duration || ''),
      })
    }
  }

  return metadataMap
}

function scoreCandidate({ videoId, metadata, searchSnippet, querySource, preferences, recentHistory, recentShownIds, preferredVideoIds = new Set() }) {
  const title = metadata.title || searchSnippet.title || ''
  const channel = metadata.channelName || searchSnippet.channel || ''
  const thumbnail = metadata.thumbnailUrl || searchSnippet.thumbnail || ''
  const durationSeconds = Number(metadata.duration || searchSnippet.durationSeconds || 0)

  // Keep autoplay recommendations short enough for continuous listening sessions.
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > MAX_AUTOPLAY_RECOMMENDATION_DURATION_SECONDS) {
    return null
  }

  const tags = Array.isArray(metadata.tags) ? metadata.tags : []
  const category = normalizePreferenceValue(metadata.category || '')
  const language = normalizePreferenceValue(metadata.language || '')
  const titleWords = tokenize(title)
  const channelWords = tokenize(channel)
  const candidateTokens = new Set([...titleWords, ...channelWords, ...tags.map((tag) => normalizePreferenceValue(tag)).filter(Boolean)])

  const artistScore = getMatchScore('artist', channel, preferences, title)
  const titleScore = getMatchScore('title', title, preferences, title)
  const categoryScore = getMatchScore('category', category, preferences, category)
  const languageScore = getMatchScore('language', language, preferences, language)
  const tagScore = getTagScore(tags, titleWords, preferences)
  const behaviorSimilarity = getBehaviorSimilarity(candidateTokens, recentHistory, preferences)
  const freshnessBonus = getFreshnessBonus(metadata.publishedAt || searchSnippet.publishedAt || '')
  const repetitionPenalty = getRepetitionPenalty(videoId, recentShownIds)
  const playlistAffinityScore = preferredVideoIds.has(videoId) ? 1 : 0

  const finalScore =
    artistScore * 5 +
    tagScore * 3 +
    languageScore * 2 +
    categoryScore * 1 +
    behaviorSimilarity * 3 +
    playlistAffinityScore * PLAYLIST_PREFERENCE_BOOST +
    freshnessBonus * 1 -
    repetitionPenalty * 4 +
    titleScore * 1.5

  const topReason = buildReason({ artistScore, tagScore, languageScore, categoryScore, titleScore, channel, title })
  const bucketRank = getBucketRank({ artistScore, tagScore, languageScore, categoryScore, behaviorSimilarity, finalScore })
  const matchedPreference = pickBestPreference({ artistScore, tagScore, languageScore, categoryScore, titleScore, preferences, channel, title, tags })

  if (finalScore <= 0) {
    return null
  }

  return {
    videoId,
    title,
    channel,
    thumbnail,
    artistScore,
    tagScore,
    languageScore,
    categoryScore,
    behaviorSimilarity,
    freshnessBonus,
    repetitionPenalty,
    playlistAffinityScore,
    titleScore,
    finalScore,
    bucketRank,
    reason: topReason,
    matchedPreference,
    querySource,
  }
}

function selectWithExplorationMix(candidates, limit) {
  const exploitTarget = Math.max(1, Math.round(limit * 0.7))
  const relatedTarget = Math.max(1, Math.round(limit * 0.2))
  const explorationTarget = Math.max(1, limit - exploitTarget - relatedTarget)

  const exploit = candidates.filter((item) => item.bucketRank === 0)
  const related = candidates.filter((item) => item.bucketRank === 1)
  const exploration = candidates.filter((item) => item.bucketRank >= 2)

  const selected = [
    ...exploit.slice(0, exploitTarget),
    ...related.slice(0, relatedTarget),
    ...exploration.slice(0, explorationTarget),
  ]

  if (selected.length < limit) {
    const seen = new Set(selected.map((item) => item.videoId))
    for (const candidate of candidates) {
      if (selected.length >= limit) {
        break
      }
      if (seen.has(candidate.videoId)) {
        continue
      }
      selected.push(candidate)
      seen.add(candidate.videoId)
    }
  }

  return selected.slice(0, limit)
}

function getMatchScore(type, value, preferences, fallbackText = '') {
  const normalizedValue = normalizePreferenceValue(value)
  if (!normalizedValue) {
    return 0
  }

  let bestScore = 0
  for (const preference of preferences) {
    if (preference.preferenceType !== type) {
      continue
    }
    if (normalizedValue.includes(preference.preferenceValue) || preference.preferenceValue.includes(normalizedValue)) {
      bestScore = Math.max(bestScore, preference.score)
    }
  }

  if (bestScore > 0) {
    return normalizeScore(bestScore)
  }

  const tokens = tokenize(fallbackText)
  for (const preference of preferences) {
    if (preference.preferenceType !== type) {
      continue
    }
    if (tokens.some((token) => token === preference.preferenceValue)) {
      bestScore = Math.max(bestScore, preference.score)
    }
  }

  return normalizeScore(bestScore)
}

function getTagScore(tags, titleWords, preferences) {
  const normalizedTags = tags.map((tag) => normalizePreferenceValue(tag)).filter(Boolean)
  let bestScore = 0

  for (const preference of preferences) {
    if (preference.preferenceType !== 'tag') {
      continue
    }
    if (
      normalizedTags.some((tag) => tag.includes(preference.preferenceValue) || preference.preferenceValue.includes(tag)) ||
      titleWords.some((word) => word === preference.preferenceValue)
    ) {
      bestScore = Math.max(bestScore, preference.score)
    }
  }

  return normalizeScore(bestScore)
}

function getBehaviorSimilarity(candidateTokens, recentHistory, preferences) {
  const recentSongs = recentHistory.slice(0, 15)
  let score = 0

  for (const event of recentSongs) {
    const tokens = tokenize(`${event.youtube_video_id} ${event.event_type}`)
    if (tokens.some((token) => candidateTokens.has(token))) {
      score = Math.max(score, 0.4)
    }
  }

  for (const preference of preferences) {
    if (preference.score <= 0) {
      continue
    }
    if (candidateTokens.has(preference.preferenceValue)) {
      score = Math.max(score, normalizeScore(preference.score))
    }
  }

  return score
}

function getFreshnessBonus(publishedAt) {
  if (!publishedAt) {
    return 0.2
  }

  const ageDays = Math.max(0, (Date.now() - Date.parse(publishedAt)) / (24 * 60 * 60 * 1000))
  return clampFloat(1 - ageDays / 180, 0, 1)
}

function getRepetitionPenalty(videoId, recentShownIds) {
  return recentShownIds.has(videoId) ? 1 : 0
}

function getBucketRank({ artistScore, tagScore, languageScore, categoryScore, behaviorSimilarity, finalScore }) {
  const strongestSignal = Math.max(artistScore, tagScore, languageScore, categoryScore, behaviorSimilarity)
  if (strongestSignal >= 0.75 || finalScore >= 8) {
    return 0
  }
  if (strongestSignal >= 0.4 || finalScore >= 3) {
    return 1
  }
  return 2
}

function pickBestPreference({ artistScore, tagScore, languageScore, categoryScore, titleScore, channel, title, tags }) {
  const candidates = []
  if (artistScore > 0) {
    candidates.push({ type: 'artist', value: normalizePreferenceValue(channel), score: artistScore })
  }
  if (tagScore > 0) {
    const matchedTag = tags.map((tag) => normalizePreferenceValue(tag)).find(Boolean) || normalizePreferenceValue(title)
    candidates.push({ type: 'tag', value: matchedTag, score: tagScore })
  }
  if (languageScore > 0) {
    candidates.push({ type: 'language', value: normalizePreferenceValue(title), score: languageScore })
  }
  if (categoryScore > 0) {
    candidates.push({ type: 'category', value: normalizePreferenceValue(title), score: categoryScore })
  }
  if (titleScore > 0) {
    candidates.push({ type: 'title', value: normalizePreferenceValue(title), score: titleScore })
  }

  candidates.sort((a, b) => b.score - a.score)
  return candidates[0] || null
}

function buildReason({ artistScore, tagScore, languageScore, categoryScore, titleScore, channel, title }) {
  const topPreference = pickBestPreference({ artistScore, tagScore, languageScore, categoryScore, titleScore, channel, title, tags: [] })
  if (!topPreference) {
    return 'Based on your recent listening.'
  }

  if (topPreference.type === 'artist' && topPreference.value) {
    return `Because you listen to ${topPreference.value}`
  }
  if (topPreference.type === 'tag' && topPreference.value) {
    return `Because you often listen to ${topPreference.value}`
  }
  if (topPreference.type === 'language' && topPreference.value) {
    return `Because you frequently listen to ${topPreference.value} music`
  }
  if (topPreference.type === 'category' && topPreference.value) {
    return `Because you frequently listen to ${topPreference.value}`
  }
  if (topPreference.type === 'title' && topPreference.value) {
    return 'Similar to songs you recently completed'
  }

  return 'Based on your recent listening.'
}

function filterAndTrimRecommendations(recommendations, currentVideoId, limit, excludedVideoIds = new Set()) {
  const blocked = excludedVideoIds instanceof Set ? excludedVideoIds : normalizeExcludedVideoIds(excludedVideoIds)
  const filtered = recommendations.filter((item) => item.videoId !== currentVideoId && !blocked.has(item.videoId))
  return filtered.slice(0, limit)
}

function normalizeExcludedVideoIds(excludeVideoIds) {
  const source = Array.isArray(excludeVideoIds)
    ? excludeVideoIds
    : `${excludeVideoIds || ''}`.split(',')

  const normalized = new Set()
  for (const candidate of source) {
    const videoId = normalizeVideoId(candidate)
    if (videoId) {
      normalized.add(videoId)
    }
  }

  return normalized
}

function normalizeSongPayload(song, videoId) {
  const tags = Array.isArray(song?.tags)
    ? song.tags
    : typeof song?.tags === 'string'
      ? safeParseJson(song.tags, [])
      : []

  return {
    youtubeVideoId: videoId,
    title: `${song?.title || ''}`.trim(),
    channelId: `${song?.channelId || ''}`.trim(),
    channelName: `${song?.channel || song?.channelName || ''}`.trim(),
    category: `${song?.category || ''}`.trim(),
    language: `${song?.language || ''}`.trim(),
    tags: tags.filter((tag) => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean),
    publishedAt: `${song?.publishedAt || ''}`.trim(),
    thumbnailUrl: `${song?.thumbnail || song?.thumbnailUrl || ''}`.trim(),
    duration: Number.isFinite(Number(song?.duration)) ? Math.max(0, Math.floor(Number(song.duration))) : 0,
  }
}

function mergeSongMetadata(base, fetched) {
  return {
    ...base,
    title: base.title || fetched.title,
    channelId: base.channelId || fetched.channelId,
    channelName: base.channelName || fetched.channelName,
    category: base.category || fetched.category,
    language: base.language || fetched.language,
    tags: base.tags.length ? base.tags : fetched.tags || [],
    publishedAt: base.publishedAt || fetched.publishedAt,
    thumbnailUrl: base.thumbnailUrl || fetched.thumbnailUrl,
    duration: base.duration || fetched.duration || 0,
  }
}

function normalizeEventType(eventType) {
  const normalized = `${eventType || ''}`.trim().toLowerCase()
  const allowed = new Set(['play', 'pause', 'skip', 'complete', 'like', 'dislike', 'unlike'])
  return allowed.has(normalized) ? normalized : ''
}

function normalizeVideoId(videoId) {
  const normalized = `${videoId || ''}`.trim()
  return /^[a-zA-Z0-9_-]{11}$/.test(normalized) ? normalized : ''
}

function normalizePreferenceValue(value) {
  return `${value || ''}`.trim().toLowerCase().replace(/\s+/g, ' ')
}

function isShortFormVideo(video) {
  const text = `${video?.title || ''} ${video?.channel || ''} ${video?.badgeText || ''}`
  if (/(?:\bshorts?\b|\breels?\b|#shorts|#reels|\bvertical\b|\bportrait\b|9\s*[:x]\s*16)/i.test(text)) {
    return true
  }

  const durationSeconds = Number(video?.durationSeconds || 0)
  if (Number.isFinite(durationSeconds) && durationSeconds > 0 && durationSeconds <= 70) {
    return true
  }

  const width = Number(video?.thumbnailWidth || 0)
  const height = Number(video?.thumbnailHeight || 0)
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 && height > width * 1.12) {
    return true
  }

  return false
}

function normalizeScore(score) {
  return roundNumber(clampFloat(score, -10, 10))
}

function decayFactor(updatedAtMs, nowMs) {
  const ageMs = Math.max(0, nowMs - updatedAtMs)
  return Math.pow(0.5, ageMs / HALF_LIFE_MS)
}

function parseIsoDuration(value) {
  if (!value) {
    return 0
  }

  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value)
  if (!match) {
    return 0
  }

  const hours = Number(match[1] || 0)
  const minutes = Number(match[2] || 0)
  const seconds = Number(match[3] || 0)
  return hours * 3600 + minutes * 60 + seconds
}

function inferLanguage(title, channelName) {
  const text = `${title || ''} ${channelName || ''}`
  if (/[ぁ-ゖァ-ヺ一-龯]/.test(text)) {
    return 'Japanese'
  }
  return 'unknown'
}

function tokenize(text) {
  return `${text || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]+/gi, ' ')
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function safeParseJson(value, fallback) {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function clampInteger(value, min, max) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? Math.trunc(value) : min))
}

function clampFloat(value, min, max) {
  if (!Number.isFinite(value)) {
    return min
  }
  return Math.max(min, Math.min(max, value))
}

function roundNumber(value) {
  return Math.round(value * 100) / 100
}
