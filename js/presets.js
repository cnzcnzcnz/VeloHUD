'use strict';

const PRESET_DEFAULTS = {
  broadcast: {
    name: 'Broadcast',
    desc: '16:9 · all widgets',
    aspectRatio: 'original',
    positions: {
      speed:     { x: 0.018, y: 0.695 },
      map:       { x: 0.888, y: 0.028 },
      hr:        { x: 0.700, y: 0.695 },
      cad:       { x: 0.700, y: 0.870 },
      power:     { x: 0.820, y: 0.870 },
      elevation: { x: 0.265, y: 0.870 },
      stats:     { x: 0.018, y: 0.028 }
    }
  },
  minimal: {
    name: 'Minimal',
    desc: '16:9 · compact corners',
    aspectRatio: 'original',
    positions: {
      speed:     { x: 0.018, y: 0.695 },
      map:       { x: 0.888, y: 0.028 },
      hr:        { x: 0.700, y: 0.695 },
      cad:       { x: 0.265, y: 0.870 },
      power:     { x: 0.385, y: 0.870 },
      elevation: { x: 0.820, y: 0.870 },
      stats:     { x: 0.018, y: 0.028 }
    }
  },
  vertical: {
    name: '9:16 Reel',
    desc: '9:16 · portrait layout',
    aspectRatio: '9:16',
    positions: {
      speed:     { x: 0.040, y: 0.720 },
      map:       { x: 0.627, y: 0.028 },
      hr:        { x: 0.530, y: 0.720 },
      cad:       { x: 0.040, y: 0.870 },
      power:     { x: 0.200, y: 0.870 },
      elevation: { x: 0.040, y: 0.040 },
      stats:     { x: 0.040, y: 0.940 }
    }
  }
};
const PRESET_KEYS = ['broadcast', 'minimal', 'vertical'];
const LS_KEY = 'velohud_presets_v2';

function loadPresetStore() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch { return {}; }
}
function savePresetStore(store) {
  localStorage.setItem(LS_KEY, JSON.stringify(store));
}

function getPreset(id) {
  const store = loadPresetStore();
  const def   = PRESET_DEFAULTS[id];
  if (!store[id]) return { ...def, positions: { ...def.positions }, modified: false };
  return {
    ...def,
    ...store[id],
    positions: { ...def.positions, ...store[id].positions },
    modified: true
  };
}

function saveCurrentToPreset(id) {
  const store = loadPresetStore();
  store[id]   = { positions: JSON.parse(JSON.stringify(state.widgetPositions)) };
  savePresetStore(store);
  renderPresetList();
  showToast(`Saved current layout to "${PRESET_DEFAULTS[id].name}".`, 'success');
}

function resetPreset(id) {
  const store = loadPresetStore();
  delete store[id];
  savePresetStore(store);
  renderPresetList();
  if (state.activePreset === id) applyLayoutPreset(id);
  showToast(`Reset "${PRESET_DEFAULTS[id].name}" to default.`, 'info');
}

function renderThumbDots(thumbEl, positions) {
  thumbEl.innerHTML = '';
  const W = 48, H = 32;
  const colors = {
    speed: '#60a5fa', map: '#4ade80',
    hr: '#fb7185', cad: '#818cf8', power: '#facc15',
    elevation: '#fbbf24', stats: '#a0a0a0'
  };
  Object.keys(positions).forEach(k => {
    const p   = positions[k];
    const dot = document.createElement('span');
    dot.className        = 'pdot';
    dot.style.left       = `${Math.max(1, Math.min(W - 6, p.x * W))}px`;
    dot.style.top        = `${Math.max(1, Math.min(H - 6, p.y * H))}px`;
    dot.style.background = colors[k] || 'var(--accent)';
    thumbEl.appendChild(dot);
  });
}

function renderPresetList() {
  const container = document.getElementById('presetList');
  container.innerHTML = '';
  PRESET_KEYS.forEach(id => {
    const preset  = getPreset(id);
    const isActive = state.activePreset === id;

    const card = document.createElement('div');
    card.className     = `preset-card${isActive ? ' active' : ''}`;
    card.dataset.presetId = id;

    const thumb = document.createElement('div');
    thumb.className = 'preset-thumb';
    renderThumbDots(thumb, preset.positions);

    const info    = document.createElement('div');
    info.className = 'preset-info';

    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;gap:5px';
    const nameEl = document.createElement('span');
    nameEl.className   = 'preset-name';
    nameEl.textContent = preset.name;
    nameRow.appendChild(nameEl);
    if (preset.modified) {
      const dot = document.createElement('span');
      dot.className = 'preset-modified-dot';
      dot.title     = 'Custom layout saved';
      nameRow.appendChild(dot);
    }
    const descEl = document.createElement('div');
    descEl.className   = 'preset-desc';
    descEl.textContent = preset.desc;
    info.appendChild(nameRow);
    info.appendChild(descEl);

    const actions = document.createElement('div');
    actions.className = 'preset-actions';

    const saveBtn = document.createElement('button');
    saveBtn.className   = 'preset-action-btn save';
    saveBtn.textContent = 'Save';
    saveBtn.title       = 'Save current widget positions to this preset';
    saveBtn.addEventListener('click', e => { e.stopPropagation(); saveCurrentToPreset(id); });

    const resetBtn = document.createElement('button');
    resetBtn.className    = 'preset-action-btn reset';
    resetBtn.textContent  = 'Reset';
    resetBtn.title        = 'Reset to built-in default';
    resetBtn.style.display = preset.modified ? '' : 'none';
    resetBtn.addEventListener('click', e => { e.stopPropagation(); resetPreset(id); });

    actions.appendChild(saveBtn);
    actions.appendChild(resetBtn);

    card.appendChild(thumb);
    card.appendChild(info);
    card.appendChild(actions);
    card.addEventListener('click', () => applyLayoutPreset(id));
    container.appendChild(card);
  });
}

function applyLayoutPreset(id) {
  state.activePreset   = id;
  const preset         = getPreset(id);
  state.widgetPositions = JSON.parse(JSON.stringify(preset.positions));
  if (preset.aspectRatio && preset.aspectRatio !== 'original') setAspectRatio(preset.aspectRatio);
  renderPresetList();
}
