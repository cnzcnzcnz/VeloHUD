'use strict';

async function exportCompositedVideo() {
  if (!state.videoLoaded && !state.telemetryRecords.length) {
    showToast('Load a video or click Load Sample Ride first.', 'error');
    return;
  }

  const dur = state.isDemoMode ? state.videoDuration : (videoEl.duration || 0);
  if (!dur || dur <= 0) {
    showToast('Invalid video duration for export.', 'error');
    return;
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
  if (!mimeType) {
    showToast('Video recording is not supported in this browser.', 'error');
    return;
  }

  state.isExporting     = true;
  state.exportCancelled = false;
  const modal  = document.getElementById('exportModal');
  const bar    = document.getElementById('exportProgressBar');
  const pctLbl = document.getElementById('exportPctLabel');
  modal.style.display = 'flex';

  const stream = canvas.captureStream(30);
  const chunks = [];
  let recorder;

  const finishExport = () => {
    state.isExporting = false;
    modal.style.display = 'none';
    if (state.exportCancelled) {
      showToast('Export cancelled.', 'info');
      return;
    }
    const ext  = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `VeloHUD_Export_${Date.now()}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast(`Exported ${ext.toUpperCase()} video successfully!`, 'success');
  };

  if (state.isDemoMode) {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = finishExport;
    recorder.start(250);

    state.demoTime = 0;
    const startPerf = performance.now();
    const stepDemoExport = (now) => {
      if (state.exportCancelled) { recorder.stop(); return; }
      const elapsed      = (now - startPerf) / 1000;
      state.demoTime     = Math.min(dur, elapsed);
      renderFrame();
      const pct          = Math.min(100, Math.round((state.demoTime / dur) * 100));
      bar.style.width    = `${pct}%`;
      pctLbl.textContent = `${pct}%`;
      if (elapsed >= dur) recorder.stop();
      else requestAnimationFrame(stepDemoExport);
    };
    requestAnimationFrame(stepDemoExport);
  } else {
    const wasLooping      = videoEl.loop;
    videoEl.loop          = false;
    videoEl.currentTime   = 0;
    await videoEl.play();
    updatePlayPauseIcons(true);

    if (typeof videoEl.captureStream === 'function') {
      try {
        const vStream     = videoEl.captureStream();
        const audioTracks = vStream.getAudioTracks();
        audioTracks.forEach(track => stream.addTrack(track));
        if (audioTracks.length === 0) {
          showToast('No audio track in video — exporting without audio.', 'info');
        }
      } catch (err) {
        showToast('Audio capture unavailable — exporting without audio.', 'info');
      }
    }

    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = finishExport;
    recorder.start(250);

    const trackProgress = () => {
      if (state.exportCancelled) {
        videoEl.pause();
        videoEl.loop = wasLooping;
        recorder.stop();
        return;
      }
      const pct          = Math.min(100, Math.round((videoEl.currentTime / dur) * 100));
      bar.style.width    = `${pct}%`;
      pctLbl.textContent = `${pct}%`;
      if (videoEl.ended || videoEl.currentTime >= dur - 0.04) {
        videoEl.pause();
        videoEl.loop = wasLooping;
        updatePlayPauseIcons(false);
        recorder.stop();
      } else {
        requestAnimationFrame(trackProgress);
      }
    };
    requestAnimationFrame(trackProgress);
  }
}
