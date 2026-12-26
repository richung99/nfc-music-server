# NFC Music Server

A self-hosted music server for your NFC cartridge collection.
Tap a cartridge → phone opens the album → music plays. You own everything.

---

## Setup

### 1. Install Node.js
Download from https://nodejs.org (LTS version). Verify with:
```
node --version
npm --version
```

### 2. Install dependencies
```
npm install
```

### 3. Configure environment
Copy `.env.example` to `.env` and fill in your values:
```
cp .env.example .env
```

### 4. Start the server
```
node server.js
```

The server runs on port 3000. Find your PC's local IP address:
- Windows: run `ipconfig` in Command Prompt, look for IPv4 Address
- Linux/Mac: run `ip addr` or `ifconfig`

Your server address will be something like `http://192.168.1.42:3000`

---

## Adding Albums

Each album lives in its own folder under `/music`:

```
music/
├── persona5/
│   ├── album.json    ← required: metadata
│   ├── cover.jpg     ← required: album art (any reasonable size, square preferred)
│   ├── 01.mp3        ← audio files (mp3, flac, ogg, opus, aac, m4a, wav all work)
│   ├── 02.mp3
│   └── ...
├── animal-crossing-nh/
│   ├── album.json
│   ├── cover.jpg
│   └── ...
```

### album.json format

```json
{
  "title": "Album Title",
  "artist": "Artist Name",
  "year": 2024,
  "genre": "Game Soundtrack",
  "tracks": [
    { "title": "Track Name", "file": "01.mp3", "duration": 234 },
    { "title": "Track Name", "file": "02.mp3", "duration": 180 }
  ]
}
```

- `file` must match the actual filename in the same folder
- `duration` is in seconds (optional but enables the progress bar)
- The folder name becomes the album ID used in URLs

---

## NFC Tag Setup

Program each tag with the URL:
```
http://YOUR_PC_IP:3000/play/ALBUM_FOLDER_NAME
```

Examples:
- `http://192.168.1.42:3000/play/persona5`
- `http://192.168.1.42:3000/play/animal-crossing-nh`

---

## API Endpoints

These are used by the frontend automatically, but useful to know:

| Endpoint | Description |
|---|---|
| `GET /api/albums` | List all albums |
| `GET /api/album/:id` | Get metadata for one album |
| `GET /audio/:id/:file` | Stream an audio file or image |
| `GET /play/:id` | NFC landing page: the gacha-machine launcher. Hold to power on, the drum finds the album, turn the dial (drag it round with a finger, or hold the key / space), then the capsule brings out the album and the player takes over on the same page |
| `GET /play/:id?skip=1` | Straight to the player, bypassing the launcher (used by the library and mixes) |
| `GET /play/:id?from=<Google ID>` | Album card: plays the tapper's own copy if they have one, otherwise the card owner's, streamed through the server with the owner's Drive connection (the tapper gets no Drive access and the album is not added to their library). Cards without `from=` fall back to `CARD_OWNER_EMAIL` |
| `GET /api/card/:id[?from=]` | The album a card plays, plus `from: { name }` when it is someone else's |
| `GET /card-audio/:owner/:album/:file` | Audio and cover for an album card (signed-in users only; music files and `cover.jpg` only) |
| `GET /api/card-link/:id` | The link to write on an NFC card for one of your own albums |
| `POST /api/plays` | The player reports each listen (`{plays:[{id,t,tz,albumId,track,artist,album,sec,dur,...}]}`); upserted by `id` |
| `GET /api/plays/stats?year=` | Wrapped-ready totals, top tracks/albums/artists, by month/hour/weekday, top day, streak |
| `GET /api/plays/export?year=` | The raw log for that year as JSON Lines |

---

## Launcher machine

`/play/:id` opens a photo-real capsule-toy machine. Its model is designed in Claude's 3D Builds and exported by
`tools/export-gacha-machine.py` to one file, `static/gacha-machine.bin` (about 1 MB: meshes, baked corner shading and the
photographed room that lights it, "esplanade" from Poly Haven, CC0). `src/flat-launch.js` animates it. While the capsule is
inside the machine, the pixel screen plays one of fourteen little films from `src/flat-launch-show.js`; all fourteen play before any
repeats. To add one, add a function to `F` there. If the model file or WebGL is missing, the page goes straight to the player.

## Who can sign in

`CARD_OWNER_EMAIL` is the owner. The owner sees "guests" at the top of the library: it makes invite links (one person each, good
for seven days) and removes people. The list is kept in `RETROCHUNG Data/guests.json` in the owner's Drive. After a restart
the list is read when the owner next opens the app; until then guests are let in on the pass in their own browser. See
`guests.js`.

Publish the Google OAuth app: while it is in "Testing" Google expires every Drive link after seven days. Sign-ins survive
restarts that wipe local files: the browser keeps the account record in an encrypted cookie, readable only with `SESSION_SECRET`
and `GOOGLE_CLIENT_SECRET` (changing either signs everyone out).

## Discovery feed

The bell in the library header opens up to 3 new artists (a track each, with a 30-second Deezer preview) found through
Deezer's public catalog (no key or account needed) from artists you already own. There are no ratings or downloads on
purpose; finding the album is up to you. In household mode the shared feed refreshes at 9AM and 9PM (New York). With accounts, each person's
feed is built from their own Drive library the first time they open the app in each 9AM/9PM window (saved under
`discoveries/`). Stored preview links expire, so the player asks `/api/discoveries/preview` for a fresh one when needed.

## Listening log (year-end wrapped)

Every listen is recorded per account in `plays/<account>/<year>.jsonl`. A track counts as a play after 30 seconds
or half its length, whichever is shorter; seeking and pausing don't add time. The rule is applied when stats are read,
so it can change later without losing data. Each listen also records how it started (launch/auto/next/prev/pick/repeat) and ended (ran out or skipped, and where), pauses, seeks, restarts, shuffle/repeat, volume, device, NFC vs web, time with the screen off, session, track position, and the album's genre/year (or a Spin mix's mood and setting). The ID-card name is logged as `who` when a token was used. Skips under 5 seconds are kept so skip rates are real. Plays from friends' album cards go in the listener's own log. The same log also records actions: Spin pulls and saves, Spin mix plays, discovery opens and previews, and card writes.

Render's free tier wipes local files on deploy, so for accounts with a linked Drive the log is also synced (about every
2 minutes, and on shutdown) to `RETROCHUNG Data/plays-<year>.jsonl` in that user's own Drive. After a wipe the server
restores from Drive and merges before it ever uploads, so it can't overwrite the real history. If a deploy also resets
`users.json`, plays are still logged locally and merged back once the user signs in again.

## Audio Format Tips

- **MP3** — works everywhere, smallest files, fine for portable use
- **FLAC** — lossless, large files, works in most modern browsers
- **OPUS** — best quality/size ratio, great for this use case
- **AAC/M4A** — good quality, universal support

For commute/gym use, MP3 at 320kbps or OPUS at 192kbps is the sweet spot.
Use **FFmpeg** to batch-convert: `ffmpeg -i input.flac -b:a 320k output.mp3`

---

## Making It Accessible Outside Your Home (Optional)

To tap a cartridge away from home WiFi, expose the server via:

- **Tailscale** (recommended) — free, install on phone + PC, done
- **Cloudflare Tunnel** — free, more setup but works without installing anything on the phone
