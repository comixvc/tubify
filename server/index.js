import cors from 'cors'
import express from 'express'
import os from 'os'
import path from 'path'
import { promises as fs } from 'fs'
import { spawn } from 'child_process'
import { createRecommendationService } from './recommendationService.js'

const app = express()
const PORT = Number(process.env.TUBIFY_SERVER_PORT || 8787)
const DOWNLOAD_DIR = process.env.TUBIFY_DOWNLOAD_DIR || path.join(os.homedir(), 'Downloads', 'Tubify')
const DATABASE_PATH =
  process.env.TUBIFY_DB_PATH || path.join(os.homedir(), '.local', 'share', 'tubify', 'tubify.sqlite')

const recommendationService = await createRecommendationService({ databasePath: DATABASE_PATH })

app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
    ],
  }),
)
app.use(express.json({ limit: '1mb' }))

let toolsChecked = false
let ytDlpCommand = 'yt-dlp'
let ffmpegCommand = 'ffmpeg'
let ytDlpVersion = 'unknown'

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'tubify-download-api', databasePath: DATABASE_PATH })
})

app.post('/api/events', async (req, res) => {
  try {
    const result = await recommendationService.recordEvent(req.body)
    res.json(result)
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Failed to record event.',
    })
  }
})

app.get('/api/preferences', async (_req, res) => {
  try {
    const preferences = await recommendationService.getPreferences()
    res.json({ ok: true, preferences })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to load preferences.',
    })
  }
})

app.get('/api/history', async (_req, res) => {
  try {
    const history = await recommendationService.getHistory()
    res.json({ ok: true, history })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to load history.',
    })
  }
})

app.get('/api/recommendations', async (req, res) => {
  try {
    const recommendations = await recommendationService.getRecommendations({
      apiKey: `${req.query?.key || process.env.YOUTUBE_API_KEY || ''}`.trim(),
      currentVideoId: `${req.query?.currentVideoId || ''}`.trim(),
      limit: Number(req.query?.limit || 20),
      searchSource: `${req.query?.source || 'api'}`.trim(),
      excludeVideoIds: parseVideoIdList(req.query?.excludeVideoIds),
      preferredVideoIds: parseVideoIdList(req.query?.preferredVideoIds),
    })

    res.json({ ok: true, recommendations })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to load recommendations.',
    })
  }
})

app.post('/api/recommendations/refresh', async (req, res) => {
  try {
    const recommendations = await recommendationService.refreshRecommendations({
      apiKey: `${req.body?.key || process.env.YOUTUBE_API_KEY || ''}`.trim(),
      currentVideoId: `${req.body?.currentVideoId || ''}`.trim(),
      limit: Number(req.body?.limit || 20),
      searchSource: `${req.body?.source || 'api'}`.trim(),
      excludeVideoIds: parseVideoIdList(req.body?.excludeVideoIds),
      preferredVideoIds: parseVideoIdList(req.body?.preferredVideoIds),
    })

    res.json({ ok: true, recommendations })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to refresh recommendations.',
    })
  }
})

app.get('/api/web-search', async (req, res) => {
  const query = `${req.query?.q || ''}`.trim()
  const limit = clampInteger(Number(req.query?.limit || 20), 1, 30)
  if (!query) {
    res.status(400).json({ error: 'Missing search query.' })
    return
  }

  try {
    const videos = await searchYouTubeWebMusic(query, limit)
    res.json({ ok: true, videos })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'YouTube web search failed.',
    })
  }
})

app.get('/api/downloads', async (_req, res) => {
  try {
    await fs.mkdir(DOWNLOAD_DIR, { recursive: true })
    const files = await fs.readdir(DOWNLOAD_DIR)
    const videoIds = files
      .filter((file) => file.toLowerCase().endsWith('.mp3'))
      .map((file) => extractVideoIdFromFileName(file))
      .filter(Boolean)

    const uniqueVideoIds = [...new Set(videoIds)]
    res.json({
      ok: true,
      downloadDir: DOWNLOAD_DIR,
      count: uniqueVideoIds.length,
      videoIds: uniqueVideoIds,
    })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to read downloads folder.',
    })
  }
})

