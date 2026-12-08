'use strict';

// ── Shared draw helpers ──────────────────────────────────────────────────────

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y,     x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x,     y + h, r);
  ctx.arcTo(x,     y + h, x,     y,     r);
  ctx.arcTo(x,     y,     x + w, y,     r);
  ctx.closePath();
}

function drawGlassCard(x, y, w, h, r) {
  ctx.save();
  roundRectPath(x, y, w, h, r);
  ctx.fillStyle   = `rgba(11, 15, 23, ${state.hudOpacity})`;
  ctx.fill();
  ctx.lineWidth   = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.stroke();
  ctx.restore();
}

// Open-bottom arc gauge. arcSide: 'left' | 'right'
function drawArcGauge(cx, cy, radius, ratio, arcColor, trackColor, lineWidth, arcSide) {
  const GAP    = 0.38 * Math.PI;
  const startA = Math.PI / 2 + GAP / 2;
  const endA   = Math.PI / 2 - GAP / 2 + 2 * Math.PI;
  const sweep  = 2 * Math.PI - GAP;

  ctx.save();
  if (arcSide === 'right') {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius, startA, endA);
  ctx.strokeStyle = trackColor;
  ctx.lineWidth   = lineWidth;
  ctx.lineCap     = 'round';
  ctx.stroke();

  if (ratio > 0.01) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startA, startA + sweep * ratio);
    ctx.strokeStyle = arcColor;
    ctx.lineWidth   = lineWidth;
    ctx.lineCap     = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

