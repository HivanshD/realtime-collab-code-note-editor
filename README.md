# Realtime Collab Editor

A tiny “mini-Notion/VS Code” for pair-writing and pair-coding. Two (or more) people type at the same time and everything stays in sync, even if someone goes offline for a bit.

## ✨ What it does
- **Notes**: rich-text with headings, lists, bold/italic/underline/code
- **Code**: shared Monaco editor (TS/JS/JSON/CSS/HTML/Python)
- **Presence**: see who’s in the room and a live status badge
- **Room titles**: shared title bar per room
- **Persistence**: MongoDB snapshot per room
- **Sync engine**: CRDTs with Yjs + WebSockets

## 🧰 Stack (short)
- React + TypeScript, Vite, Mantine UI  
- Slate + **@slate-yjs/core** for the note editor  
- Monaco + y-monaco for the code editor  
- Node + y-websocket server, Redis pub/sub hints  
- MongoDB for snapshots

---

## 🚀 Quick Start (Docker)
```bash
cp .env.example .env
docker compose up --build
```
Open **http://localhost:5174**  
Pick a room id (e.g., `demo-room`) → **Join** → open a second tab to see realtime sync.

**Ports**
- Client: `5174` (mapped from Vite’s 5173)
- Server: `3002` (proxy to container’s 3001)
- Mongo/Redis are internal only (no host ports), so no conflicts.

---

## 🛠️ Local Dev (no Docker)
Terminal A:
```bash
cd server
npm install
npm run dev
```
Terminal B:
```bash
cd client
npm install
npm run dev
```
Open the URL Vite prints (usually **http://localhost:5173**).

If you changed the server port, update these in `.env` before starting the client:
```
VITE_SERVER_URL=http://localhost:<your-port>
VITE_WEBSOCKET_URL=ws://localhost:<your-port>/yjs
```

---

## 🧭 How to use
1. **Join a room**: type any id (like `team-notes-1`) → **Join**  
   - Share the URL `http://localhost:5174/room/<id>` with friends or open a second window.
2. **Switch modes**: top toggle → **Note** or **Code**
3. **Title**: edit “Room title” at the top; it syncs for everyone.
4. **Toolbar** (Note mode): Bold / Italic / Underline / Code / H1 / H2 / List / ¶
5. **Language** (Code mode): dropdown for TS/JS/JSON/CSS/HTML/Python
6. **Presence**: right panel shows who’s connected; badge shows Live/Offline.

---

## 💾 Persistence
- Rooms are snapshotted to MongoDB automatically.
- To clear all persisted data (Docker):
  ```bash
  docker compose down -v
  docker compose up --build
  ```

---

## 🔍 Health & Troubleshooting
- Server health: `http://localhost:3002/health` → `{ ok: true }`
- Port already in use?
  ```bash
  # free the default ports
  npx kill-port 3002
  npx kill-port 5174
  ```
  Or edit `.env`:
  ```
  SERVER_PORT=3010
  CLIENT_PORT=5178
  VITE_SERVER_URL=http://localhost:3010
  VITE_WEBSOCKET_URL=ws://localhost:3010/yjs
  ```
- Stuck containers:
  ```bash
  docker compose down --remove-orphans
  docker compose up --build
  ```

---

## 🗂️ Project Structure
```
/client            # React app (Vite, Mantine, Slate, Monaco)
  src/
    routes/room/RoomEditor.tsx  # Note + Code editors
    routes.gen.tsx              # route tree (no plugin)
    auth.tsx                    # optional Auth0 wrapper (guest mode by default)
/server            # Node + y-websocket + Mongo snapshots
  src/index.ts     # WebSocket + HTTP /health
  src/persistence.ts
docker-compose.yml
.env.example
```

---

## 🔒 Optional Login (Auth0)
Add to `.env` and rebuild the client:
```
VITE_AUTH0_DOMAIN=your-tenant.us.auth0.com
VITE_AUTH0_CLIENT_ID=your_client_id
```
Without these, the app runs in friendly guest mode.

---

## ✅ Demo Checklist
- [ ] Open two tabs → join the same room id  
- [ ] Type in **Note** mode → both tabs stay in sync  
- [ ] Toggle to **Code** → type and change language  
- [ ] Edit the **Room title** → updates on both  
- [ ] Refresh one tab → content persists (Mongo snapshot)

---

## 🧪 Ideas to extend
- Slash commands (/todo, /h1, /divider)
- Comments + reactions
- Named cursors and selection highlights
- Share links with roles (editor/viewer)
- Export to Markdown / PDF
- Presence avatars from OAuth provider

---

## 📜 Scripts You’ll Use
```bash
# Docker
docker compose up --build
docker compose down -v               # reset data

# Local dev
cd server && npm run dev
cd client && npm run dev
```
