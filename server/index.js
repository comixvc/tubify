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
const DATABASE_PATH = process.env.TUBIFY_DB_PATH || path.join(process.cwd(), 'data', 'tubify.sqlite')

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
    })

    res.json({ ok: true, recommendations })
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to refresh recommendations.',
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
