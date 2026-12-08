'use strict';

// ── Tab switching ────────────────────────────────────────────────────────────

document.querySelectorAll('.inspector-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.inspector-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-panel').forEach(p => p.style.display = 'none');
    document.getElementById(`tab-${target}`).style.display = '';
    if (target === 'media') drawRideSparkline();
  });
});

// ── Sync UI ──────────────────────────────────────────────────────────────────

function updateSyncUI() {
  document.getElementById('lblVideoStart').textContent =
    state.videoStartMs ? new Date(state.videoStartMs).toISOString().substr(11, 8) : '--:--:--';
  document.getElementById('lblVideoTsSource').textContent = state.videoTsSource;

  if (state.rideStartMs && state.rideEndMs) {
    const sUtc = new Date(state.rideStartMs).toISOString().substr(11, 8);
    const eUtc = new Date(state.rideEndMs).toISOString().substr(11, 8);
    document.getElementById('lblRideWindow').textContent = `${sUtc}–${eUtc}`;
  } else {
    document.getElementById('lblRideWindow').textContent = '--:--:--';
  }

  const effectiveStartSec = Math.max(0, state.clipRideOffsetSec + state.offsetSeconds);
  const startSample   = state.rideStartMs ? getTelemetryAtEpoch(state.rideStartMs + effectiveStartSec * 1000) : null;
  const startDistKm   = startSample ? (startSample.dist / 1000).toFixed(2) : '0.00';
  document.getElementById('lblClipRideMark').textContent = `${formatDuration(effectiveStartSec)} • ${startDistKm} km`;

  const sign = state.offsetSeconds >= 0 ? '+' : '';
  document.getElementById('lblOffsetValue').textContent = `${sign}${state.offsetSeconds.toFixed(1)}s`;
  document.getElementById('sliderOffset').value = Math.max(-30, Math.min(30, state.offsetSeconds));

  if (state.rideStartMs && state.rideEndMs) {
    const rideDurSec = Math.max(1, (state.rideEndMs - state.rideStartMs) / 1000);
    const pct        = Math.max(0, Math.min(100, (effectiveStartSec / rideDurSec) * 100));
    const rideSlider = document.getElementById('sliderRideSeek');
    if (document.activeElement !== rideSlider) rideSlider.value = pct;
  }
  drawRideSparkline();
}

function autoAlignVideoAndRide() {
  if (!state.videoStartMs || !state.rideStartMs) return;
  const diffSec    = (state.videoStartMs - state.rideStartMs) / 1000;
  const rideDurSec = (state.rideEndMs - state.rideStartMs) / 1000;

  if (diffSec >= -120 && diffSec <= rideDurSec + 120) {
    state.clipRideOffsetSec = Math.max(0, Math.min(rideDurSec, diffSec));
    state.offsetSeconds     = 0;
    document.getElementById('syncModeTag').textContent = 'UTC MATCH';
    const sample = getTelemetryAtEpoch(state.rideStartMs + state.clipRideOffsetSec * 1000);
    const km     = sample ? (sample.dist / 1000).toFixed(2) : '0.00';
    showToast(`Auto-synced via ${state.videoTsSource}! Clip starts at ${formatDuration(state.clipRideOffsetSec)} (${km} km).`, 'success');
  } else {
    state.clipRideOffsetSec = 0;
    state.offsetSeconds     = 0;
    document.getElementById('syncModeTag').textContent = 'DATE DIFF';
    showToast(`Video timestamp (${state.videoTsSource}) differs from ride date — scrub Ride Timeline Position to match.`, 'info');
  }
  updateSyncUI();
}

// ── File inputs ──────────────────────────────────────────────────────────────

document.getElementById('inputVideo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  state.isDemoMode  = false;
  state.demoPlaying = false;

  if (videoEl._blobUrl) {
    videoEl.pause();
    videoEl.src = '';
    videoEl.load();
    URL.revokeObjectURL(videoEl._blobUrl);
    videoEl._blobUrl = null;
  }

  const blobUrl    = URL.createObjectURL(file);
  videoEl._blobUrl = blobUrl;
  videoEl.src      = blobUrl;
  videoEl.load();

  const extracted      = await extractMediaCreationTime(file);
  state.videoStartMs   = extracted.timestampMs;
  state.videoTsSource  = extracted.source;

  const onMeta = () => {
    videoEl.removeEventListener('loadedmetadata', onMeta);
    state.videoLoaded   = true;
    state.videoDuration = videoEl.duration;
    state.videoWidth    = videoEl.videoWidth;
    state.videoHeight   = videoEl.videoHeight;

    document.getElementById('emptyStateOverlay').style.display = 'none';
    document.getElementById('videoFileName').textContent   = file.name;
    document.getElementById('videoMetaInfo').textContent   = `${videoEl.videoWidth}×${videoEl.videoHeight} • ${formatDuration(videoEl.duration)}`;
    document.getElementById('mediaStatusBadge').textContent  = 'Ready';
    document.getElementById('mediaStatusBadge').style.color  = 'var(--accent)';
    document.getElementById('mediaStatusBadge').style.borderColor = 'var(--accent-border)';

    if (state.rideStartMs) autoAlignVideoAndRide();
    else updateSyncUI();
  };
  videoEl.addEventListener('loadedmetadata', onMeta);
});

