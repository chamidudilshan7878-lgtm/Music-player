const audioEl = document.getElementById("audioEl");
const fileInput = document.getElementById("fileInput");
const playBtn = document.getElementById("playBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const seekBar = document.getElementById("seekBar");
const currentTimeEl = document.getElementById("currentTime");
const durationTimeEl = document.getElementById("durationTime");
const trackTitleEl = document.getElementById("trackTitle");
const trackMetaEl = document.getElementById("trackMeta");
const playlistEl = document.getElementById("playlist");
const trackCountEl = document.getElementById("trackCount");

const bassSlider = document.getElementById("bassSlider");
const trebleSlider = document.getElementById("trebleSlider");
const reverbSlider = document.getElementById("reverbSlider");
const speedSlider = document.getElementById("speedSlider");
const eightDToggle = document.getElementById("eightDToggle");
const slowReverbPreset = document.getElementById("slowReverbPreset");
const resetFxBtn = document.getElementById("resetFxBtn");

const bassVal = document.getElementById("bassVal");
const trebleVal = document.getElementById("trebleVal");
const reverbVal = document.getElementById("reverbVal");
const speedVal = document.getElementById("speedVal");

const canvas = document.getElementById("visualizer");
const ctx = canvas.getContext("2d");

let tracks = [];
let currentIndex = -1;
let audioCtx, sourceNode, bassFilter, trebleFilter, convolver, wetGain, dryGain, panner, analyser;
let eightDAngle = 0;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function createImpulse(context, duration = 2.2, decay = 2.5) {
  const rate = context.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = context.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function initAudioGraph() {
  if (audioCtx) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContextClass();

  sourceNode = audioCtx.createMediaElementSource(audioEl);

  bassFilter = audioCtx.createBiquadFilter();
  bassFilter.type = "lowshelf";
  bassFilter.frequency.value = 140;

  trebleFilter = audioCtx.createBiquadFilter();
  trebleFilter.type = "highshelf";
  trebleFilter.frequency.value = 3200;

  convolver = audioCtx.createConvolver();
  convolver.buffer = createImpulse(audioCtx);

  wetGain = audioCtx.createGain();
  dryGain = audioCtx.createGain();

  panner = audioCtx.createStereoPanner();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;

  // Dry path
  sourceNode.connect(bassFilter);
  bassFilter.connect(trebleFilter);
  trebleFilter.connect(dryGain);
  dryGain.connect(panner);

  // Wet (Reverb) path
  trebleFilter.connect(convolver);
  convolver.connect(wetGain);
  wetGain.connect(panner);

  // Output + Visualizer
  panner.connect(analyser);
  analyser.connect(audioCtx.destination);

  applyFx();
  drawVisualizer();
}

function applyFx() {
  const bass = parseFloat(bassSlider.value);
  const treble = parseFloat(trebleSlider.value);
  const reverbMix = parseFloat(reverbSlider.value) / 100;
  const speed = parseFloat(speedSlider.value);

  bassVal.textContent = `${bass > 0 ? "+" : ""}${bass} dB`;
  trebleVal.textContent = `${treble > 0 ? "+" : ""}${treble} dB`;
  reverbVal.textContent = `${Math.round(reverbMix * 100)}%`;
  speedVal.textContent = `${speed.toFixed(2)}x`;

  audioEl.playbackRate = speed;

  if (audioCtx) {
    bassFilter.gain.value = bass;
    trebleFilter.gain.value = treble;
    wetGain.gain.value = reverbMix * 0.8;
    dryGain.gain.value = 1 - reverbMix * 0.25;
  }
}

function renderPlaylist() {
  playlistEl.innerHTML = "";
  trackCountEl.textContent = tracks.length;

  tracks.forEach((file, idx) => {
    const li = document.createElement("li");
    li.textContent = `${idx + 1}. ${file.name.replace(/\.[^/.]+$/, "")}`;
    if (idx === currentIndex) li.classList.add("active");
    li.addEventListener("click", () => loadTrack(idx, true));
    playlistEl.appendChild(li);
  });
}

function loadTrack(index, autoPlay = false) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const file = tracks[index];

  if (audioEl.src) URL.revokeObjectURL(audioEl.src);
  audioEl.src = URL.createObjectURL(file);
  trackTitleEl.textContent = file.name.replace(/\.[^/.]+$/, "");
  trackMetaEl.textContent = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

  renderPlaylist();
  if (autoPlay) playAudio();
}

async function playAudio() {
  if (!audioEl.src && tracks.length > 0) {
    loadTrack(0, false);
  }
  if (!audioEl.src) return;

  initAudioGraph();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }
  audioEl.preservesPitch = false; // allows natural slowed/nightcore pitch shift
  audioEl.playbackRate = parseFloat(speedSlider.value);
  await audioEl.play();
  playBtn.textContent = "Pause";
}

