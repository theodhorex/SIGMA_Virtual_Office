<p align="center">
  <img src=".github/assets/vo-mark.svg" alt="Virtual Office" width="112" />
</p>

<h1 align="center">Virtual Office</h1>

<p align="center">
  <b>A persistent 2D virtual office where presence and spatial audio happen naturally.</b><br/>
  Built with Next.js 15, Phaser 3, Socket.IO, LiveKit, and PostgreSQL: walk to teammates, sit at desks, lock private rooms, and design custom pixel-art floor plans in the built-in Studio.
</p>

<p align="center">
  <a href="https://github.com/theodhorex/SIGMA_Virtual_Office"><img src="https://img.shields.io/badge/STATUS-UNDER%20DEVELOPMENT%20(COMING%20SOON)-F59E0B?style=flat-square&labelColor=555555" alt="Under development - coming soon" /></a>
  <a href="https://github.com/theodhorex/SIGMA_Virtual_Office"><img src="https://img.shields.io/badge/SOURCE-GITHUB-000000?style=flat-square&labelColor=555555&logo=github&logoColor=white" alt="Source on GitHub" /></a>
  <img src="https://img.shields.io/badge/STACK-NEXT.JS%2015%20%2B%20PHASER%203-000000?style=flat-square&labelColor=555555" alt="Next.js 15 and Phaser 3" />
  <img src="https://img.shields.io/badge/MEDIA-LIVEKIT%20SFU-4F56DF?style=flat-square&labelColor=555555" alt="LiveKit SFU" />
  <img src="https://img.shields.io/badge/REALTIME-SOCKET.IO-000000?style=flat-square&labelColor=555555" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/DATABASE-POSTGRESQL%20%2B%20PRISMA-336791?style=flat-square&labelColor=555555" alt="PostgreSQL and Prisma" />
  <br/>
  <img src="https://img.shields.io/badge/CATALOG%20ITEMS-57%20PIXEL%20ASSETS-16A34A?style=flat-square&labelColor=555555" alt="57 Pixel Assets" />
  <img src="https://img.shields.io/badge/PRESET%20TEMPLATES-7%20LAYOUTS-16A34A?style=flat-square&labelColor=555555" alt="7 Preset Templates" />
  <img src="https://img.shields.io/badge/DOMAIN%20TESTS-13%2F13%20PASSED-16A34A?style=flat-square&labelColor=555555" alt="13 of 13 domain tests passed" />
  <img src="https://img.shields.io/badge/WEB%20%26%20API%20TESTS-27%2F27%20PASSED-16A34A?style=flat-square&labelColor=555555" alt="27 of 27 web tests passed" />
</p>

---

> **Note — Under Development (Coming Soon):** This project is actively under development. Features, layouts, and APIs are evolving toward the full release.

Virtual Office is for **remote teams, engineering squads, and communities** that want spontaneous hallway conversations without scheduling a calendar link for every two-minute question.

> **Walk up to talk. Walk away to focus.**
>
> - **Mic and camera start muted by default.** Media only connects when you are within proximity range, inside the same meeting zone, or admitted to a locked room.
> - **Server-enforced privacy.** Private zones, locked rooms, `Away`/`Busy` cutoffs, and guest policies are validated on the server (`packages/domain`, `apps/realtime`, `/api/media-token`), never trusted to client volume alone.
> - **Built-in Studio Layout Maker.** Design rooms with 57 HD `2×` pixel-art assets, custom tile/furniture colors, 7 validated preset templates, and an in-memory walkable **Preview** mode before publishing.

<img width="1440" alt="Virtual Office 2D workspace with HD 2x pixel-art furniture, koi pond, focus rooms, and clean light HUD" src=".github/assets/office-main.png" />
<p align="center"><sub>Main 44×29 Lobby rendered in HD 2× pixel art with Phaser 3, spatial zones, and clean light HUD.</sub></p>

---

## Try it in 5 minutes