// Generic compact metric card (for cad, power — single value with label + unit)
function drawMetricCard(x, y, scale, label, valStr, unit, color) {
  const w = 110 * scale;
  const h = 90 * scale;
  drawGlassCard(x, y, w, h, 14 * scale);

  const cx = x + w / 2;
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(200,210,220,0.65)';
  ctx.font      = `600 ${Math.round(11 * scale)}px "Rajdhani", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 18 * scale);

  ctx.fillStyle = color;
  ctx.font      = `700 ${Math.round(36 * scale)}px "Share Tech Mono", monospace`;
  ctx.fillText(valStr, cx, y + 54 * scale);

  ctx.fillStyle = 'rgba(150,160,175,0.7)';
  ctx.font      = `600 ${Math.round(11 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText(unit, cx, y + 78 * scale);

  return { x, y, w, h };
}

// ── Widget draw functions ────────────────────────────────────────────────────

function drawSpeedGauge(x, y, scale, telemetry) {
  const size = 200 * scale;
  const cx   = x + size * 0.42;
  const cy   = y + size * 0.52;
  const R    = size * 0.38;
  const lw   = 14 * scale;

  const isMetric = state.units === 'metric';
  const speedVal = telemetry ? (isMetric ? telemetry.speed * 3.6 : telemetry.speed * 2.23694) : 0;
  const maxDial  = isMetric ? 65 : 42;
  const ratio    = Math.max(0, Math.min(1, speedVal / maxDial));

  // transparent hit-box so the full square is draggable
  ctx.save(); ctx.globalAlpha = 0; ctx.fillRect(x, y, size, size); ctx.restore();

  drawArcGauge(cx, cy, R, ratio, state.accentColor, 'rgba(255,255,255,0.10)', lw, 'left');

  ctx.fillStyle    = 'rgba(200,210,220,0.75)';
  ctx.font         = `600 ${Math.round(12 * scale)}px "Rajdhani", sans-serif`;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD', x + 16 * scale, y + 20 * scale);

  ctx.fillStyle = '#ffffff';
  ctx.font      = `700 ${Math.round(62 * scale)}px "Share Tech Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(speedVal), cx, cy - 4 * scale);

  ctx.fillStyle = state.accentColor;
  ctx.font      = `700 ${Math.round(13 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText(isMetric ? 'KM/H' : 'MPH', cx, cy + 36 * scale);

  renderedWidgetBoxes.speed = { x, y, w: size, h: size };
}

function drawHRGauge(x, y, scale, telemetry) {
  if (!state.widgets.hr) return;
  const size    = 200 * scale;
  const cx      = x + size * 0.58;
  const cy      = y + size * 0.52;
  const R       = size * 0.38;
  const lw      = 14 * scale;
  const hrVal   = telemetry && telemetry.hr !== null ? telemetry.hr : 0;
  const ratio   = Math.max(0, Math.min(1, hrVal / 200));
  const hrColor = '#fb7185';

  ctx.save(); ctx.globalAlpha = 0; ctx.fillRect(x, y, size, size); ctx.restore();

  drawArcGauge(cx, cy, R, ratio, hrColor, 'rgba(255,255,255,0.10)', lw, 'right');

  ctx.fillStyle    = 'rgba(200,210,220,0.75)';
  ctx.font         = `600 ${Math.round(12 * scale)}px "Rajdhani", sans-serif`;
  ctx.textAlign    = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('HR', x + size - 16 * scale, y + 20 * scale);

  ctx.fillStyle = '#ffffff';
  ctx.font      = `700 ${Math.round(62 * scale)}px "Share Tech Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(hrVal > 0 ? hrVal : '--', cx, cy - 4 * scale);

  ctx.fillStyle = hrColor;
  ctx.font      = `700 ${Math.round(13 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText('BPM', cx, cy + 36 * scale);

  renderedWidgetBoxes.hr = { x, y, w: size, h: size };
}

function drawCadCard(x, y, scale, telemetry) {
  if (!state.widgets.cad) return;
  const val = telemetry && telemetry.cad !== null ? telemetry.cad : '--';
  renderedWidgetBoxes.cad = drawMetricCard(x, y, scale, 'CAD', String(val), 'RPM', '#818cf8');
}

function drawPowerCard(x, y, scale, telemetry) {
  if (!state.widgets.power) return;
  const val = telemetry && telemetry.power !== null ? telemetry.power : '--';
  renderedWidgetBoxes.power = drawMetricCard(x, y, scale, 'PWR', String(val), 'W', '#facc15');
}

function drawMiniMap(x, y, scale, telemetry) {
  const w = 180 * scale;
  const h = 160 * scale;
  drawGlassCard(x, y, w, h, 16 * scale);

  ctx.fillStyle    = 'rgba(200,210,220,0.65)';
  ctx.font         = `600 ${Math.round(10 * scale)}px "Rajdhani", sans-serif`;
  ctx.textAlign    = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GPS', x + 12 * scale, y + 16 * scale);

  const bounds = state.gpsBounds;
  const recs   = state.telemetryRecords;
  if (!bounds || recs.length < 2) {
    ctx.fillStyle = '#64748b';
    ctx.font      = `500 ${Math.round(11 * scale)}px "Rajdhani", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('No GPS Track', x + w / 2, y + h / 2 + 6 * scale);
    renderedWidgetBoxes.map = { x, y, w, h };
    return;
  }

  const pad         = 18 * scale;
  const plotW       = w - pad * 2;
  const plotH       = h - pad * 2 - 10 * scale;
  const latSpan     = Math.max(0.0005, bounds.maxLat - bounds.minLat);
  const lonSpan     = Math.max(0.0005, bounds.maxLon - bounds.minLon);
  const scaleFactor = Math.min(plotW / lonSpan, plotH / latSpan);
  const offsetX     = x + pad + (plotW - lonSpan * scaleFactor) / 2;
  const offsetY     = y + pad + 10 * scale + (plotH - latSpan * scaleFactor) / 2;

  const project = (lat, lon) => ({
    px: offsetX + (lon - bounds.minLon) * scaleFactor,
    py: offsetY + (bounds.maxLat - lat) * scaleFactor
  });

  ctx.beginPath();
  let started = false;
  for (let i = 0; i < recs.length; i++) {
    if (recs[i].lat === null) continue;
    const { px, py } = project(recs[i].lat, recs[i].lon);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.lineWidth   = 2.5 * scale;
  ctx.lineCap     = 'round';
  ctx.lineJoin    = 'round';
  ctx.stroke();

  if (telemetry && telemetry.lat !== null) {
    ctx.beginPath();
    started = false;
    for (let i = 0; i < recs.length; i++) {
      if (recs[i].t > telemetry.t) break;
      if (recs[i].lat === null) continue;
      const { px, py } = project(recs[i].lat, recs[i].lon);
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = state.accentColor;
    ctx.lineWidth   = 3 * scale;
    ctx.stroke();

    const cur = project(telemetry.lat, telemetry.lon);
    ctx.beginPath();
    ctx.arc(cur.px, cur.py, 5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth   = 2 * scale;
    ctx.strokeStyle = state.accentColor;
    ctx.stroke();
  }

  renderedWidgetBoxes.map = { x, y, w, h };
}

function drawElevationCard(x, y, scale, telemetry) {
  const w          = 210 * scale;
  const h          = 90 * scale;
  drawGlassCard(x, y, w, h, 16 * scale);

  const isMetric   = state.units === 'metric';
  const altVal     = telemetry ? Math.round(isMetric ? telemetry.alt : telemetry.alt * 3.28084) : 0;
  const gradeVal   = telemetry ? telemetry.grade : 0;
  const gradeStr   = `${gradeVal >= 0 ? '+' : ''}${gradeVal.toFixed(1)}%`;
  const gradeColor = gradeVal > 3 ? '#fb923c' : (gradeVal < -2 ? '#38bdf8' : '#4ade80');

  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(200,210,220,0.65)';
  ctx.font      = `600 ${Math.round(11 * scale)}px "Rajdhani", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('ALT', x + 14 * scale, y + 20 * scale);

  ctx.fillStyle = '#ffffff';
  ctx.font      = `700 ${Math.round(34 * scale)}px "Share Tech Mono", monospace`;
  ctx.fillText(`${altVal}${isMetric ? 'm' : 'ft'}`, x + 14 * scale, y + 54 * scale);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200,210,220,0.65)';
  ctx.font      = `600 ${Math.round(11 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText('GRADE', x + w - 14 * scale, y + 20 * scale);

  ctx.fillStyle = gradeColor;
  ctx.font      = `700 ${Math.round(30 * scale)}px "Share Tech Mono", monospace`;
  ctx.fillText(gradeStr, x + w - 14 * scale, y + 54 * scale);

  const lx1 = x + 14 * scale, lx2 = x + w - 14 * scale, ly = y + 76 * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth   = 2 * scale;
  ctx.beginPath(); ctx.moveTo(lx1, ly); ctx.lineTo(lx2, ly); ctx.stroke();
  const tilt = Math.max(-10, Math.min(10, gradeVal)) * scale;
  ctx.strokeStyle = gradeColor;
  ctx.lineWidth   = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(lx1, ly + tilt * 0.4);
  ctx.lineTo(lx2, ly - tilt * 0.4);
  ctx.stroke();

  renderedWidgetBoxes.elevation = { x, y, w, h };
}

function drawStatsPill(x, y, scale, telemetry) {
  const w          = 232 * scale;
  const h          = 58 * scale;
  drawGlassCard(x, y, w, h, 14 * scale);

  const isMetric   = state.units === 'metric';
  const distVal    = telemetry ? (isMetric ? telemetry.dist / 1000 : telemetry.dist / 1609.344).toFixed(2) : '0.00';
  const distUnit   = isMetric ? 'KM' : 'MI';
  const elapsedSec = (telemetry && state.rideStartMs) ? Math.max(0, (telemetry.t - state.rideStartMs) / 1000) : 0;

  ctx.textBaseline = 'middle';
  ctx.textAlign    = 'left';
  ctx.fillStyle    = 'rgba(200,210,220,0.65)';
  ctx.font         = `600 ${Math.round(10 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText('DISTANCE', x + 14 * scale, y + 18 * scale);

  ctx.fillStyle = '#ffffff';
  ctx.font      = `700 ${Math.round(21 * scale)}px "Share Tech Mono", monospace`;
  ctx.fillText(`${distVal} ${distUnit}`, x + 14 * scale, y + 41 * scale);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200,210,220,0.65)';
  ctx.font      = `600 ${Math.round(10 * scale)}px "Rajdhani", sans-serif`;
  ctx.fillText('RIDE TIME', x + w - 14 * scale, y + 18 * scale);

  ctx.fillStyle = state.accentColor;
  ctx.font      = `700 ${Math.round(21 * scale)}px "Share Tech Mono", monospace`;
  ctx.fillText(formatDuration(elapsedSec), x + w - 14 * scale, y + 41 * scale);

  renderedWidgetBoxes.stats = { x, y, w, h };
}

// ── Frame renderer ───────────────────────────────────────────────────────────

function getOutputDimensions() {
  const srcW = state.videoWidth  || 1920;
  const srcH = state.videoHeight || 1080;
  if (state.aspectRatio === '9:16') return { w: 1080, h: 1920 };
  if (state.aspectRatio === '16:9') return { w: 1920, h: 1080 };
  return { w: srcW, h: srcH };
}

function renderFrame() {
  const { w, h } = getOutputDimensions();
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width  = w;
    canvas.height = h;
  }

  const currentVideoSec = state.isDemoMode ? state.demoTime : (videoEl.currentTime || 0);
  const baseEpochMs     = state.rideStartMs !== null
    ? (state.rideStartMs + state.clipRideOffsetSec * 1000)
    : (state.videoStartMs || Date.now());
  const targetEpochMs   = baseEpochMs + (currentVideoSec + state.offsetSeconds) * 1000;
  const telemetry       = getTelemetryAtEpoch(targetEpochMs);

  ctx.clearRect(0, 0, w, h);

  if (state.bgMode === 'chroma') {
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(0, 0, w, h);
  } else if (state.bgMode === 'video') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    if (state.isDemoMode) {
      drawProceduralRoad(w, h, currentVideoSec, telemetry ? telemetry.speed : 8);
    } else if (state.videoLoaded && videoEl.readyState >= 2) {
      const vw    = videoEl.videoWidth  || w;
      const vh    = videoEl.videoHeight || h;
      const scale = Math.max(w / vw, h / vh);
      ctx.drawImage(videoEl, (w - vw * scale) / 2, (h - vh * scale) / 2, vw * scale, vh * scale);
    }
  }

  const baseScale = (Math.min(w, h) / 1080) * state.hudScale;
  Object.keys(renderedWidgetBoxes).forEach(k => delete renderedWidgetBoxes[k]);

  const pos = state.widgetPositions;
  if (state.widgets.speed)     drawSpeedGauge(pos.speed.x * w,     pos.speed.y * h,     baseScale, telemetry);
  if (state.widgets.map)       drawMiniMap(   pos.map.x * w,       pos.map.y * h,       baseScale, telemetry);
  if (state.widgets.hr)        drawHRGauge(   pos.hr.x * w,        pos.hr.y * h,        baseScale, telemetry);
  if (state.widgets.cad)       drawCadCard(   pos.cad.x * w,       pos.cad.y * h,       baseScale, telemetry);
  if (state.widgets.power)     drawPowerCard( pos.power.x * w,     pos.power.y * h,     baseScale, telemetry);
  if (state.widgets.elevation) drawElevationCard(pos.elevation.x * w, pos.elevation.y * h, baseScale, telemetry);
  if (state.widgets.stats)     drawStatsPill( pos.stats.x * w,     pos.stats.y * h,     baseScale, telemetry);

  // Snap grid + drag outline
  if (state.draggingWidget && renderedWidgetBoxes[state.draggingWidget]) {
    const b     = renderedWidgetBoxes[state.draggingWidget];
    const cellW = w / SNAP_COLS;
    const cellH = h / SNAP_ROWS;

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth   = 1;
    ctx.setLineDash([]);
    for (let col = 0; col <= SNAP_COLS; col++) {
      const gx = Math.round(col * cellW) + 0.5;
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let row = 0; row <= SNAP_ROWS; row++) {
      const gy = Math.round(row * cellH) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    // Highlight cells using the actual widget bounding box (already snapped)
    const snapCol = Math.floor(b.x / cellW);
    const snapRow = Math.floor(b.y / cellH);
    const colSpan = Math.ceil((b.x % cellW + b.w) / cellW);
    const rowSpan = Math.ceil((b.y % cellH + b.h) / cellH);
    ctx.fillStyle = 'rgba(232,255,71,0.08)';
    ctx.fillRect(snapCol * cellW, snapRow * cellH, colSpan * cellW, rowSpan * cellH);

    ctx.strokeStyle = '#e8ff47';
    ctx.lineWidth   = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    ctx.restore();
  }

  updateLiveTransportUI(currentVideoSec, telemetry);
}

function animationLoop(now) {
  if (state.isDemoMode && state.demoPlaying && !state.isExporting) {
    const dt = (now - state.demoLastFrameTime) / 1000;
    state.demoLastFrameTime = now;
    state.demoTime += dt;
    if (state.demoTime >= state.videoDuration) state.demoTime = 0;
  } else {
    state.demoLastFrameTime = now;
  }
  renderFrame();
  requestAnimationFrame(animationLoop);
}

// ── Sparkline & transport UI ─────────────────────────────────────────────────

function drawRideSparkline() {
  const spCanvas = document.getElementById('rideSparklineCanvas');
  if (!spCanvas) return;
  const rect = spCanvas.getBoundingClientRect();
  const dpr  = window.devicePixelRatio || 1;
  const w    = Math.max(180, Math.round(rect.width  * dpr));
  const h    = Math.max(28,  Math.round(rect.height * dpr));
  if (spCanvas.width !== w || spCanvas.height !== h) {
    spCanvas.width  = w;
    spCanvas.height = h;
  }

  const sctx = spCanvas.getContext('2d');
  sctx.clearRect(0, 0, w, h);

  const recs = state.telemetryRecords;
  if (!recs.length || !state.rideStartMs || !state.rideEndMs) return;

  const totalMs = Math.max(1000, state.rideEndMs - state.rideStartMs);
  let minAlt = Infinity, maxAlt = -Infinity, maxSpd = 1;
  for (const r of recs) {
    if (r.alt < minAlt) minAlt = r.alt;
    if (r.alt > maxAlt) maxAlt = r.alt;
    if (r.speed > maxSpd) maxSpd = r.speed;
  }
  const altSpan = Math.max(5, maxAlt - minAlt);

  sctx.beginPath();
  sctx.moveTo(0, h);
  for (let i = 0; i < recs.length; i++) {
    const rx = ((recs[i].t - state.rideStartMs) / totalMs) * w;
    const ry = h - (((recs[i].alt - minAlt) / altSpan) * (h * 0.65) + h * 0.1);
    sctx.lineTo(rx, ry);
  }
  sctx.lineTo(w, h);
  sctx.closePath();
  sctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
  sctx.fill();

  sctx.beginPath();
  for (let i = 0; i < recs.length; i++) {
    const rx = ((recs[i].t - state.rideStartMs) / totalMs) * w;
    const ry = h - ((recs[i].speed / maxSpd) * (h * 0.78) + h * 0.1);
    if (i === 0) sctx.moveTo(rx, ry);
    else sctx.lineTo(rx, ry);
  }
  sctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  sctx.lineWidth   = 1.5 * dpr;
  sctx.stroke();

  const clipStartSec = Math.max(0, state.clipRideOffsetSec + state.offsetSeconds);
  const clipDurSec   = state.videoDuration || 10;
  const totalSec     = totalMs / 1000;
  const startX       = Math.max(0, Math.min(w, (clipStartSec / totalSec) * w));
  const clipW        = Math.max(4 * dpr, Math.min(w - startX, (clipDurSec / totalSec) * w));

  sctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
  sctx.fillRect(startX, 0, clipW, h);

  const curVidSec = state.isDemoMode ? state.demoTime : (videoEl.currentTime || 0);
  const playheadX = Math.max(0, Math.min(w, ((clipStartSec + curVidSec) / totalSec) * w));
  sctx.fillStyle  = '#38bdf8';
  sctx.fillRect(playheadX - 1.5 * dpr, 0, 3 * dpr, h);
}

function updateLiveTransportUI(currentSec, telemetry) {
  const dur = state.isDemoMode ? state.videoDuration : (videoEl.duration || 0);
  document.getElementById('lblCurrentTime').textContent = formatDuration(currentSec);
  document.getElementById('lblTotalTime').textContent   = formatDuration(dur);

  const scrubber = document.getElementById('timelineScrubber');
  if (dur > 0 && document.activeElement !== scrubber) {
    scrubber.max   = dur;
    scrubber.value = currentSec;
  }

  if (telemetry) {
    const isMetric = state.units === 'metric';
    const spd  = isMetric ? `${(telemetry.speed * 3.6).toFixed(1)} km/h`  : `${(telemetry.speed * 2.23694).toFixed(1)} mph`;
    const alt  = isMetric ? `${Math.round(telemetry.alt)} m`               : `${Math.round(telemetry.alt * 3.28084)} ft`;
    const dist = isMetric ? `${(telemetry.dist / 1000).toFixed(2)} km`     : `${(telemetry.dist / 1609.344).toFixed(2)} mi`;

    document.getElementById('liveReadoutSpeed').textContent = spd;
    document.getElementById('liveReadoutDist').textContent  = dist;
    document.getElementById('liveReadoutAlt').textContent   = alt;
    document.getElementById('liveReadoutHR').textContent    = telemetry.hr  !== null ? `${telemetry.hr} bpm`  : '-- bpm';
    document.getElementById('liveReadoutCad').textContent   = telemetry.cad !== null ? `${telemetry.cad} rpm` : '-- rpm';
    document.getElementById('scrubberRidePreview').textContent = `${dist} • ${spd}`;
  }
  drawRideSparkline();
}