document.getElementById('inputTelemetry').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const ext = file.name.split('.').pop().toLowerCase();
    let records = [];
    if (ext === 'fit') {
      records = parseFIT(await file.arrayBuffer());
    } else if (ext === 'gpx' || ext === 'xml') {
      records = parseGPX(await file.text());
    } else {
      const buf = await file.arrayBuffer();
      try { records = parseFIT(buf); }
      catch { records = parseGPX(new TextDecoder().decode(buf)); }
    }

    const sensors = [
      state.hasHR      ? 'HR'  : null,
      state.hasCadence ? 'CAD' : null,
      state.hasPower   ? 'PWR' : null
    ].filter(Boolean).join(' + ') || 'GPS + Speed';

    document.getElementById('telemetryFileName').textContent = file.name;
    document.getElementById('telemetryMetaInfo').textContent = `${records.length} pts • ${sensors}`;

    if (!state.videoLoaded) {
      state.videoStartMs      = state.rideStartMs;
      state.clipRideOffsetSec = 0;
      document.getElementById('emptyStateOverlay').style.display = 'none';
    } else {
      autoAlignVideoAndRide();
    }
    updateSyncUI();
    showToast(`Loaded ${records.length} telemetry points (${sensors}).`, 'success');
  } catch (err) {
    showToast(`Failed to parse file: ${err.message}`, 'error');
  }
});

// ── Buttons ───────────────────────────────────────────────────────────────────

document.getElementById('btnDemoMode').addEventListener('click', loadSampleDemoRide);
document.getElementById('btnEmptyDemo').addEventListener('click', loadSampleDemoRide);
document.getElementById('btnExport').addEventListener('click', exportCompositedVideo);
document.getElementById('btnCancelExport').addEventListener('click', () => { state.exportCancelled = true; });

document.getElementById('sliderOffset').addEventListener('input', (e) => {
  state.offsetSeconds = parseFloat(e.target.value);
  document.getElementById('syncModeTag').textContent = 'MANUAL';
  updateSyncUI();
});

document.querySelectorAll('.nudge-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const delta         = parseFloat(btn.dataset.nudge);
    state.offsetSeconds = Math.round((state.offsetSeconds + delta) * 10) / 10;
    document.getElementById('syncModeTag').textContent = 'MANUAL';
    updateSyncUI();
  });
});

document.getElementById('sliderRideSeek').addEventListener('input', (e) => {
  if (!state.rideStartMs || !state.rideEndMs) return;
  const pct              = parseFloat(e.target.value) / 100;
  const rideDurSec       = (state.rideEndMs - state.rideStartMs) / 1000;
  state.clipRideOffsetSec = rideDurSec * pct;
  state.offsetSeconds     = 0;
  document.getElementById('syncModeTag').textContent = 'SCRUBBED';
  updateSyncUI();
});

document.getElementById('btnAutoTimestamp').addEventListener('click', autoAlignVideoAndRide);
document.getElementById('btnSyncToStart').addEventListener('click', () => {
  if (!state.rideStartMs) return;
  state.clipRideOffsetSec = 0;
  state.offsetSeconds     = 0;
  document.getElementById('sliderRideSeek').value = 0;
  document.getElementById('syncModeTag').textContent = 'START=0';
  updateSyncUI();
});

// ── Playback ─────────────────────────────────────────────────────────────────

function updatePlayPauseIcons(isPlaying) {
  document.getElementById('iconPlay').style.display  = isPlaying ? 'none' : '';
  document.getElementById('iconPause').style.display = isPlaying ? ''     : 'none';
}

function togglePlayPause() {
  if (state.isDemoMode) {
    state.demoPlaying       = !state.demoPlaying;
    state.demoLastFrameTime = performance.now();
    updatePlayPauseIcons(state.demoPlaying);
  } else if (state.videoLoaded) {
    if (videoEl.paused) { videoEl.play();  updatePlayPauseIcons(true);  }
    else                { videoEl.pause(); updatePlayPauseIcons(false); }
  }
}

document.getElementById('btnPlayPause').addEventListener('click', togglePlayPause);
videoEl.addEventListener('ended', () => updatePlayPauseIcons(false));

document.getElementById('timelineScrubber').addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  if (state.isDemoMode)        state.demoTime      = val;
  else if (state.videoLoaded)  videoEl.currentTime = val;
});