| # | Do | See |
|---|---|---|
| 1 | Run `docker compose up --build` (or `pnpm dev` with PostgreSQL) and open `http://localhost:3000/login` | Gather-style login screen with quick-select test accounts (`ADMIN` and `MEMBER` roles) |
| 2 | Pass the pre-join device check and click **Masuk ke Kantor Virtual** | Avatar spawns in the `44×29` Main Lobby with mic and camera muted by default |
| 3 | Walk with `WASD`/arrows toward any chair, desk, or sofa | Avatar sits automatically facing the desk or lounge direction; chair backrest renders over the lower body |
| 4 | Open **Opsi lainnya (`⋯`)** or press `Ctrl+O` / `I` / `U` | Switch between `Available`, `Busy`, `Away`, Smart Status, Team Area full-hear, and Guest access policy |
| 5 | Open `/studio` and click **Template** or **Preview** | Browse 7 preset templates, place 57 pixel-art items with custom colors, and walk your draft before publishing |

---

### The Problem

- **Calendar fatigue for quick questions:** A 30-second question turns into a 30-minute scheduled video call.
- **No ambient presence:** Chat statuses do not show who is pairing at a desk, in a focus booth, or free for a quick chat.
- **Client-only audio muting leaks:** Hiding UI bubbles without server-side room/zone enforcement still ships media tracks to unauthorized peers.
- **Static maps:** Teams outgrow hardcoded office layouts when they cannot add focus rooms, resize team clusters, or test walkability before publishing.

---

### The Solution

| Area | How Virtual Office Solves It | Module |
|---|---|---|
| **Spatial Proximity & Privacy** | Hysteresis distance (`<= 3` connect, `> 4` disconnect), `away`/`busy`/`dnd` cutoffs, locked zone admission, team area full-hear, and private desk isolation | [`packages/domain/src/proximity.ts`](packages/domain/src/proximity.ts) |
| **Authoritative Realtime** | Socket.IO server validates movement speed/collision, handles 60s reconnect grace, 30s Wave TTL, and auto-unlocks empty private zones | [`apps/realtime/src/index.ts`](apps/realtime/src/index.ts) |
| **LiveKit SFU Integration** | `OfficeMediaController` sets `autoSubscribe: false` and subscribes/scales volume strictly for validated `nearbyPlayers` | [`apps/web/src/lib/office-media.ts`](apps/web/src/lib/office-media.ts) |
| **HD Pixel-Art World** | `64×64` procedural pixel-art sprites, auto-sit mechanics, front seat-back depth overlay, and dynamic zone labels | [`apps/web/src/lib/office-tiles.ts`](apps/web/src/lib/office-tiles.ts) |
| **Studio Layout Maker** | 57 catalog items, custom colors, 5-way deselection, ghost previews, walkable Preview mode, 7 preset templates, and flood-fill validation | [`apps/web/src/app/studio/studio-client.tsx`](apps/web/src/app/studio/studio-client.tsx) |

---

## Features

### 1. Spatial 2D Office & Clean Light HUD (`/office`)

<img width="1440" alt="Office controls menu with Smart Status, Team Area full-hear, Auto-lock desks, and Guest access policy" src=".github/assets/office-controls.png" />
<p align="center"><sub>Clean light HUD with Navigation Rail, Workspace Sidebar, Floating Communication Dock, and Admin room controls.</sub></p>

- **Natural Movement & Sitting:** `WASD` / arrow keys, double-click BFS pathfinding, Go-kart (`Shift`), Ghost mode (`Ctrl+G`), and automatic sitting when walking into chairs, sofas, or beanbags.
- **Private Doors & Zone Locks:** Automatic sliding doors with sound effects on focus booths and meeting rooms; locked rooms block outsiders and prompt to knock until admitted.
- **Gather 2.0 Shortcuts:** `Ctrl/Cmd + K` / `F` (search), `Ctrl/Cmd + O` / `I` / `U` (status), `L` (center on self), `Ctrl/Cmd + D` (walk to desk), `/` (nearby chat), and `1`–`9` (emotes).
- **Rich Collaboration:** Room channels, DMs, threaded replies, personal desks with notes, calendar reminders with Smart Status, collaborative whiteboard, and built-in board games.

### 2. Studio Layout Maker (`/studio`)

