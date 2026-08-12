# Tubify

Minimal web app that searches YouTube music videos, plays audio in a custom UI, and downloads MP3 files with a local Node.js backend.

## Run

1. `npm install`
2. Start app (frontend + backend together): `npm run dev`

## Production-like Run

1. `npm run build`
2. `npm start`

This starts:

- Backend API on `http://localhost:8787`
- Built frontend preview on `http://localhost:4173`

Optional split mode:

- Backend only: `npm run dev:server`
- Frontend only: `npm run dev:frontend`

## Notes

- Tubify filters to YouTube category `10` (Music).
- The frontend calls `POST /api/download` on `http://localhost:8787`.
- The backend uses `yt-dlp` + `ffmpeg` to save MP3 files.
- The server scripts default to explicit binaries:
	- `FFMPEG_PATH=/usr/bin/ffmpeg`
	- `YT_DLP_PATH=/home/vc/Desktop/tubify/bin/yt-dlp`
	- (`bin/yt-dlp` is downloaded from the latest official yt-dlp release)
- Default download folder: `~/Downloads/Tubify`.
- Install dependencies required on your machine:
	- `yt-dlp`
	- `ffmpeg`

If your binaries are in different locations, override before starting:

`FFMPEG_PATH=/custom/path/ffmpeg YT_DLP_PATH=/custom/path/yt-dlp npm run dev`

If you see YouTube errors like "Precondition check failed", "Only images are available", or "Requested format is not available", Tubify now retries with multiple yt-dlp client modes automatically. If it still fails, try another video and keep yt-dlp updated to the latest release.
