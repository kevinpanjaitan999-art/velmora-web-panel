# VELMORA CLUB — Web Control Center (Full-Stack)

Panel web live untuk **(GACHA) VELMORA CLUB** (`Place ID: 93429126952699`).

## Struktur Folder
- `server.js` — Backend Express + API + command queue + penyimpanan `data/state.json`
- `public/index.html` — Web Dashboard (Musik/DJ, Donasi, Player Join, Restart Server, DataStore, Live Sync)
- `roblox/VelmoraWebBridge.server.lua` — Script untuk `ServerScriptService` di Roblox Studio

## Cara Deploy (Untuk Mendapatkan Link `https://` Publik)

### Opsi 1: Railway / Render / Fly.io (Paling Mudah)
1. Upload folder `velmora-web-panel` ke GitHub repository Anda.
2. Buat project baru di **Railway** atau **Render** dari repo tersebut.
3. Set Environment Variable:
   - `API_KEY` = isi dengan password/rahasia kuat (misalnya `velmora_rahasia_9988`)
4. Deploy! Anda akan langsung mendapatkan URL publik, misalnya `https://velmora-panel.up.railway.app`.

### Opsi 2: Jalankan Lokal / VPS
```bash
npm install
API_KEY=velmora_rahasia_9988 npm start
```
Buka `http://localhost:3000`.

## Cara Menghubungkan ke Game Roblox
1. Di Roblox Studio, aktifkan **Game Settings > Security > Allow HTTP Requests**.
2. Buat Script baru di `ServerScriptService`, lalu tempel isi file `roblox/VelmoraWebBridge.server.lua`.
3. Ubah `API_BASE` menjadi URL hasil deploy Anda dan `API_KEY` sama dengan di server.
4. **Publish** game Roblox Anda.
5. Buka link web dashboard Anda, masukkan `API_KEY` untuk login, dan semua data akan sinkron live.