<img width="1440" alt="Studio Layout Maker with pixel-art catalog, custom colors, blueprint toggle, and interactive canvas" src=".github/assets/studio-editor.png" />
<p align="center"><sub>Studio editor with 57 pixel-art catalog items, custom color picker, blueprint toggle, and drag-to-build Room tool.</sub></p>

- **57 Pixel-Art Assets & Custom Colors:** Place desks, chairs, sofas, plants, koi ponds, whiteboards, and wall art—or tint any tile/furniture with custom hex colors.
- **Ergonomic Editor Controls:** Single-source `Tool` state, 5-way deselection (`Esc`, right-click, re-click item, **Pilih** button, empty click), green/red placement ghost previews, `Q` rotation, and `Space + drag` panning.
- **Layout Maker Engine:** Pure functions for drag-to-create rooms, automatic edge walls (`L`-shape support), flood-fill reachability validation before publish, JSON export, and 100-step command Undo/Redo.

### 3. Validated Preset Templates & Walkable Preview

<img width="1440" alt="Studio template gallery showing 8 presets with pixel-art thumbnails and full preview" src=".github/assets/studio-templates.png" />
<p align="center"><sub>Template Gallery featuring 7 curated presets plus a snapshot of the current Main Lobby.</sub></p>

<img width="1440" alt="In-memory Preview mode in Studio with avatar walking and collision detection" src=".github/assets/studio-preview.png" />
<p align="center"><sub>In-memory Preview mode hides grids and sidebars so you can walk-test your draft with real collision before publishing.</sub></p>

- **7 Validated Presets:** *Kosong* (`30×20`), *Startup Kecil* (`30×20`, 8 desks), *Open Office* (`44×30`, 24 desks), *Fokus & Privat* (`44×30`, 12 booths), *Hybrid* (`44×32`, 24 desks), *Kelas / Lab* (`40×28`, 30 desks), and *Co-working Santai* (`36×26`, 16 desks).
- **Safe Editing:** Applying a template clones the JSON into your draft (undoable in one step) without touching the published office until you click **Simpan & Publikasikan**.

### 4. Video Meetings & Guest Governance (`/meet/[code]`, `/events`, `/meetings`)

- **Pre-join & LiveKit Rooms:** Audio/video device selection, screen sharing, in-browser recording, background ambience tracks, and meeting notes.
- **Guest Access Policies:** Admins can switch between `REQUEST` (waiting lobby), `LINK_ONLY` (direct admit via meeting link), and `CLOSED` (`403` rejection) via `/api/office/settings`.
- **Session Hygiene:** `httpOnly` cookie auth with bcrypt, 24-hour sliding idle logout (`IdleLogoutWatcher`), and role-based permissions (`ADMIN`, `MAPMAKER`, `MODERATOR`, `MEMBER`, `GUEST`).

---

## Architecture

```
virtual_office/
├── apps/
│   ├── web/          # Next.js 15 App Router, Phaser 3 canvas, Studio editor, REST APIs
│   └── realtime/     # Standalone Socket.IO server (movement, presence, zone locks, chat)
├── packages/
│   ├── domain/       # Pure logic: proximity hysteresis, movement collision, economy
│   ├── db/           # Prisma schema, migrations, and 44x29 seed script
│   └── shared/       # Shared Zod schemas, TypeScript types, and constants
└── docker-compose.yml # PostgreSQL + LiveKit (--dev) + Web + Realtime
```

---

## Local Development

### Option 1: Docker Compose (with LiveKit)

```bash
cp .env.example .env
docker compose up --build
```

### Option 2: Local Node / pnpm

Requires a running PostgreSQL instance matching `DATABASE_URL`:

```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Web app: `http://localhost:3000`
- Realtime server: `http://localhost:3001`

---

## Verification

All checks below were run and verified passing after the latest changes:

```bash
pnpm typecheck   # TypeScript checks across all 5 workspaces
pnpm lint        # ESLint & Next.js lint (zero warnings/errors)
pnpm test        # 27/27 tests in apps/web, 13/13 in packages/domain, shared & realtime suites
pnpm build       # Production build
```
