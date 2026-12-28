-- VELMORA CLUB | Live Web Bridge
-- Taruh Script ini di ServerScriptService (bukan LocalScript).
-- Pastikan Game Settings -> Security -> Allow HTTP Requests = ON.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MessagingService = game:GetService("MessagingService")
local Workspace = game:GetService("Workspace")

-- GANTI DENGAN URL BACKEND PUBLIK ANDA (HTTPS) & API_KEY YANG SAMA DENGAN SERVER.JS
local API_BASE = "https://DOMAIN-WEB-ANDA.up.railway.app"
local API_KEY  = "velmora-ganti-secret-ini"

local JOB_ID = (game.JobId ~= "" and game.JobId) or "studio-edit"
local HEADERS = { ["x-api-key"] = API_KEY }

local function post(path, body)
	task.spawn(function()
		pcall(function()
			HttpService:RequestAsync({
				Url = API_BASE .. path,
				Method = "POST",
				Headers = {
					["Content-Type"] = "application/json",
					["x-api-key"] = API_KEY,
				},
				Body = HttpService:JSONEncode(body),
			})
		end)
	end)
end

local function getRole(plr)
	local ok, label = pcall(function()
		local pack = ReplicatedStorage:FindFirstChild("NXS11_99E5F0A908D")
		if pack and pack:FindFirstChild("NXS11_8F574EE2DAD") then
			local access = require(pack.NXS11_8F574EE2DAD)
			return access.GetLabel(plr)
		end
		return "GUEST"
	end)
	return (ok and label) or "GUEST"
end

-- 1. Player Join & Leave Log
Players.PlayerAdded:Connect(function(plr)
	post("/api/roblox/player-join", {
		userId = plr.UserId,
		name = plr.Name,
		role = getRole(plr),
		level = 1,
		jobId = JOB_ID,
	})
end)

Players.PlayerRemoving:Connect(function(plr)
	post("/api/roblox/player-leave", {
		userId = plr.UserId,
		name = plr.Name,
		jobId = JOB_ID,
	})
end)

-- 2. BindableEvent opsional untuk dicatat saat ada Donasi Real dari script donasi Anda
local donateHook = ReplicatedStorage:FindFirstChild("VelmoraWebDonateHook")
if not donateHook then
	donateHook = Instance.new("BindableEvent")
	donateHook.Name = "VelmoraWebDonateHook"
	donateHook.Parent = ReplicatedStorage
end
donateHook.Event:Connect(function(user, userId, amount, fx, msg)
	post("/api/roblox/donation", {
		user = user,
		userId = userId,
		amount = amount,
		fx = fx or "Standard",
		msg = msg or "",
	})
end)

-- 3. Eksekusi perintah dari Web
local function handleCommand(cmd)
	local t = cmd.type
	local p = cmd.payload or {}

	if t == "music_add" then
		local dj = Workspace:FindFirstChild("CenzDJLibrary")
		if dj and p.Id then
			local s = Instance.new("Sound")
			s.Name = tostring(p.Title or ("Track_" .. tostring(p.Id)))
			s.SoundId = "rbxassetid://" .. tostring(p.Id):gsub("%D", "")
			s.PlaybackSpeed = tonumber(p.Speed) or 0.43
			s.Parent = dj
		end
	elseif t == "restart" then
		local rst = ReplicatedStorage:FindFirstChild("NOCT_Restart")
		if rst then
			rst:SetAttribute("Phase", "countdown")
			rst:SetAttribute("WebMessage", tostring(p.message or "Server restarting..."))
		end
	elseif t == "cancel_restart" then
		local rst = ReplicatedStorage:FindFirstChild("NOCT_Restart")
		if rst then
			rst:SetAttribute("Phase", "idle")
		end
	elseif t == "announce" then
		pcall(function()
			MessagingService:PublishAsync("STUDIODEV57_NEXUS9_ADMIN_ANNOUNCE_V1", {
				message = tostring(p.message or ""),
				sender = "WEB PANEL",
			})
		end)
	end
end

-- 4. Polling Perintah (tiap 4 detik) & Heartbeat (tiap 12 detik)
task.spawn(function()
	while true do
		local ok, res = pcall(function()
			return HttpService:RequestAsync({
				Url = API_BASE .. "/api/roblox/commands?jobId=" .. HttpService:UrlEncode(JOB_ID),
				Method = "GET",
				Headers = HEADERS,
			})
		end)
		if ok and res and res.Success then
			local decOk, data = pcall(function()
				return HttpService:JSONDecode(res.Body)
			end)
			if decOk and data and type(data.commands) == "table" then
				for _, cmd in ipairs(data.commands) do
					handleCommand(cmd)
				end
			end
		end
		task.wait(4)
	end
end)

task.spawn(function()
	while true do
		local list = {}
		for _, plr in ipairs(Players:GetPlayers()) do
			table.insert(list, {
				userId = plr.UserId,
				name = plr.Name,
				role = getRole(plr),
				level = 1,
			})
		end
		local rst = ReplicatedStorage:FindFirstChild("NOCT_Restart")
		post("/api/roblox/heartbeat", {
			jobId = JOB_ID,
			placeId = game.PlaceId,
			players = list,
			phase = rst and rst:GetAttribute("Phase") or "idle",
		})
		task.wait(12)
	end
end)