app.get('/api/storage-summary', async (_req, res) => {
  try {
    const downloadBytes = await getDirectorySizeSafe(DOWNLOAD_DIR)
    const recommendationDbBytes = await getDatabaseStorageSize(DATABASE_PATH)
    const totalBytes = downloadBytes + recommendationDbBytes

    res.json({
      ok: true,
      totalBytes,
      breakdown: {
        browserBytes: null,
        downloadBytes,
        recommendationDbBytes,
      },
      paths: {
        downloadDir: DOWNLOAD_DIR,
        databasePath: DATABASE_PATH,
      },
    })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to summarize local storage.',
    })
  }
})

app.get('/api/audio/:videoId', async (req, res) => {
  const videoId = `${req.params?.videoId || ''}`.trim()
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    res.status(400).json({ error: 'Invalid YouTube video ID.' })
    return
  }

  try {
    const filePath = await findExactDownloadedFile(videoId)
    if (!filePath) {
      res.status(404).json({ error: 'Downloaded file not found for this track.' })
      return
    }

    res.sendFile(filePath)
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to open local audio file.',
    })
  }
})

app.post('/api/download', async (req, res) => {
  const videoId = `${req.body?.videoId || ''}`.trim()
  const title = `${req.body?.title || ''}`.trim() || `youtube-${videoId}`

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    res.status(400).json({ error: 'Invalid YouTube video ID.' })
    return
  }

  try {
    if (!toolsChecked) {
      ytDlpCommand = await resolveCommand('yt-dlp', process.env.YT_DLP_PATH, [
        path.join(process.cwd(), 'bin', 'yt-dlp'),
        '/usr/bin/yt-dlp',
        '/usr/local/bin/yt-dlp',
      ], ['--version'])
      ffmpegCommand = await resolveCommand('ffmpeg', process.env.FFMPEG_PATH, [
        '/usr/bin/ffmpeg',
        '/usr/local/bin/ffmpeg',
        '/bin/ffmpeg',
      ], ['-version'])

      ytDlpVersion = await getCommandVersion(ytDlpCommand, ['--version'])

      console.log(`Using yt-dlp binary: ${ytDlpCommand} (${ytDlpVersion})`)
      console.log(`Using ffmpeg binary: ${ffmpegCommand}`)
      toolsChecked = true
    }

    await fs.mkdir(DOWNLOAD_DIR, { recursive: true })

    const safeTitle = sanitizeFileName(title)
    const outputTemplate = path.join(DOWNLOAD_DIR, `${safeTitle} [%(id)s].%(ext)s`)
    const url = `https://www.youtube.com/watch?v=${videoId}`

    try {
      await downloadWithFallback(url, outputTemplate)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (isYouTubeExtractionIssue(message)) {
        throw new Error(
          `YouTube extraction failed in yt-dlp (${ytDlpVersion}) after trying multiple client modes. This can happen for restricted videos or extractor/client mismatches. Detected issue: ${shorten(message)}`,
          { cause: error },
        )
      }

      throw error
    }

    const filePath = await findDownloadedFile(videoId)

    res.json({
      ok: true,
      filePath,
    })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Download failed.',
    })
  }
})

app.listen(PORT, () => {
  console.log(`Tubify download server running on http://localhost:${PORT}`)
  console.log(`Saving MP3 files to: ${DOWNLOAD_DIR}`)
})

async function findDownloadedFile(videoId) {
  const files = await fs.readdir(DOWNLOAD_DIR)
  const exactSuffix = `[${videoId}].mp3`

  const exact = files.find((file) => file.endsWith(exactSuffix))
  if (exact) {
    return path.join(DOWNLOAD_DIR, exact)
  }

  const fallbackMatches = files.filter((file) => file.toLowerCase().endsWith('.mp3'))
  if (!fallbackMatches.length) {
    throw new Error('Download completed, but no MP3 file was found.')
  }

  const withStats = await Promise.all(
    fallbackMatches.map(async (fileName) => {
      const filePath = path.join(DOWNLOAD_DIR, fileName)
      const stat = await fs.stat(filePath)
      return { filePath, mtime: stat.mtimeMs }
    }),
  )

  withStats.sort((a, b) => b.mtime - a.mtime)
  return withStats[0].filePath
}

