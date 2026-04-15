# MedTranslate 🌐

Real-time medical translation app. Doctor generates a QR code, patient scans it
with their phone — both can speak and hear translations instantly. No app install
needed for the patient.

## Deploy to Vercel (Free)

### Option A: Via GitHub (Recommended)

1. Push this project to GitHub
2. Go to [vercel.com](https://vercel.com) and sign in with GitHub
3. Click **Add New → Project**
4. Select your `medtranslate` repo
5. Click **Deploy** — Vercel auto-detects Vite, no config needed
6. Done! Your app is live at `https://medtranslate-xxx.vercel.app`

### Option B: Via CLI (No GitHub needed)

```bash
npm install -g vercel
cd medtranslate-deploy
vercel
```

Follow the prompts. Your app will be live in ~60 seconds.

## How It Works

- **No backend server needed** — uses PeerJS (WebRTC) for direct
  peer-to-peer communication between devices
- **Translation** — MyMemory API (free, no API key)
- **Speech** — Browser-native Web Speech API
- **QR Code** — Generated client-side as SVG

## Tech Stack

Everything runs in the browser. Vercel just serves the static files.

- React + Vite (frontend)
- PeerJS (peer-to-peer WebRTC — free cloud signaling server included)
- MyMemory API (translation — free, no key)
- Web Speech API (speech-to-text + text-to-speech)
