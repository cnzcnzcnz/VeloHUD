# VeloHUD Studio

A 100% client-side, browser-based GPS & telemetry video overlay studio. Syncs **`.fit` and `.gpx`** activity logs from any bike computer or smartwatch with footage from **any camera** (Android, iPhone, GoPro, DJI, Insta360), renders customizable live HUD gauges, and exports composited videos locally without uploading files to any server.

![Client-Side](https://img.shields.io/badge/Rendering-100%25%20Client--Side-10b981)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero%20%28Single%20HTML%29-3b82f6)
![Telemetry Formats](https://img.shields.io/badge/Telemetry-.FIT%20%7C%20.GPX-f97316)
![Cross-Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-6366f1)

---

## Features

- **100% Local & Private Processing:** Video decoding, binary `.fit` / `.gpx` parsing, canvas compositing, and video encoding happen entirely inside your browser. No cloud uploads, no file size limits, and zero server costs.
- **Universal Device & Camera Support:** Works with any standard `.mp4`, `.mov`, or `.webm` video file and any standard `.fit` or `.gpx` activity export.
- **Native `.FIT` & `.GPX` Telemetry Parsing:** Built-in client-side binary ANT+/Garmin `.FIT` parser and XML `.GPX` parser extracting:
  - Speed (`km/h` / `mph`)
  - Heart Rate (`bpm`)
  - Cadence (`rpm`)
  - Power (`W`)
  - Elevation & Gradient (`m` / `%`)
  - GPS Track Coordinates (`lat` / `lon`)
- **Automatic Timestamp Sync + Micro-Offset:** Matches video creation/recording timestamps with GPS UTC timestamps, plus a fine-grained `±0.1s` offset slider to align braking or sprint frames cleanly (including cameras without internal GPS clocks).
- **Interactive Drag-and-Drop HUD Canvas:** Reposition any telemetry widget directly on the video preview canvas, toggle individual metrics, and customize accent colors and themes.
- **Flexible Aspect Ratios & Overlay-Only Export:**
  - **Original**, **9:16 Vertical (Reels / Shorts / TikTok)**, and **16:9 Landscape** framing.
  - **Overlay-Only Mode** (Chroma Green `#00FF00` or Transparent) for dropping telemetry layers into external NLEs like DaVinci Resolve, Premiere Pro, or CapCut.
- **Instant Sample Ride Mode:** Includes a procedural cycling simulation so you can test HUD layouts and exports immediately without needing test files on hand.

---

## Supported Devices & Formats

| Category | Compatible Hardware & Software |
| :--- | :--- |
| **Cameras** | Android phones (Samsung, Pixel, Xiaomi, etc.), iPhone, GoPro, DJI Osmo Action, Insta360, Drones, Dashcams (`.mp4`, `.mov`, `.webm`) |
| **Bike Computers** | iGPSPORT, Garmin Edge, Wahoo ELEMNT, Bryton, Magene, Hammerhead Karoo, Coospo (`.fit`, `.gpx`) |
| **Smartwatches & Apps** | Garmin, Coros, Suunto, Apple Watch (via HealthFit/Strava), Samsung Health, Strava / Komoot GPX exports |
| **Operating Systems** | Windows, macOS, Linux, Android, and iPadOS (modern desktop Chromium browsers recommended for high-bitrate export) |

---

## Repository Structure

```text
velohud-studio/
├── index.html          # Self-contained application (UI, FIT/GPX parsers, Canvas HUD renderer, Exporter)
└── README.md           # Project documentation