document.getElementById('btnMute').addEventListener('click', () => {
  videoEl.muted = !videoEl.muted;
  document.getElementById('iconVolOn').style.display  = videoEl.muted ? 'none' : '';
  document.getElementById('iconVolOff').style.display = videoEl.muted ? ''     : 'none';
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    togglePlayPause();
  }
});

// ── HUD widget toggles ───────────────────────────────────────────────────────

document.querySelectorAll('input[data-widget]').forEach(cb => {
  cb.addEventListener('change', (e) => {
    state.widgets[e.target.dataset.widget] = e.target.checked;
    if (e.target.dataset.widget === 'biometrics') {
      const sub = document.getElementById('biometricsSubControls');
      sub.style.opacity       = e.target.checked ? '1'    : '0.35';
      sub.style.pointerEvents = e.target.checked ? ''     : 'none';
    }
  });
});

document.querySelectorAll('input[data-biometric]').forEach(cb => {
  cb.addEventListener('change', (e) => {
    state.widgets[e.target.dataset.biometric] = e.target.checked;
  });
});

document.querySelectorAll('.accent-swatch').forEach(btn => {
  btn.addEventListener('click', () => {
    state.accentColor = btn.dataset.accent;
    document.querySelectorAll('.accent-swatch').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

document.getElementById('sliderHudScale').addEventListener('input', (e) => {
  state.hudScale = parseFloat(e.target.value);
  document.getElementById('lblHudScale').textContent = `${Math.round(state.hudScale * 100)}%`;
});

document.getElementById('sliderHudOpacity').addEventListener('input', (e) => {
  state.hudOpacity = parseFloat(e.target.value);
  document.getElementById('lblHudOpacity').textContent = `${Math.round(state.hudOpacity * 100)}%`;
});

// ── Aspect / units / bg mode ─────────────────────────────────────────────────

function setAspectRatio(ratio) {
  state.aspectRatio = ratio;
  document.querySelectorAll('[data-aspect]').forEach(b => b.classList.toggle('active', b.dataset.aspect === ratio));
}

document.querySelectorAll('[data-aspect]').forEach(btn => {
  btn.addEventListener('click', () => setAspectRatio(btn.dataset.aspect));
});

document.querySelectorAll('[data-units]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.units = btn.dataset.units;
    document.querySelectorAll('[data-units]').forEach(b => b.classList.toggle('active', b.dataset.units === state.units));
  });
});

document.querySelectorAll('[data-bg]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.bgMode = btn.dataset.bg;
    document.querySelectorAll('[data-bg]').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgMode));
  });
});

// ── Canvas pointer drag & snap-to-grid ───────────────────────────────────────

const SNAP_COLS = 32;
const SNAP_ROWS = 18;

function getCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (canvas.width  / rect.width),
    y: (clientY - rect.top)  * (canvas.height / rect.height)
  };
}

function snapToGrid(rawX, rawY, canvasW, canvasH, boxW, boxH) {
  const cellW    = canvasW / SNAP_COLS;
  const cellH    = canvasH / SNAP_ROWS;
  const snappedX = Math.round(rawX / cellW) * cellW;
  const snappedY = Math.round(rawY / cellH) * cellH;
  return {
    x: Math.max(0, Math.min(canvasW - boxW, snappedX)) / canvasW,
    y: Math.max(0, Math.min(canvasH - boxH, snappedY)) / canvasH
  };
}

canvas.addEventListener('pointerdown', (e) => {
  const pt   = getCanvasCoords(e.clientX, e.clientY);
  const keys = Object.keys(renderedWidgetBoxes).reverse();
  for (const key of keys) {
    const b = renderedWidgetBoxes[key];
    if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
      state.draggingWidget = key;
      state.dragOffset     = { x: pt.x - b.x, y: pt.y - b.y };
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      break;
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.draggingWidget) return;
  const pt   = getCanvasCoords(e.clientX, e.clientY);
  const box  = renderedWidgetBoxes[state.draggingWidget];
  const boxW = box ? box.w : 80;
  const boxH = box ? box.h : 60;
  state.widgetPositions[state.draggingWidget] = snapToGrid(
    pt.x - state.dragOffset.x, pt.y - state.dragOffset.y,
    canvas.width, canvas.height, boxW, boxH
  );
  e.preventDefault();
});

canvas.addEventListener('pointerup', (e) => {
  if (state.draggingWidget) {
    state.draggingWidget = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    renderPresetList();
  }
});
canvas.addEventListener('pointercancel', () => { state.draggingWidget = null; });

window.addEventListener('resize', drawRideSparkline);

// ── Init ─────────────────────────────────────────────────────────────────────

window.onload = () => {
  renderPresetList();
  requestAnimationFrame(animationLoop);
};
