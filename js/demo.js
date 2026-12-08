'use strict';

function loadSampleDemoRide() {
  const durationSec = 45;
  const baseEpoch = Date.now();
  const records = [];
  let dist = 0, alt = 215, lat = -7.8015, lon = 110.3101;

  for (let i = 0; i <= durationSec * 2; i++) {
    const sec = i * 0.5;
    const speedKmh = 31 + Math.sin(sec * 0.25) * 6.5 + (sec > 28 ? 8 : 0);
    const speedMs  = speedKmh / 3.6;
    dist += speedMs * 0.5;
    const grade   = Math.sin(sec * 0.18) * 3.8 + 1.2;
    alt  += (grade / 100) * speedMs * 0.5;
    const heading = 0.35 + Math.sin(sec * 0.14) * 0.65;
    lat += Math.cos(heading) * speedMs * 0.5 * 0.000009;
    lon += Math.sin(heading) * speedMs * 0.5 * 0.000009;

    records.push({
      t: baseEpoch + sec * 1000,
      lat, lon, alt,
      speed: speedMs,
      hr:    Math.round(146 + Math.sin(sec * 0.2)  * 12 + (sec > 28 ? 14  : 0)),
      cad:   Math.round(88  + Math.cos(sec * 0.3)  *  9),
      power: Math.round(245 + Math.sin(sec * 0.25) * 65 + (sec > 28 ? 110 : 0)),
      dist,
      grade
    });
  }

  postProcessTelemetry(records);
  state.isDemoMode        = true;
  state.videoLoaded       = true;
  state.videoDuration     = durationSec;
  state.videoWidth        = 1920;
  state.videoHeight       = 1080;
  state.videoStartMs      = baseEpoch;
  state.videoTsSource     = 'Demo UTC';
  state.clipRideOffsetSec = 0;
  state.offsetSeconds     = 0;
  state.demoTime          = 0;
  state.demoPlaying       = true;
  state.demoLastFrameTime = performance.now();

  document.getElementById('emptyStateOverlay').style.display = 'none';
  document.getElementById('videoFileName').textContent    = 'Sample_Cycling_POV.mov';
  document.getElementById('videoMetaInfo').textContent    = '1920×1080 • 60fps Synthetic Road';
  document.getElementById('telemetryFileName').textContent = 'iGPSPORT_iGS630_Sample.fit';
  document.getElementById('telemetryMetaInfo').textContent = `${records.length} pts • HR + CAD + PWR`;
  document.getElementById('mediaStatusBadge').textContent  = 'Sample Active';
  document.getElementById('mediaStatusBadge').style.color  = 'var(--green)';
  document.getElementById('mediaStatusBadge').style.borderColor = 'rgba(74,222,128,0.3)';

  updateSyncUI();
  applyLayoutPreset('broadcast');
  updatePlayPauseIcons(true);
  showToast('Loaded simulated iGPSPORT ride & POV road footage.', 'success');
}

function drawProceduralRoad(w, h, tSec, speedMs) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  skyGrad.addColorStop(0,   '#0c192c');
  skyGrad.addColorStop(0.6, '#1e3a5f');
  skyGrad.addColorStop(1,   '#64748b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.52);

  ctx.fillStyle = '#13241c';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  for (let x = 0; x <= w; x += 60) {
    const ridge = Math.sin(x * 0.004 + tSec * 0.05) * 28 + Math.cos(x * 0.01) * 14;
    ctx.lineTo(x, h * 0.44 - ridge);
  }
  ctx.lineTo(w, h * 0.52);
  ctx.closePath();
  ctx.fill();

  const grassGrad = ctx.createLinearGradient(0, h * 0.52, 0, h);
  grassGrad.addColorStop(0, '#162b20');
  grassGrad.addColorStop(1, '#0c1712');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  const curve   = Math.sin(tSec * 0.35) * (w * 0.14);
  const horizonX = w * 0.5 + curve;
  const horizonY = h * 0.52;

  ctx.fillStyle = '#1e242d';
  ctx.beginPath();
  ctx.moveTo(horizonX - w * 0.025, horizonY);
  ctx.lineTo(horizonX + w * 0.025, horizonY);
  ctx.lineTo(w * 0.92, h);
  ctx.lineTo(w * 0.08, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth   = Math.max(2, w * 0.003);
  ctx.beginPath();
  ctx.moveTo(horizonX - w * 0.023, horizonY); ctx.lineTo(w * 0.11, h);
  ctx.moveTo(horizonX + w * 0.023, horizonY); ctx.lineTo(w * 0.89, h);
  ctx.stroke();

  const phase = (tSec * speedMs * 0.45) % 1;
  ctx.fillStyle = '#facc15';
  for (let i = 0; i < 10; i++) {
    const p1 = (i + phase) / 10;
    const p2 = Math.min(1, p1 + 0.045);
    const y1  = horizonY + Math.pow(p1, 2.2) * (h - horizonY);
    const y2  = horizonY + Math.pow(p2, 2.2) * (h - horizonY);
    const cx1 = horizonX + (w * 0.5 - horizonX) * Math.pow(p1, 1.5);
    const cx2 = horizonX + (w * 0.5 - horizonX) * Math.pow(p2, 1.5);
    const hw1 = Math.max(1,   p1 * w * 0.004);
    const hw2 = Math.max(1.5, p2 * w * 0.0045);
    ctx.beginPath();
    ctx.moveTo(cx1 - hw1, y1); ctx.lineTo(cx1 + hw1, y1);
    ctx.lineTo(cx2 + hw2, y2); ctx.lineTo(cx2 - hw2, y2);
    ctx.closePath();
    ctx.fill();
  }
}