async function findExactDownloadedFile(videoId) {
  await fs.mkdir(DOWNLOAD_DIR, { recursive: true })
  const files = await fs.readdir(DOWNLOAD_DIR)
  const exactSuffix = `[${videoId}].mp3`
  const exact = files.find((file) => file.endsWith(exactSuffix))
  if (!exact) {
    return null
  }

  return path.join(DOWNLOAD_DIR, exact)
}

function extractVideoIdFromFileName(fileName) {
  const match = /\[([a-zA-Z0-9_-]{11})\]\.mp3$/i.exec(fileName)
  return match ? match[1] : null
}

async function getDirectorySizeSafe(directoryPath) {
  try {
    await fs.mkdir(directoryPath, { recursive: true })
    return await getDirectorySizeRecursive(directoryPath)
  } catch {
    return 0
  }
}

async function getDirectorySizeRecursive(directoryPath) {
  const entries = await fs.readdir(directoryPath, { withFileTypes: true })
  let total = 0

  for (const entry of entries) {
    const entryPath = path.join(directoryPath, entry.name)
    if (entry.isDirectory()) {
      total += await getDirectorySizeRecursive(entryPath)
      continue
    }

    if (!entry.isFile()) {
      continue
    }

    const stat = await fs.stat(entryPath)
    total += stat.size
  }

  return total
}

async function getDatabaseStorageSize(databasePath) {
  const filePaths = [
    databasePath,
    `${databasePath}-wal`,
    `${databasePath}-shm`,
  ]

  let total = 0
  for (const filePath of filePaths) {
    total += await getFileSizeSafe(filePath)
  }

  return total
}

async function getFileSizeSafe(filePath) {
  try {
    const stat = await fs.stat(filePath)
    return stat.isFile() ? stat.size : 0
  } catch {
    return 0
  }
}

function parseVideoIdList(value) {
  const values = Array.isArray(value)
    ? value
    : `${value || ''}`.split(',')

  const ids = values
    .map((item) => `${item || ''}`.trim())
    .filter((item) => /^[a-zA-Z0-9_-]{11}$/.test(item))

  return [...new Set(ids)]
}

async function resolveCommand(commandName, envOverride, fallbackCandidates = [], probeArgs = ['--version']) {
  const candidates = []
  if (envOverride) {
    candidates.push(envOverride)
  }
  candidates.push(commandName, ...fallbackCandidates)

  for (const candidate of candidates) {
    try {
      await runCommand(candidate, probeArgs)
      return candidate
    } catch {
      // Try next candidate.
    }
  }

  const example = commandName === 'ffmpeg' ? 'FFMPEG_PATH=/usr/bin/ffmpeg' : 'YT_DLP_PATH=/usr/bin/yt-dlp'
  throw new Error(`Missing dependency: ${commandName}. Install it and try again. You can also set ${example}.`)
}

async function downloadWithFallback(url, outputTemplate) {
  const baseArgs = [
    url,
    '--format',
    'bestaudio/best',
    '--extract-audio',
    '--audio-format',
    'mp3',
    '--audio-quality',
    '0',
    '--no-playlist',
    '--restrict-filenames',
    '--output',
    outputTemplate,
  ]

  const strategies = [
    { name: 'default', extraArgs: [] },
    { name: 'android_vr client', extraArgs: ['--extractor-args', 'youtube:player_client=android_vr'] },
    { name: 'web client', extraArgs: ['--extractor-args', 'youtube:player_client=web'] },
  ]

  let lastExtractionError

  for (const strategy of strategies) {
    try {
      await runCommand(ytDlpCommand, [...baseArgs, ...strategy.extraArgs])
      if (strategy.name !== 'default') {
        console.log(`yt-dlp fallback succeeded with ${strategy.name}`)
      }
      return
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (isYouTubeExtractionIssue(message)) {
        lastExtractionError = error
        continue
      }

      throw error
    }
  }

  if (lastExtractionError) {
    throw lastExtractionError
  }

  throw new Error('Download failed in yt-dlp with all configured strategies.')
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] })

    let stdout = ''
    let stderr = ''

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
    })

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })

    child.on('error', (error) => {
      reject(error)
    })

    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr })
        return
      }

      reject(new Error(stderr.trim() || stdout.trim() || `${command} failed with exit code ${code}`))
    })
  })
}

