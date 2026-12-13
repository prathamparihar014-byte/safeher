# SafeHer — Women Safety Web Application (MERN PWA)

SafeHer is a complete, mobile-first Progressive Web App (PWA) built with the MERN stack (MongoDB, Express, React, Node.js), Socket.io, WebRTC, and Leaflet + OpenStreetMap.

## Implemented Features (Phases 1–7)

1. **Auth, Privacy & Trusted Pairing**
   - JWT access + refresh tokens in `httpOnly` cookies with refresh rotation and `bcryptjs` password hashing.
   - Role-based access control (`user`, `trusted`, `admin`).
   - AES-256-GCM encryption at rest for Emergency Medical Info (shared **only** during an active SOS).
   - Consent-first pairing: 6-digit single-use code, QR code, or email/phone invite; explicit user approval required; max 5 trusted contacts; pause/resume/remove anytime; no remote camera/mic activation.

2. **SOS Triggers & Live Tracking**
   - Big SOS button, **Share Live Now**, and **Silent SOS** mode.
   - **Hands-free triggers**: Shake (`DeviceMotionEvent` with iOS permission flow), Voice (`"help"`, `"help me"`, `"bachao"` via Web Speech API), Scream/Loud Noise detector (Web Audio `AnalyserNode` with 10-second `"Are you safe?"` countdown).
   - **Safe Journey Timer**: Destination + travel duration with automatic overdue SOS trigger.
   - **Fake Call**: Custom caller name, synthesized ringtone, delay timer, and realistic incoming/active call screen.
   - **No-login Public Tracking Link**: Random token that expires immediately when the user taps **"I'm safe"**.

3. **Camera/Mic Evidence & WebRTC Live Streaming**
   - Immediate photo capture + 5-second `MediaRecorder` chunks uploaded to Cloudinary (with automatic local `/uploads` fallback when Cloudinary env vars are not set).
   - WebRTC live video & audio streaming via Socket.io signaling (`webrtc-offer`, `webrtc-answer`, `webrtc-ice`) with STUN + configurable TURN.
   - **Trusted Guardian Dashboard**: Real-time SOS alert with sound, live video player, moving Leaflet map marker, battery level, medical info, one-tap Call User / Call 112, **"I have responded"**, and evidence download.

4. **History, Safety Map, Resources & Admin**
   - **Incident History**: Filterable/searchable alert log with Leaflet trail, immutable evidence list, notified/watched logs, and **PDF report export** (`jspdf`).
   - **Safety Map**: Unsafe area reporting (category, description, optional photo, anonymous option), proximity warning within 350m, Nearby Help (police, hospitals, pharmacies, shelters with one-tap call), and **Safe Route** detour suggestion.
   - **Helplines & Rights**: One-tap `112`, `1091`, `181`, `100`, self-defense tips, and legal rights.
   - **Admin Panel**: Live alerts map, analytics (alerts/day, trigger breakdown, avg response time, hotspots), report verification, place management, user moderation, and audit logs.
   - **i18n & PWA**: English, Hindi, and Gujarati translations, Dark/Light mode, installable PWA (`vite-plugin-pwa`).

---

## Running Locally

### 1. Environment Setup
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
Ensure MongoDB is running locally (`mongodb://127.0.0.1:27017/safeher`) or set `MONGODB_URI` to MongoDB Atlas.

### 2. Install & Run
```powershell
# Terminal 1 (Backend on http://localhost:5000)
cd server
npm install
npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client
npm install
npm run dev
```

### 3. Run Automated Tests & Build
```powershell
cd server
npm test

cd ../client
npm run build
```

---

## Security Review & Production Deployment Guide
- **HTTPS Required**: Camera, Microphone, Geolocation, DeviceMotion, and Web Push **require HTTPS** in production (deploy behind Nginx/Caddy/Cloudflare/Vercel/Render with TLS).
- **Secrets**: Generate strong 32+ character `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` and a 64-hex-char `ENCRYPTION_KEY`.
- **Optional External Services** (all gracefully fall back locally when unset):
  - `CLOUDINARY_*` for cloud video/audio/photo evidence storage.
  - `SMTP_*` and `VAPID_*` for email and Web Push notifications.
  - `TWILIO_ENABLED=true` + `TWILIO_*` for SMS alerts.
  - `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` for NAT-traversal in WebRTC across mobile networks.
- **API Docs**: Import `docs/SafeHer.postman_collection.json` into Postman.
- **Docker**: Run `docker compose up --build` to launch MongoDB + SafeHer API together.
