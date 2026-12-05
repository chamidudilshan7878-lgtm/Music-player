const audioEl = document.getElementById("audioEl");
const playPauseBtn = document.getElementById("playPauseBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const seekBar = document.getElementById("seekBar");
const currentTimeEl = document.getElementById("currentTime");
const durationTimeEl = document.getElementById("durationTime");
const currentTitleEl = document.getElementById("currentTitle");
const currentArtistEl = document.getElementById("currentArtist");
const statusBadge = document.getElementById("statusBadge");

const searchInput = document.getElementById("searchInput");
const searchResultsEl = document.getElementById("searchResults");
const homeListEl = document.getElementById("homeList");
const libraryListEl = document.getElementById("libraryList");
const localFileInput = document.getElementById("localFileInput");

// Replace `url` with real playable MP3 URLs or local files to test playback
let tracks = [
  { id: 1, title: "Sample Track One", artist: "Demo Artist", url: "" },
  { id: 2, title: "Sample Track Two", artist: "Demo Artist", url: "" }
];

let currentIndex = -1;

function formatTime(sec) {
  if (!sec || Number.isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function renderList(container, list) {
  container.innerHTML = "";
  if (!list.length) {
    container.innerHTML = `<p class="muted">No tracks found.</p>`;
    return;
  }
  list.forEach((track) => {
    const idx = tracks.findIndex((t) => t.id === track.id);
    const div = document.createElement("div");
    div.className = "track-item";
    div.innerHTML = `
      <div>
        <div class="t-title">${track.title}</div>
        <div class="t-artist">${track.artist}</div>
      </div>
      <span>▶</span>
    `;
    div.addEventListener("click", () => playTrack(idx));
    container.appendChild(div);
  });
}

function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const track = tracks[currentIndex];
  currentTitleEl.textContent = track.title;
  currentArtistEl.textContent = track.artist;

  if (!track.url) {
    statusBadge.textContent = "Add MP3 / File";
    return;
  }

  audioEl.src = track.url;
  audioEl.play().then(() => {
    playPauseBtn.textContent = "⏸";
    statusBadge.textContent = "Playing";
  }).catch(() => {
    statusBadge.textContent = "Check Audio URL";
  });
}

playPauseBtn.addEventListener("click", () => {
  if (!audioEl.src) {
    if (tracks.length) playTrack(0);
    return;
  }
  if (audioEl.paused) {
    audioEl.play();
    playPauseBtn.textContent = "⏸";
    statusBadge.textContent = "Playing";
  } else {
    audioEl.pause();
    playPauseBtn.textContent = "▶";
    statusBadge.textContent = "Paused";
  }
});

prevBtn.addEventListener("click", () => {
  if (!tracks.length) return;
  const prevIdx = (currentIndex - 1 + tracks.length) % tracks.length;
  playTrack(prevIdx);
});

nextBtn.addEventListener("click", () => {
  if (!tracks.length) return;
  const nextIdx = (currentIndex + 1) % tracks.length;
  playTrack(nextIdx);
});

audioEl.addEventListener("timeupdate", () => {
  if (!audioEl.duration) return;
  seekBar.value = (audioEl.currentTime / audioEl.duration) * 100;
  currentTimeEl.textContent = formatTime(audioEl.currentTime);
  durationTimeEl.textContent = formatTime(audioEl.duration);
});

seekBar.addEventListener("input", () => {
  if (!audioEl.duration) return;
  audioEl.currentTime = (seekBar.value / 100) * audioEl.duration;
});

audioEl.addEventListener("ended", () => {
  nextBtn.click();
});

// Tab switching
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Search filter
searchInput.addEventListener("input", (e) => {
  const q = e.target.value.toLowerCase().trim();
  const filtered = tracks.filter(
    (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
  );
  renderList(searchResultsEl, filtered);
});

// Local audio file picker
localFileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const newTrack = {
    id: Date.now(),
    title: file.name.replace(/\.[^/.]+$/, ""),
    artist: "Local File",
    url
  };
  tracks.unshift(newTrack);
  renderList(homeListEl, tracks);
  renderList(libraryListEl, tracks);
  renderList(searchResultsEl, tracks);
  playTrack(0);
});

// Initial render
renderList(homeListEl, tracks);
renderList(libraryListEl, tracks);
renderList(searchResultsEl, tracks);