async function getCommandVersion(command, args) {
  try {
    const result = await runCommand(command, args)
    return (result.stdout || result.stderr || 'unknown').trim().split('\n')[0]
  } catch {
    return 'unknown'
  }
}

function isYouTubeExtractionIssue(message) {
  const text = `${message || ''}`.toLowerCase()
  return (
    text.includes('precondition check failed') ||
    text.includes('only images are available for download') ||
    text.includes('requested format is not available') ||
    text.includes('signature extraction failed')
  )
}

function shorten(message) {
  const oneLine = `${message || ''}`.replace(/\s+/g, ' ').trim()
  return oneLine.slice(0, 280)
}

function sanitizeFileName(value) {
  return value
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 120)
}

async function searchYouTubeWebMusic(query, limit) {
  const url = new URL('https://www.youtube.com/results')
  // Video filter + "music" keyword keeps results focused on songs rather than channels/playlists.
  url.searchParams.set('search_query', `${query} music`)
  url.searchParams.set('sp', 'EgIQAQ%3D%3D')

  const response = await fetch(url, {
    headers: {
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    },
  })

  if (!response.ok) {
    throw new Error(`YouTube web search request failed (${response.status}).`)
  }

  const html = await response.text()
  const initialData = extractYouTubeInitialData(html)
  if (!initialData) {
    throw new Error('Unable to parse YouTube web search results.')
  }

  const renderers = []
  collectVideoRenderers(initialData, renderers, limit * 5)

  const videos = []
  for (const renderer of renderers) {
    const video = mapVideoRenderer(renderer)
    if (!video) {
      continue
    }
    if (isShortOrReelVideo(video)) {
      continue
    }

    videos.push(video)
    if (videos.length >= limit) {
      break
    }
  }

  return videos
}

function extractYouTubeInitialData(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = ']
  for (const marker of markers) {
    const start = html.indexOf(marker)
    if (start < 0) {
      continue
    }

    const jsonStart = start + marker.length
    const json = extractJsonObject(html, jsonStart)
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
  let depth = 0
  let inString = false
  let escaped = false
  let started = false

  for (let index = startIndex; index < source.length; index += 1) {
    const char = source[index]
    if (!started) {
      if (char === '{') {
        started = true
        depth = 1
      }
      continue
    }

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
        return source.slice(source.indexOf('{', startIndex), index + 1)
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
  const id = `${renderer?.videoId || ''}`.trim()
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    return null
  }

  const title = readRendererText(renderer?.title)
  const channel = readRendererText(renderer?.ownerText) || readRendererText(renderer?.longBylineText)
  const thumbs = Array.isArray(renderer?.thumbnail?.thumbnails) ? renderer.thumbnail.thumbnails : []
  const bestThumb = thumbs[thumbs.length - 1] || thumbs[0] || {}
  const thumbnail = bestThumb.url || ''
  const durationText = readRendererText(renderer?.lengthText)
  const durationSeconds = parseClockDurationToSeconds(durationText)

  if (!title) {
    return null
  }

  return {
    id,
    title,
    channel: channel || 'YouTube',
    thumbnail,
    thumbnailWidth: Number(bestThumb.width || 0),
    thumbnailHeight: Number(bestThumb.height || 0),
    durationSeconds,
    badgeText: readRendererText(renderer?.headline) || '',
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

function isShortOrReelVideo(video) {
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

function clampInteger(value, min, max) {
  if (!Number.isFinite(value)) {
    return min
  }
  return Math.max(min, Math.min(max, Math.trunc(value)))
}
