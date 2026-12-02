<p align="center">
  <img src="https://raw.githubusercontent.com/cosmkiwi/loyal/main/src/assets/loyal_hero.png" width="600" alt="Loyal Hero Image">
</p>

# 🏷️ Loyal

**Elegant, Private, Local Loyalty Card Storage**

An ultra-minimalist, privacy-first Progressive Web App (PWA) designed to replace bloated loyalty apps. No tracking, no accounts, no cloud—just your barcodes stored securely and locally on your device.

## 🚀 Getting Started

1. Open the [Live Link](https://cosmkiwi.github.io/loyal/) in your mobile browser.
2. Add your store cards via camera scan, screenshot/image import, or manual entry.
3. Tap **"Install App"** or **"Add to Home Screen"** in your browser menu.

## ✨ Features

- **Zero Bloat:** Built with Svelte 5 and lazy-loaded camera scanning for instant cold starts at the checkout.
- **Privacy First:** Data stays in your browser's `localStorage` with persistent storage support. Nothing is ever uploaded.
- **Offline Ready:** Powered by `vite-plugin-pwa` and Workbox for 100% reliability with zero cell signal.
- **Flexible Scanning & Formats:** Scan cards with your camera or import from a screenshot/photo, with automatic format detection (`Code 128`, `EAN-13`, `EAN-8`, `UPC`, `Code 39`, `ITF`, `Codabar`, and `QR`).
- **Checkout Optimized:** Native Wake Lock API keeps the screen awake, tap any barcode to expand full-screen (auto-rotated for portrait 1D scanning), tap to copy barcode/member IDs, and use Android's Back button to close cards naturally.
- **Organized Your Way:** Regional brand presets (`NZ` & `AU`), custom colors, optional notes, instant search, drag-to-reorder, compact Grid/List view toggle, and Light/Dark/System themes.
- **Local Backup & Restore:** Export your wallet to JSON and restore with either **Merge** (keep existing cards) or **Replace**.

## 🛠️ Tech Stack

- **Svelte 5:** Declarative, compiler-based framework for a tiny, highly optimized footprint.
- **TypeScript:** End-to-end type safety for rock-solid data integrity.
- **Vite + Bun:** Modern build toolchain for instant dev serving and optimized asset delivery.
- **JsBarcode & node-qrcode:** Lightweight libraries for 1D barcode and QR code generation.
- **Html5Qrcode:** Lazy-loaded in-browser camera and image barcode scanning.
- **Service Workers:** Automated via Workbox for full offline caching.

## 🚀 Development

If you want to run this locally:

1. **Install Dependencies:**

   ```bash
   bun install
   ```

2. **Start Dev Server:**

   ```bash
   bun dev
   ```

3. **Type-Check:**

   ```bash
   bun run check
   ```

4. **Build for Production:**

   ```bash
   bun run build
   ```

## 📜 License

MIT © Cosm Kiwi
