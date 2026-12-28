const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || "velmora-ganti-secret-ini";
const DATA_DIR = process.env.VERCEL ? "/tmp/velmora-data" : path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "state.json");

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

try {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
} catch {}

const DEFAULT_TRACKS = [
  { Id: "78526317565536", Title: "IS IT YOU STADIUM BREAKBEAT", Artist: "CenzDJLibrary", Speed: 0.43, Genre: "Breakbeat Stadium", ImageId: "rbxassetid://119828674332021", Color: "#8b5cf6" },
  { Id: "87943561798624", Title: "DJ WAITING BREAKBEAT STADIUM REMIX TERBARU VIRAL 2026", Artist: "CenzDJLibrary", Speed: 0.43, Genre: "Breakbeat Stadium", ImageId: "rbxassetid://119828674332021", Color: "#06b6d4" },
  { Id: "136585249795554", Title: "STOP THE WEDDING BREAKBEAT STADIUM", Artist: "CenzDJLibrary", Speed: 0.43, Genre: "Breakbeat Stadium", ImageId: "rbxassetid://119828674332021", Color: "#ec4899" },
  { Id: "111229263225457", Title: "PEOPLE X TERMINATOR | Mashup by la$tphnx", Artist: "la$tphnx", Speed: 0.43, Genre: "Mashup / Remix", ImageId: "rbxassetid://119828674332021", Color: "#f59e0b" },
  { Id: "121710210408692", Title: "MILLION STARS BREAKBEAT STADIUM", Artist: "CenzDJLibrary", Speed: 0.43, Genre: "Breakbeat Stadium", ImageId: "rbxassetid://119828674332021", Color: "#6366f1" },
  { Id: "137426719639028", Title: "I DON'T KNOW WHY STADIUM BREAKBEAT", Artist: "CenzDJLibrary", Speed: 0.43, Genre: "Breakbeat Stadium", ImageId: "rbxassetid://119828674332021", Color: "#10b981" }
];

function loadState() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    }
  } catch (e) {
    console.error("Failed to load state:", e.message);
  }
  return {
    tracks: DEFAULT_TRACKS,
    audio: { vol: 0.6, bass: 2.5, mid: 0.5, treble: 1.0, autoPlay: true, allowAudioId: true },
    donations: [],
    players: [],
    servers: {},
    commands: [],
    phase: "idle",
    log: [{ t: new Date().toISOString(), msg: "Velmora Web Backend siap menerima koneksi Roblox." }]
  };
}

let state = loadState();

function saveState() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
}

function addLog(msg) {
  state.log.unshift({ t: new Date().toISOString(), msg });
  state.log = state.log.slice(0, 100);
}

function queueCommand(type, payload) {
  state.commands.push({
    id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    type,
    payload,
    createdAt: Date.now(),
    consumedBy: []
  });
  state.commands = state.commands.slice(-50);
}

function auth(req, res, next) {
  const key = req.headers["x-api-key"] || (req.headers.authorization || "").replace(/^Bearer\s+/i, "") || req.query.key;
  if (!key || key !== API_KEY) {
    return res.status(401).json({ error: "API Key salah atau kosong" });
  }
  next();
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, name: "velmora-web-panel", servers: Object.keys(state.servers).length });
});

app.get("/api/state", auth, (req, res) => {
  const now = Date.now();
  // Clean stale servers (> 45s without heartbeat)
  for (const [jid, srv] of Object.entries(state.servers)) {
    if (now - srv.lastSeen > 45000) delete state.servers[jid];
  }
  res.json(state);
});

// ==================== MUSIC ====================
app.post("/api/music", auth, (req, res) => {
  const { action, index, track } = req.body;
  if (action === "add" && track) {
    const clean = {
      Id: String(track.Id || "").replace(/[^0-9]/g, "") || String(track.Id || ""),
      Title: String(track.Title || "Untitled"),
      Artist: String(track.Artist || "VELMORA DJ"),
      Speed: Number(track.Speed) || 0.43,
      Genre: String(track.Genre || "Breakbeat Stadium"),
      ImageId: String(track.ImageId || "rbxassetid://119828674332021"),
      Color: String(track.Color || "#8b5cf6")
    };
    state.tracks.unshift(clean);
    queueCommand("music_add", clean);
    addLog(`Tambah lagu: "${clean.Title}" (ID ${clean.Id}, ${clean.Speed}x)`);
  } else if (action === "update" && typeof index === "number" && state.tracks[index]) {
    state.tracks[index] = { ...state.tracks[index], ...track };
    queueCommand("music_update", state.tracks[index]);
    addLog(`Update lagu: "${state.tracks[index].Title}"`);
  } else if (action === "delete" && typeof index === "number" && state.tracks[index]) {
    const removed = state.tracks.splice(index, 1)[0];
    queueCommand("music_delete", { Id: removed.Id, Title: removed.Title });
    addLog(`Hapus lagu: "${removed.Title}"`);
  }
  saveState();
  res.json({ ok: true, tracks: state.tracks });
});

app.post("/api/audio", auth, (req, res) => {
  state.audio = { ...state.audio, ...req.body };
  queueCommand("audio_config", state.audio);
  addLog(`Update Audio Chain (Vol ${state.audio.vol}, Bass ${state.audio.bass})`);
  saveState();
  res.json({ ok: true, audio: state.audio });
});

