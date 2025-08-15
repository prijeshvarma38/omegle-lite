# Omegle‑Lite (Free)

Free, minimal Omegle‑style random 1‑to‑1 video chat built with **Node.js + Socket.io + WebRTC**.

✅ Works on mobile and desktop  
✅ Random matching with **Next** button  
✅ Text chat + mic/cam toggle  
✅ Free STUN by default, optional TURN (if you add credentials)  

> **Note**: For reliable connections across all networks, you eventually need a TURN server.

---

## Quick Start (Local)

1. Install **Node.js 18+**.
2. Open a terminal and run:
   ```bash
   npm install
   npm start
   ```
3. Open **http://localhost:3000** in **two browser tabs** or on **two devices** (same network is easiest).
4. Click **Start** in both, allow camera/mic, and you should connect.

---

## Environment (optional)

Create a `.env` file (you can copy `.env.example`) to customize:
```ini
# Comma‑separated list
STUN_URLS=stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302

# Add TURN to improve reliability (optional)
TURN_URLS=turn:global.turn.metered.ca:80,turn:global.turn.metered.ca:443,turns:global.turn.metered.ca:443
TURN_USERNAME=your_user
TURN_PASSWORD=your_pass

# CORS (optional)
CORS_ORIGIN=https://your-frontend.example,https://your-other.example
```

---

## Deploy Free (supports WebSockets)

- **Render** (simple): Create a new *Web Service* from your repo.
  - Build command: `npm install`
  - Start command: `node server.js`
  - Port: use `process.env.PORT` (already in code)
  - Works with HTTPS + WebSockets
- **Koyeb** (also supports WebSockets): Push Docker or Git repo and expose a port.

For static-only hosts like Vercel/Netlify, you still need a separate Node server for Socket.io.

---

## TURN Servers (optional)

WebRTC often works with **STUN only**, but some networks require **TURN**. You can:
- Use **Open Relay** (free 20GB/mo): https://www.metered.ca/tools/openrelay/
- Use **ExpressTURN** (free tier): https://www.expressturn.com/
- Or self-host **coturn** on a cheap VPS (Hetzner/Oracle Free Tier).

Update `.env` with TURN values. The client fetches `/config` automatically.

---

## Safety & Moderation (important)

- Add a **Report** button and store reports server-side.
- Consider **blur** or **click-to-reveal** remote video until both users opt-in.
- Add simple **rate limiting** and **IP blocking** for abuse.
- Show **community guidelines** and age‑appropriate notices.

---

## Project Structure

```text
omegle-lite/
├─ public/
│  ├─ index.html
│  ├─ style.css
│  ├─ app.js
│  └─ rtc.js
├─ server.js
├─ package.json
├─ .env.example
└─ README.md
```

---

## License
MIT — do anything, but no liability. Use responsibly.
