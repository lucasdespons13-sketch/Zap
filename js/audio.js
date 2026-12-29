// ══════════════════ LECTEUR AUDIO AMÉLIORÉ ══════════════════
function buildAudioPlayer(url) {
  const playerId = 'ap-' + Math.random().toString(36).slice(2,8);
  return `<div class="audio-player-wrap">
    <audio id="${playerId}" src="${escH(url)}" preload="metadata"></audio>
    <div class="audio-player" data-player="${playerId}">
      <button class="ap-play" onclick="toggleAudio('${playerId}')"><i class="fas fa-play"></i></button>
      <button class="ap-skip" onclick="skipAudio(-10,'${playerId}')" title="-10s"><i class="fas fa-backward-step"></i></button>
      <div class="ap-wave" onclick="seekAudioWave(event,'${playerId}')">
        <canvas class="ap-wave-canvas" id="ap-wave-${playerId}"></canvas>
      </div>
      <div class="ap-time-wrap">
        <span class="ap-time" id="ap-time-${playerId}">0:00</span>
        <span class="ap-sep">/</span>
        <span class="ap-duration" id="ap-dur-${playerId}">0:00</span>
      </div>
      <button class="ap-skip" onclick="skipAudio(10,'${playerId}')" title="+10s"><i class="fas fa-forward-step"></i></button>
      <button class="ap-speed" id="ap-speed-${playerId}" onclick="cycleSpeed('${playerId}')" title="Vitesse">1x</button>
      <button class="ap-vol" onclick="toggleMute('${playerId}')"><i class="fas fa-volume-high"></i></button>
      <input class="ap-vol-slider" type="range" min="0" max="1" step="0.05" value="1" oninput="setVolume(event,'${playerId}')"/>
    </div>
  </div>`;
}

window.toggleAudio = playerId => {
  const audio = document.getElementById(playerId);
  const btn = document.querySelector(`[data-player="${playerId}"] .ap-play i`);
  if (audio.paused) {
    audio.play().catch(()=>{});
    btn.className = 'fas fa-pause';
    if (!audio._timeHandler) {
      audio._timeHandler = () => updateAudioUI(playerId);
      audio.addEventListener('timeupdate', audio._timeHandler);
    }
  } else {
    audio.pause();
    btn.className = 'fas fa-play';
  }
};

window.skipAudio = (sec, playerId) => {
  const audio = document.getElementById(playerId);
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + sec));
  updateAudioUI(playerId);
};

window.cycleSpeed = playerId => {
  const audio = document.getElementById(playerId);
  const speeds = [1, 1.5, 2];
  const idx = speeds.indexOf(audio.playbackRate);
  const next = speeds[(idx + 1) % speeds.length];
  audio.playbackRate = next;
  document.getElementById('ap-speed-' + playerId).textContent = next + 'x';
};

window.seekAudioWave = (e, playerId) => {
  const audio = document.getElementById(playerId);
  if (!audio.duration) return;
  const wrap = e.currentTarget;
  const rect = wrap.getBoundingClientRect();
  const pct = (e.clientX - rect.left) / rect.width;
  audio.currentTime = pct * audio.duration;
  updateAudioUI(playerId);
};

window.toggleMute = playerId => {
  const audio = document.getElementById(playerId);
  audio.muted = !audio.muted;
  const icon = document.querySelector(`[data-player="${playerId}"] .ap-vol i`);
  icon.className = audio.muted ? 'fas fa-volume-xmark' : 'fas fa-volume-high';
};

window.setVolume = (e, playerId) => {
  const audio = document.getElementById(playerId);
  audio.volume = parseFloat(e.target.value);
  const icon = document.querySelector(`[data-player="${playerId}"] .ap-vol i`);
  icon.className = audio.volume === 0 ? 'fas fa-volume-xmark' : 'fas fa-volume-high';
};

function updateAudioUI(playerId) {
  const audio = document.getElementById(playerId);
  const timeEl = document.getElementById('ap-time-' + playerId);
  const durEl = document.getElementById('ap-dur-' + playerId);
  if (!audio) return;
  if (timeEl) timeEl.textContent = fmtAudioTime(audio.currentTime);
  if (durEl) durEl.textContent = fmtAudioTime(audio.duration);
  drawWaveform(audio);
  if (audio.ended) {
    const btn = document.querySelector(`[data-player="${playerId}"] .ap-play i`);
    if (btn) btn.className = 'fas fa-play';
    audio.currentTime = 0;
  }
}

function fmtAudioTime(t) {
  if (!t || !isFinite(t)) return '0:00';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}

// ───── WAVEFORM ─────
const _waveCache = {};

function drawWaveform(audio) {
  const canvas = document.getElementById('ap-wave-' + audio.id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.parentElement.offsetWidth || 100;
  const h = 32;
  if (canvas.width !== w * 2) { canvas.width = w * 2; canvas.height = h * 2; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
  ctx.setTransform(2, 0, 0, 2, 0, 0);

  if (_waveCache[audio.src]) {
    renderBars(ctx, _waveCache[audio.src], w, h, audio);
    return;
  }

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,224,0,.08)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,224,0,.3)';
  ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('...', w / 2, h / 2 + 4);

  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    fetch(audio.src).then(r => {
      if (!r.ok) throw Error('fetch fail');
      return r.arrayBuffer();
    }).then(buf => ac.decodeAudioData(buf, data => {
      const raw = data.getChannelData(0);
      const step = Math.floor(raw.length / w);
      const bars = [];
      for (let i = 0; i < w; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += Math.abs(raw[i * step + j] || 0);
        bars.push(sum / step);
      }
      const max = Math.max(...bars, 0.01);
      const norm = bars.map(v => v / max);
      _waveCache[audio.src] = norm;
      renderBars(ctx, norm, w, h, audio);
    })).catch(() => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,224,0,.12)';
      ctx.fillRect(0, 0, w, h);
    });
  } catch(e) {}
}

function renderBars(ctx, bars, w, h, audio) {
  const pct = audio.duration ? (audio.currentTime / audio.duration) : 0;
  const playedX = pct * w;
  ctx.clearRect(0, 0, w, h);
  bars.forEach((v, i) => {
    const bh = v * (h - 6);
    const x = i;
    const isPlayed = x < playedX;
    ctx.fillStyle = isPlayed ? 'rgba(255,224,0,.55)' : 'rgba(255,224,0,.15)';
    ctx.fillRect(x, (h - bh) / 2, 1.5, bh);
  });
}