// ==================== DONATIONS & PLAYERS (WEB MANUAL) ====================
app.post("/api/donations", auth, (req, res) => {
  const { user, amount, fx, msg, type } = req.body;
  const entry = {
    id: Date.now(),
    time: new Date().toISOString(),
    user: String(user || "Anonymous"),
    amount: Math.max(10, Number(amount) || 10),
    fx: String(fx || "Calling Card"),
    msg: String(msg || ""),
    type: String(type || "FAKE")
  };
  state.donations.unshift(entry);
  state.donations = state.donations.slice(0, 200);
  if (type === "FAKE" || type === "LIVE_FX") queueCommand("fake_donate", entry);
  addLog(`Donasi ${entry.type}: ${entry.user} — R$ ${entry.amount}`);
  saveState();
  res.json({ ok: true, entry });
});

// ==================== SERVER CONTROL ====================
app.post("/api/server/restart", auth, (req, res) => {
  const seconds = Math.max(5, Math.min(300, Number(req.body.seconds) || 30));
  const message = String(req.body.message || "Server restart oleh Admin Web VELMORA CLUB.");
  state.phase = "countdown";
  queueCommand("restart", { seconds, message });
  addLog(`Restart Server dikirim (${seconds}s): "${message}"`);
  saveState();
  res.json({ ok: true });
});

app.post("/api/server/cancel-restart", auth, (req, res) => {
  state.phase = "idle";
  queueCommand("cancel_restart", {});
  addLog("Restart Server dibatalkan -> idle");
  saveState();
  res.json({ ok: true });
});

app.post("/api/server/announce", auth, (req, res) => {
  const message = String(req.body.message || "").slice(0, 140);
  if (!message) return res.status(400).json({ error: "Pesan kosong" });
  queueCommand("announce", { message });
  addLog(`Announce Global: "${message}"`);
  saveState();
  res.json({ ok: true });
});

app.post("/api/server/fx", auth, (req, res) => {
  const fx = String(req.body.fx || "Starfall");
  queueCommand("admin_fx", { fx });
  addLog(`Admin FX dipicu: ${fx}`);
  saveState();
  res.json({ ok: true });
});

// ==================== ROBLOX LIVE WEBHOOKS ====================
app.post("/api/roblox/heartbeat", auth, (req, res) => {
  const { jobId, placeId, players, phase } = req.body;
  const jid = String(jobId || "studio");
  state.servers[jid] = {
    jobId: jid,
    placeId: String(placeId || "93429126952699"),
    playerCount: Array.isArray(players) ? players.length : 0,
    lastSeen: Date.now()
  };
  if (phase) state.phase = String(phase);
  if (Array.isArray(players)) {
    const onlineIds = new Set(players.map(p => String(p.userId)));
    for (const p of state.players) {
      if (p.jobId === jid && !onlineIds.has(String(p.userId))) p.status = "left";
    }
    for (const rp of players) {
      const idx = state.players.findIndex(x => String(x.userId) === String(rp.userId));
      const rec = {
        name: rp.name,
        userId: String(rp.userId),
        role: rp.role || "GUEST",
        level: rp.level || 1,
        joined: idx >= 0 ? state.players[idx].joined : new Date().toISOString(),
        status: "online",
        jobId: jid
      };
      if (idx >= 0) state.players[idx] = rec;
      else state.players.unshift(rec);
    }
    state.players = state.players.slice(0, 200);
  }
  saveState();
  res.json({ ok: true });
});

app.post("/api/roblox/player-join", auth, (req, res) => {
  const { userId, name, role, level, jobId } = req.body;
  const rec = {
    name: String(name || "Player"),
    userId: String(userId || "0"),
    role: String(role || "GUEST"),
    level: Number(level) || 1,
    joined: new Date().toISOString(),
    status: "online",
    jobId: String(jobId || "live")
  };
  const idx = state.players.findIndex(x => x.userId === rec.userId);
  if (idx >= 0) state.players[idx] = rec;
  else state.players.unshift(rec);
  state.players = state.players.slice(0, 200);
  addLog(`Player Join: ${rec.name} (${rec.role}, ID ${rec.userId})`);
  saveState();
  res.json({ ok: true });
});

app.post("/api/roblox/player-leave", auth, (req, res) => {
  const uid = String(req.body.userId || "");
  const p = state.players.find(x => x.userId === uid);
  if (p) {
    p.status = "left";
    addLog(`Player Leave: ${p.name}`);
    saveState();
  }
  res.json({ ok: true });
});

app.post("/api/roblox/donation", auth, (req, res) => {
  const { user, userId, amount, fx, msg } = req.body;
  const entry = {
    id: Date.now(),
    time: new Date().toISOString(),
    user: String(user || "Player"),
    userId: String(userId || ""),
    amount: Number(amount) || 10,
    fx: String(fx || "Standard"),
    msg: String(msg || ""),
    type: "REAL"
  };
  state.donations.unshift(entry);
  state.donations = state.donations.slice(0, 200);
  addLog(`DONASI REAL: ${entry.user} — R$ ${entry.amount}`);
  saveState();
  res.json({ ok: true });
});

app.get("/api/roblox/commands", auth, (req, res) => {
  const jid = String(req.query.jobId || "studio");
  const pending = [];
  for (const cmd of state.commands) {
    if (!cmd.consumedBy.includes(jid)) {
      cmd.consumedBy.push(jid);
      pending.push({ id: cmd.id, type: cmd.type, payload: cmd.payload });
    }
  }
  saveState();
  res.json({ ok: true, commands: pending, tracks: state.tracks, audio: state.audio });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`VELMORA CLUB Web Panel berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
