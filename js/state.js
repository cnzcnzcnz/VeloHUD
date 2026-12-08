'use strict';

const state = {
  isDemoMode: false,
  demoPlaying: false,
  demoTime: 0,
  demoLastFrameTime: 0,

  videoLoaded: false,
  videoDuration: 0,
  videoWidth: 1920,
  videoHeight: 1080,
  videoStartMs: null,
  videoTsSource: '--',
  clipRideOffsetSec: 0,
  offsetSeconds: 0,

  telemetryRecords: [],
  rideStartMs: null,
  rideEndMs: null,
  gpsBounds: null,
  hasPower: false,
  hasHR: false,
  hasCadence: false,

  aspectRatio: 'original',
  units: 'metric',
  bgMode: 'video',
  accentColor: '#38bdf8',
  hudScale: 1.0,
  hudOpacity: 0.72,

  widgets: {
    speed: true,
    map: true,
    hr: true,
    cad: true,
    power: true,
    elevation: true,
    stats: true
  },

  widgetPositions: {
    speed:      { x: 0.018, y: 0.695 },
    map:        { x: 0.888, y: 0.028 },
    hr:         { x: 0.700, y: 0.695 },
    cad:        { x: 0.700, y: 0.830 },
    power:      { x: 0.820, y: 0.830 },
    elevation:  { x: 0.531, y: 0.830 },
    stats:      { x: 0.018, y: 0.028 }
  },

  draggingWidget: null,
  dragOffset: { x: 0, y: 0 },
  isExporting: false,
  exportCancelled: false,
  activePreset: 'broadcast'
};

const renderedWidgetBoxes = {};
const canvas  = document.getElementById('previewCanvas');
const ctx     = canvas.getContext('2d');
const videoEl = document.getElementById('sourceVideo');

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const cls = type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : 'toast-info';
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(4px)';
    el.style.transition = 'opacity 0.25s, transform 0.25s';
    setTimeout(() => el.remove(), 280);
  }, 3600);
}

function formatDuration(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