function pauseAudio() {
  audioEl.pause();
  playBtn.textContent = "Play";
}

function drawVisualizer() {
  requestAnimationFrame(drawVisualizer);

  if (eightDToggle.checked && panner && !audioEl.paused) {
    eightDAngle += 0.025;
    panner.pan.value = Math.sin(eightDAngle);
  } else if (panner) {
    panner.pan.value = 0;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!analyser) return;

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  analyser.getByteFrequencyData(dataArray);

  const barWidth = (canvas.width / bufferLength) * 0.78;
  const gap = (canvas.width / bufferLength) * 0.22;
  let x = 0;

  for (let i = 0; i < bufferLength; i++) {
    const barHeight = (dataArray[i] / 255) * (canvas.height - 16);
    ctx.fillStyle = "#e5e7eb";
    ctx.fillRect(x, canvas.height - barHeight - 8, barWidth, barHeight);
    x += barWidth + gap;
  }
}

fileInput.addEventListener("change", (e) => {
  const newFiles = Array.from(e.target.files || []);
  if (!newFiles.length) return;
  const wasEmpty = tracks.length === 0;
  tracks = tracks.concat(newFiles);
  renderPlaylist();
  if (wasEmpty) loadTrack(0, true);
});

playBtn.addEventListener("click", () => {
  if (audioEl.paused) playAudio();
  else pauseAudio();
});

prevBtn.addEventListener("click", () => {
  if (!tracks.length) return;
  const prevIdx = (currentIndex - 1 + tracks.length) % tracks.length;
  loadTrack(prevIdx, !audioEl.paused);
});

nextBtn.addEventListener("click", () => {
  if (!tracks.length) return;
  const nextIdx = (currentIndex + 1) % tracks.length;
  loadTrack(nextIdx, !audioEl.paused);
});

audioEl.addEventListener("timeupdate", () => {
  if (!audioEl.duration) return;
  seekBar.value = Math.floor((audioEl.currentTime / audioEl.duration) * 1000);
  currentTimeEl.textContent = formatTime(audioEl.currentTime);
  durationTimeEl.textContent = formatTime(audioEl.duration);
});

seekBar.addEventListener("input", () => {
  if (!audioEl.duration) return;
  audioEl.currentTime = (seekBar.value / 1000) * audioEl.duration;
});

audioEl.addEventListener("ended", () => {
  if (tracks.length > 0) {
    const nextIdx = (currentIndex + 1) % tracks.length;
    loadTrack(nextIdx, true);
  } else {
    playBtn.textContent = "Play";
  }
});

[bassSlider, trebleSlider, reverbSlider, speedSlider].forEach((el) => {
  el.addEventListener("input", applyFx);
});

slowReverbPreset.addEventListener("click", () => {
  speedSlider.value = "0.84";
  reverbSlider.value = "45";
  bassSlider.value = "4";
  applyFx();
});

resetFxBtn.addEventListener("click", () => {
  bassSlider.value = "0";
  trebleSlider.value = "0";
  reverbSlider.value = "0";
  speedSlider.value = "1.00";
  eightDToggle.checked = false;
  applyFx();
});
