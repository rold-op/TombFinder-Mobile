# TombFinder Mobile App 📱🪦

A mobile application designed for **Cemetery Field Staff** (tombstone OCR capture, GPS plot tagging, and offline syncing) and the **General Public** (deceased record searching and cemetery plot map navigation).

---

## 🌟 Key Features

### 1. 👥 Public Mode (Visitors & Family Members)
- **Fast Deceased Search:** Search by name, year, sector, or plot ID.
- **Memorial View:** Detailed record modal with birth & death dates, epitaph inscriptions, verified badges, and tombstone photos.
- **Interactive Cemetery Map:** Visual plot grid showing Occupied, Reserved, and Available plots.
- **"Locate Me" GPS:** Live GPS geolocation showing where the visitor is standing inside the cemetery.
- **Directions:** 1-tap route navigation via Google Maps directly to the grave coordinates.

### 2. 🛡️ Staff Mode (Field Surveyors & Administration)
- **PaddleOCR Field Camera:**
  - Auto-opens rear camera (`capture="environment"`).
  - High-precision GPS telemetry tagging (`accuracy ±X meters`).
  - **On-Device Image Compressor:** Automatically downscales large 12–48MP mobile photos to ~1920px before sending, cutting bandwidth from 10MB down to ~800KB.
  - Runs against the backend's **PaddleOCR PP-OCRv4 Server Model** for maximum text recognition accuracy.
  - Interactive Review: Bounding boxes, confidence score, suggested name, dates, plot number, and epitaph.
  - **1-Tap Publish:** Directly commits the verified tombstone to the central database.
- **Offline Scans Queue:**
  - When working in cemetery dead zones without cellular reception, staff can tap **"Save to Offline Queue"**.
  - All scans (photo, GPS, timestamp) are stored locally on the phone.
  - Tap **"Sync All"** once back in Wi-Fi / cellular coverage to automatically upload the batch to the server.

---

## 🚀 Quick Start

1. Double-click `START-MOBILE-APP.bat` (or run `npm install && npm run dev`).
2. Vite will display a local network URL, for example:
   ```
   ➜  Local:   http://localhost:5173/
   ➜  Network: http://192.168.1.105:5173/
   ```
3. Open `http://192.168.1.105:5173` on your smartphone browser (Chrome or Safari).

### 🌐 Connecting to the Server (Wi-Fi or 4G/5G)
- In the top bar, tap the **Settings icon** (⚙️).
- Set your **TombFinder Web Server URL**:
  - Local Wi-Fi: `http://192.168.1.xxx:3000`
  - Over 4G/5G mobile data: Your Cloudflare Tunnel URL (e.g. `https://cemetery.trycloudflare.com`)
- Tap **"Test Ping"** to verify connection and latency.

### 🔑 Staff Mode Passcode
- Tap **"Visitor Mode"** in the top header.
- Enter default PIN: `1234` or `admin`.

---

## 📦 Native Android / iOS Build (Capacitor)

This project includes Capacitor for native Android and iOS APK/IPA packaging:

```bash
# 1. Build web bundle
npm run build

# 2. Add Android platform
npx cap add android

# 3. Open in Android Studio
npx cap open android
```
