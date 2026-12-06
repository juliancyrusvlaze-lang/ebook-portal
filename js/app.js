let currentGrade = "Grade 7";
let currentSlideIndex = 0;
let lectureFontSize = 0.96; // rem
let simTimer = null;
let simCurrentTime = 0;
let simMaxTime = 0;
let isUsingSimulation = false;
let currentLectureSections = [];
let activeLectureSecIndex = 0;
let suppressScrollSpyUntil = 0;
let userManualPaneScrollUntil = 0;

function scrollWordInsidePaneOnly(wordEl) {
  if (!wordEl || Date.now() < userManualPaneScrollUntil) return;
  if (wordEl.closest(".flip-pages-storage")) return;
  const pane = wordEl.closest(".flip-page-body") || document.getElementById("lecturePaneScroll");
  if (!pane) return;
  const paneRect = pane.getBoundingClientRect();
  const wordRect = wordEl.getBoundingClientRect();
  const topMargin = 32;
  const bottomMargin = 48;
  if (wordRect.top < paneRect.top + topMargin) {
    const targetTop = pane.scrollTop + (wordRect.top - paneRect.top) - topMargin;
    pane.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  } else if (wordRect.bottom > paneRect.bottom - bottomMargin) {
    const targetTop = pane.scrollTop + (wordRect.bottom - paneRect.bottom) + bottomMargin + 20;
    pane.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }
}

// Interactive 3D Flip Book state
const FLIPBOOK_PREFS_KEY = "sintaklat_flipbook_prefs_v1";
const FLIPBOOK_BOOKMARKS_KEY = "sintaklat_flipbook_bookmarks_v1";
let flipPages = [];
let currentFlipPageIndex = 0;
let autoFlipEnabled = true;
let audioCurrentPageIndex = -1;
let studentManualBrowseActive = false;
let isFlipAnimating = false;
let flipAnimTimer = null;
let flipAnimSafetyCommit = null;
let flipReducedFadeTimer = null;
let lastKnownSinglePageMode = false;

function isSinglePageFlipMode() {
  return typeof window !== "undefined" && window.innerWidth < 768;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadFlipPrefs() {
  try {
    const raw = localStorage.getItem(FLIPBOOK_PREFS_KEY);
    if (!raw) return { autoFlip: true };
    const parsed = JSON.parse(raw);
    return { autoFlip: parsed.autoFlip !== false };
  } catch (e) {
    return { autoFlip: true };
  }
}

function saveFlipPrefs() {
  try {
    localStorage.setItem(FLIPBOOK_PREFS_KEY, JSON.stringify({ autoFlip: Boolean(autoFlipEnabled) }));
  } catch (e) {}
}

function loadFlipBookmarks() {
  try {
    const raw = localStorage.getItem(FLIPBOOK_BOOKMARKS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function getFlipBookmark(gradeName) {
  const store = loadFlipBookmarks();
  const entry = store[gradeName];
  if (entry && typeof entry.pageIndex === "number" && entry.pageIndex >= 0) {
    return entry.pageIndex;
  }
  return 0;
}

function saveFlipBookmark(gradeName, pageIndex) {
  try {
    const store = loadFlipBookmarks();
    store[gradeName] = { pageIndex: Math.max(0, pageIndex), updatedAt: Date.now() };
    localStorage.setItem(FLIPBOOK_BOOKMARKS_KEY, JSON.stringify(store));
  } catch (e) {}
}

function setFlipBookmarkTagVisible(visible) {
  const tag = document.getElementById("flipBookmarkTag");
  if (tag) {
    tag.classList.toggle("hidden", !visible);
  }
}

function scrollTocItemInsideListOnly(itemEl) {
  if (!itemEl) return;
  const listEl = document.getElementById("lectureTocList");
  if (!listEl) return;
  const listRect = listEl.getBoundingClientRect();
  const itemRect = itemEl.getBoundingClientRect();
  if (listEl.scrollWidth > listEl.clientWidth + 4) {
    const targetLeft = listEl.scrollLeft + (itemRect.left - listRect.left) - 16;
    listEl.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }
  if (listEl.scrollHeight > listEl.clientHeight + 4) {
    if (itemRect.top < listRect.top + 8 || itemRect.bottom > listRect.bottom - 8) {
      const targetTop = listEl.scrollTop + (itemRect.top - listRect.top) - 12;
      listEl.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    }
  }
}

// Multi-clip Karaoke VO player state (enabled automatically when audioClips exist, e.g. Grade 8)
let currentAudioClips = [];
let isClipAudioMode = false;
let currentClipIndex = 0;
let pendingClipSeekTime = 0;
let activeLoadedClipSrc = "";
let playbackRequestId = 0;
let clipWordSpans = [];
let clipBlockEls = [];
let clipGlobalOffsets = [];
let totalLectureDuration = 0;
let karaokeRafId = null;
let lastKaraokeClipIdx = -1;
let lastActiveWordEl = null;
let clipPauseTimer = null;
let isInBreathPause = false;

// Baitang 9 exact Angelica -> Lyka handoff boundary ("Mga halimbawa:" before "1. Dahil mahalaga ang edukasyon...")
let grade9LykaStartBlockIdx = 129;
let grade9LykaStartClipIdx = 37;
let grade9LykaStartPageIdx = -1;

const STORAGE_KEY = "sintaklat_progress_v3";
const AUDIO_PREFS_KEY = "sintaklat_audio_prefs_v1";
const REMOTE_AUDIO_BASE = "https://juliancyrusvlaze-lang.github.io/ebook-portal/";
let useRemoteAudioFallback = false;

function resolveClipAudioUrl(rawSrc) {
  if (!rawSrc) return "";
  if (/^https?:\/\//i.test(rawSrc)) return rawSrc;
  return useRemoteAudioFallback ? (REMOTE_AUDIO_BASE + rawSrc.replace(/^\/+/, "")) : rawSrc;
}

const GRADE_QUEST_META = {
  "Grade 7": { num: "7", realm: "ANTAS 1 • PANITIKAN AT GRAMATIKA" },
  "Grade 8": { num: "8", realm: "ANTAS 2 • ESTRUKTURA AT PANDIWA" },
  "Grade 9": { num: "9", realm: "ANTAS 3 • PAGSUSURI AT POKUS" },
  "Grade 10": { num: "10", realm: "ANTAS 4 • MASUSING GRAMATIKA" }
};

const lectureAudio = new Audio();
const preloadAudio = new Audio();
preloadAudio.preload = "auto";
const quizFeedbackAudio = new Audio();
quizFeedbackAudio.preload = "auto";

function stopQuizFeedbackVoice() {
  try {
    quizFeedbackAudio.pause();
    quizFeedbackAudio.currentTime = 0;
  } catch (e) {}
}

function playQuizFeedbackVoice(audioSrc) {
  if (!audioSrc || audioPrefs.muted || getEffectiveAudioGain() <= 0) return;
  try {
    stopQuizFeedbackVoice();
    quizFeedbackAudio.src = audioSrc;
    quizFeedbackAudio.volume = Math.min(1, Math.max(0, getEffectiveAudioGain()));
    const playPromise = quizFeedbackAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  } catch (e) {}
}
// Offline feedback chimes (avoids 404 requests when feedback MP3s are absent)
function playQuizFeedbackChime(isPassing) {
  if (audioPrefs.muted || getEffectiveAudioGain() <= 0) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = webAudioState.ctx || new AudioCtx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = isPassing ? [523.25, 659.25, 783.99] : [349.23, 293.66];
    const masterVol = getEffectiveAudioGain() * 0.18;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.002, masterVol), now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.3);
    });
  } catch (e) {}
}

let sfxAudioCtx = null;
let pageFlipNoiseBuffer = null;

// Soft offline paper-swish SFX synthesized with Web Audio API (zero external assets)
function playPageFlipSound(isForward = true) {
  if (audioPrefs.muted || getEffectiveAudioGain() <= 0) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sfxAudioCtx) {
      sfxAudioCtx = webAudioState.ctx || new AudioCtx();
    }
    const ctx = sfxAudioCtx;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const duration = 0.45;
    if (!pageFlipNoiseBuffer || pageFlipNoiseBuffer.sampleRate !== ctx.sampleRate) {
      const frameCount = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < frameCount; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.32) * 0.45;
      }
      pageFlipNoiseBuffer = buffer;
    }

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = pageFlipNoiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(480, now);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(1.05, now);
    bp.frequency.setValueAtTime(isForward ? 950 : 1150, now);
    bp.frequency.exponentialRampToValueAtTime(isForward ? 2350 : 2100, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(isForward ? 1150 : 900, now + 0.38);

    const gain = ctx.createGain();
    const peakGain = Math.min(0.2, Math.max(0.015, getEffectiveAudioGain() * 0.15));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(peakGain * 0.65, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.40);

    source.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + duration);
  } catch (e) {}
}

// Global Volume / Mute & Web Audio API Loudness Normalizer State
let audioPrefs = { volume: 0.85, muted: false };
let webAudioState = {
  initialized: false,
  failed: false,
  ctx: null,
  source: null,
  compressor: null,
  gainNode: null
};

function loadAudioPrefs() {
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return { volume: 0.85, muted: false };
    const parsed = JSON.parse(raw);
    const vol = typeof parsed.volume === "number" ? Math.min(1, Math.max(0, parsed.volume)) : 0.85;
    const muted = Boolean(parsed.muted);
    return { volume: vol, muted };
  } catch (e) {
    return { volume: 0.85, muted: false };
  }
}

function saveAudioPrefs() {
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(audioPrefs));
  } catch (e) {}
}

function getEffectiveAudioGain() {
  return audioPrefs.muted ? 0 : Math.min(1, Math.max(0, audioPrefs.volume));
}

function initAudioProcessingChain() {
  if (webAudioState.initialized || webAudioState.failed) return;
  // On file:// (Electron / local filesystem), Chromium taints/silences MediaElementAudioSourceNode;
  // all .mp3 assets are already 2-pass EBU R128 loudnorm-equalized for offline parity.
  const isCapNative = typeof window !== "undefined" && window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
  if (typeof window === "undefined" || window.location.protocol === "file:" || isCapNative) {
    webAudioState.failed = true;
    applyAudioGain();
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    webAudioState.failed = true;
    applyAudioGain();
    return;
  }
  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(lectureAudio);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(getEffectiveAudioGain(), ctx.currentTime);

    source.connect(compressor);
    compressor.connect(gainNode);
    gainNode.connect(ctx.destination);

    lectureAudio.volume = 1.0;
    lectureAudio.muted = false;

    webAudioState = {
      initialized: true,
      failed: false,
      ctx,
      source,
      compressor,
      gainNode
    };
  } catch (e) {
    webAudioState.failed = true;
  }
  applyAudioGain();
}

function ensureAudioContextReady() {
  initAudioProcessingChain();
  if (webAudioState.initialized && webAudioState.ctx && webAudioState.ctx.state === "suspended") {
    webAudioState.ctx.resume().catch(() => {});
  }
}

function applyAudioGain() {
  const effectiveGain = getEffectiveAudioGain();
  if (webAudioState.initialized && webAudioState.gainNode && webAudioState.ctx) {
    try {
      webAudioState.gainNode.gain.setTargetAtTime(effectiveGain, webAudioState.ctx.currentTime, 0.015);
    } catch (e) {
      webAudioState.gainNode.gain.value = effectiveGain;
    }
    lectureAudio.volume = 1.0;
    lectureAudio.muted = false;
  } else {
    lectureAudio.volume = effectiveGain;
    lectureAudio.muted = audioPrefs.muted;
  }
}

function updateVolumeUI() {
  const slider = document.getElementById("voiceVolumeSlider");
  const pctEl = document.getElementById("voiceVolumePct");
  const muteBtn = document.getElementById("muteVoiceBtn");
  const mobMuteBtn = document.getElementById("mobileMuteVoiceBtn");
  const pct = Math.round(audioPrefs.volume * 100);
  const displayPct = audioPrefs.muted ? 0 : pct;

  if (slider) {
    slider.value = String(displayPct);
  }
  if (pctEl) {
    pctEl.textContent = `${displayPct}%`;
  }
  const isEffectivelyMuted = audioPrefs.muted || pct === 0;
  [muteBtn, mobMuteBtn].forEach(btn => {
    if (!btn) return;
    btn.classList.toggle("is-muted", isEffectivelyMuted);
    btn.setAttribute("aria-pressed", String(isEffectivelyMuted));
    btn.title = isEffectivelyMuted ? "Ibalik ang Tinig" : "I-mute ang Tinig";
    btn.setAttribute("aria-label", isEffectivelyMuted ? "Ibalik ang Tinig" : "I-mute ang Tinig");
  });
}

function setGlobalVolume(pctValue) {
  const numeric = Math.min(100, Math.max(0, Number(pctValue) || 0));
  audioPrefs.volume = +(numeric / 100).toFixed(2);
  audioPrefs.muted = (numeric === 0);
  saveAudioPrefs();
  applyAudioGain();
  updateVolumeUI();
}

function toggleVoiceMute() {
  if (audioPrefs.muted || audioPrefs.volume === 0) {
    audioPrefs.muted = false;
    if (audioPrefs.volume <= 0) {
      audioPrefs.volume = 0.85;
    }
  } else {
    audioPrefs.muted = true;
    stopQuizFeedbackVoice();
  }
  saveAudioPrefs();
  applyAudioGain();
  updateVolumeUI();
}

function initVolumeControls() {
  audioPrefs = loadAudioPrefs();
  applyAudioGain();
  updateVolumeUI();
  const slider = document.getElementById("voiceVolumeSlider");
  if (slider) {
    slider.addEventListener("input", e => {
      setGlobalVolume(e.target.value);
    });
  }
}

function clearClipPauseTimer() {
  if (clipPauseTimer) {
    clearTimeout(clipPauseTimer);
    clipPauseTimer = null;
  }
  isInBreathPause = false;
  const panel = document.getElementById("speakerStagePanel");
  if (panel) panel.classList.remove("is-paused-breath");
}

function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveProgress(progressObj) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progressObj));
  } catch (e) {
    // Ignore storage quota or private mode failures
  }
}

function getGradeQuizState(gradeName) {
  const progress = loadSavedProgress();
  const raw = progress[gradeName];
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return {
      selections: (raw.selections && typeof raw.selections === "object") ? { ...raw.selections } : {},
      finished: Boolean(raw.finished),
      resultRecord: (raw.resultRecord && typeof raw.resultRecord === "object") ? { ...raw.resultRecord } : null
    };
  }
  return { selections: {}, finished: false, resultRecord: null };
}

function saveGradeQuizState(gradeName, state) {
  const progress = loadSavedProgress();
  progress[gradeName] = state;
  saveProgress(progress);
}

function refreshDashboardCards() {
  const topicMap = {
    "Grade 7": "previewTopicGr7",
    "Grade 8": "previewTopicGr8",
    "Grade 9": "previewTopicGr9",
    "Grade 10": "previewTopicGr10"
  };

  Object.keys(topicMap).forEach(grade => {
    const gradeObj = modulesData[grade];
    if (!gradeObj) return;
    const topicEl = document.getElementById(topicMap[grade]);
    if (topicEl) {
      topicEl.textContent = gradeObj.summaryTitle || "";
    }
  });
}

function initPwaSupport() {
  const isCapacitorNative = Boolean(
    window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === "function" &&
    window.Capacitor.isNativePlatform()
  );
  const isElectronEnv = typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent || "");
  const isPwaProtocol =
    window.location.protocol === "https:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  if ("serviceWorker" in navigator && !isCapacitorNative && !isElectronEnv && isPwaProtocol) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
    });
  }

  const installBtn = document.getElementById("pwaInstallBtn");
  if (!installBtn || isCapacitorNative || isElectronEnv) return;

  const isStandalone =
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;
  if (isStandalone) {
    installBtn.classList.add("hidden");
    return;
  }

  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    installBtn.disabled = true;
    try {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        installBtn.classList.add("hidden");
      }
    } catch (e) {}
    deferredInstallPrompt = null;
    installBtn.disabled = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });
}

// Initialize Dashboard previews and Splash Loader on load
document.addEventListener("DOMContentLoaded", () => {
  runSplashLoader();
  initVolumeControls();
  initInstructorAvatar();
  initPwaSupport();
  initTeacherModeControls();

  const lectureScrollPane = document.getElementById("lecturePaneScroll");
  if (lectureScrollPane) {
    const markManualScroll = () => { userManualPaneScrollUntil = Date.now() + 1400; };
    lectureScrollPane.addEventListener("wheel", markManualScroll, { passive: true });
    lectureScrollPane.addEventListener("touchmove", markManualScroll, { passive: true });
  }
  initFlipBookControls();

  // Hide app download buttons when already running inside installed Android APK or standalone EXE
  const downloadBox = document.getElementById("appDownloadActions");
  const isCapacitorNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
  const isStandaloneExe = window.location.protocol === "file:" && /SintAklat-sanayan/i.test(window.location.href);
  if (downloadBox && (isCapacitorNative || isStandaloneExe)) {
    downloadBox.classList.add("hidden");
  }

  refreshDashboardCards();

  // Keyboard support for 3D book volumes and brand seal
  document.querySelectorAll(".book-volume, .grade-card, .brand-seal").forEach(card => {
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        card.click();
      }
    });
  });

  // Keyboard navigation for flip book when moduleView aralin tab is open
  document.addEventListener("keydown", e => {
    const activeEl = document.activeElement;
    if (activeEl && (
      activeEl.tagName === "INPUT" ||
      activeEl.tagName === "SELECT" ||
      activeEl.tagName === "TEXTAREA" ||
      activeEl.isContentEditable
    )) {
      return;
    }
    const moduleView = document.getElementById("moduleView");
    const aralinTab = document.getElementById("aralinPptTab");
    if (moduleView && aralinTab && !moduleView.classList.contains("hidden") && !aralinTab.classList.contains("hidden")) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        flipBookStep(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        flipBookStep(1);
      }
    }
  });
});

function formatGradeLabel(gradeName) {
  return gradeName.replace("Grade", "Baitang");
}

function runSplashLoader() {
  const loader = document.getElementById("splashLoader");
  const bar = document.getElementById("splashProgressBar");
  const statusEl = document.getElementById("splashStatusText");
  const percentEl = document.getElementById("splashPercentText");

  if (!loader) return;

  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.floor(Math.random() * 14) + 8;
    if (progress >= 100) {
      progress = 100;
      clearInterval(interval);

      if (bar) bar.style.width = "100%";
      if (percentEl) percentEl.textContent = "100%";
      if (statusEl) statusEl.textContent = "Maligayang Pagdating sa SintAklat-sanayan!";

      setTimeout(() => {
        loader.classList.add("fade-out");
        setTimeout(() => {
          loader.classList.add("hidden");
        }, 600);
      }, 320);
      return;
    }

    if (bar) bar.style.width = `${progress}%`;
    if (percentEl) percentEl.textContent = `${progress}%`;
    if (statusEl) {
      if (progress < 40) {
        statusEl.textContent = "Binubuksan ang Aklatan...";
      } else if (progress < 80) {
        statusEl.textContent = "Inihahanda ang mga Aklat (Baitang 7–10)...";
      } else {
        statusEl.textContent = "Inaayos ang Tinig-Basa at Sanayan...";
      }
    }
  }, 110);
}

let isVoicePlaying = false;

function setSoundwavePlaying(isPlaying) {
  isVoicePlaying = Boolean(isPlaying);
  const wave = document.getElementById("soundwaveAnim");
  if (wave) {
    wave.classList.toggle("playing", isVoicePlaying);
  }
  const label = isVoicePlaying ? "Itigil Muna" : "Patugtugin";
  [document.getElementById("playVoiceBtn"), document.getElementById("mobilePlayVoiceBtn")].forEach(btn => {
    if (!btn) return;
    btn.classList.toggle("is-playing", isVoicePlaying);
    btn.setAttribute("aria-pressed", String(isVoicePlaying));
    btn.title = label;
    btn.setAttribute("aria-label", label);
  });
}

function togglePlayVoice() {
  if (isVoicePlaying) {
    pauseVoice();
  } else {
    playVoice();
  }
}

function openGrade(gradeName) {
  currentGrade = gradeName;
  const moduleView = document.getElementById("moduleView");
  const meta = GRADE_QUEST_META[gradeName] || GRADE_QUEST_META["Grade 7"];
  if (moduleView) {
    moduleView.setAttribute("data-active-grade", meta.num);
  }
  const realmEl = document.getElementById("activeGradeRealm");
  if (realmEl) {
    realmEl.textContent = meta.realm;
  }

  document.getElementById("dashboardView").classList.add("hidden");
  const aboutView = document.getElementById("aboutView");
  if (aboutView) aboutView.classList.add("hidden");
  const teacherView = document.getElementById("teacherView");
  if (teacherView) teacherView.classList.add("hidden");
  closeQrScannerModal();
  const navAboutBtn = document.getElementById("navAboutBtn");
  if (navAboutBtn) {
    navAboutBtn.classList.remove("is-active");
    navAboutBtn.removeAttribute("aria-current");
  }
  const teacherBtn = document.getElementById("teacherModeBtn");
  if (teacherBtn) teacherBtn.classList.remove("is-active");
  document.getElementById("moduleView").classList.remove("hidden");
  document.getElementById("currentGradeTitle").textContent = formatGradeLabel(gradeName);

  // Reset to first tab
  const firstTabBtn = document.querySelector(".tab-group .tab-btn");
  if (firstTabBtn) {
    switchTab("aralinPpt", firstTabBtn);
  }

  loadAralin();
  loadSlides();
  loadExercises();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goBack() {
  pauseVoice();
  stopQuizFeedbackVoice();
  hideQuizFeedbackToast();
  closeQrScannerModal();
  document.getElementById("moduleView").classList.add("hidden");
  const aboutView = document.getElementById("aboutView");
  if (aboutView) aboutView.classList.add("hidden");
  const teacherView = document.getElementById("teacherView");
  if (teacherView) teacherView.classList.add("hidden");
  const navAboutBtn = document.getElementById("navAboutBtn");
  if (navAboutBtn) {
    navAboutBtn.classList.remove("is-active");
    navAboutBtn.removeAttribute("aria-current");
  }
  const teacherBtn = document.getElementById("teacherModeBtn");
  if (teacherBtn) teacherBtn.classList.remove("is-active");
  document.getElementById("dashboardView").classList.remove("hidden");
  refreshDashboardCards();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAboutView() {
  pauseVoice();
  stopQuizFeedbackVoice();
  hideQuizFeedbackToast();
  closeQrScannerModal();
  const dash = document.getElementById("dashboardView");
  const mod = document.getElementById("moduleView");
  const teacherView = document.getElementById("teacherView");
  const aboutView = document.getElementById("aboutView");
  if (dash) dash.classList.add("hidden");
  if (mod) mod.classList.add("hidden");
  if (teacherView) teacherView.classList.add("hidden");
  if (aboutView) aboutView.classList.remove("hidden");
  const teacherBtn = document.getElementById("teacherModeBtn");
  if (teacherBtn) teacherBtn.classList.remove("is-active");
  const navAboutBtn = document.getElementById("navAboutBtn");
  if (navAboutBtn) {
    navAboutBtn.classList.add("is-active");
    navAboutBtn.setAttribute("aria-current", "page");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetCurrentQuiz() {
  const progress = loadSavedProgress();
  delete progress[currentGrade];
  saveProgress(progress);
  resetQuizFeedbackState();
  hideQuizFeedbackToast();
  loadExercises();
  const exTab = document.getElementById("exerciseTab");
  if (exTab) {
    exTab.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function switchTab(tabName, btn) {
  pauseVoice();
  hideQuizFeedbackToast();
  document.getElementById("aralinPptTab").classList.add("hidden");
  document.getElementById("exerciseTab").classList.add("hidden");
  document.querySelectorAll(".nav-bar .tab-btn").forEach(b => {
    b.classList.remove("active");
    b.setAttribute("aria-selected", "false");
  });

  document.getElementById(tabName + "Tab").classList.remove("hidden");
  if (btn) {
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
  }

  if (tabName === "exercise") {
    loadExercises();
  }
}

function adjustFontSize(delta) {
  lectureFontSize = Math.min(1.45, Math.max(0.85, +(lectureFontSize + delta * 0.08).toFixed(2)));
  const container = document.getElementById("lectureContainer");
  if (container) {
    container.style.fontSize = `${lectureFontSize}rem`;
  }
}

// =========================================
// ARALIN (READ-ALOUD & KARAOKE VO) COMPONENT
// =========================================
function splitLeadingOutlinePrefix(blockType, text) {
  const s = String(text || "");
  if (blockType === "romanHeading") {
    const m = s.match(/^([IVXLCDM]+\.\s+)(.+)$/i);
    if (m) return { prefix: m[1], rest: m[2] };
  } else if (blockType === "subheading") {
    const m = s.match(/^((?:\d+|[A-Z])\.\s+)(.+)$/);
    if (m) return { prefix: m[1], rest: m[2] };
  } else if (blockType === "paragraph") {
    const mBold = s.match(/^(\*\*)(\d+\.\s+)(.+)$/);
    if (mBold) return { prefix: mBold[2], rest: mBold[1] + mBold[3] };
    const mPlain = s.match(/^(\d+\.\s+)(.+)$/);
    if (mPlain) return { prefix: mPlain[1], rest: mPlain[2] };
  }
  return { prefix: "", rest: s };
}

function splitSingleLineIntoUtterances(rawLine) {
  const line = String(rawLine || "").trim();
  if (!line) return [];
  const out = [];
  const labelRe = /^((?:\*\*|__)?(?:Paliwanag|Halimbawa|Mga\s+halimbawa|Tandaan|TANDAAN|Pormula|Di-karaniwang\s+Ayos|Karaniwang\s+Ayos)\s*:(?:\*\*|__)?)\s+(.+)$/i;
  const abbrevEndRe = /\b(?:Gng|Bb|G|Dr|Sr|Jr|Prop|Engr|Atty)\.$/i;

  let body = line;
  const lm = line.match(labelRe);
  if (lm) {
    out.push(lm[1].trim());
    body = lm[2].trim();
  }

  const tokens = body.split(/\s+/).filter(Boolean);
  let cur = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    cur.push(tok);
    const cleanTok = tok.replace(/[*_"”’)\]]+$/g, "");
    const endsSentence = /[.?!]$/.test(cleanTok) && !abbrevEndRe.test(cleanTok);
    if (endsSentence && i < tokens.length - 1) {
      out.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length > 0) {
    out.push(cur.join(" "));
  }
  return out;
}

function countWordSyllables(rawWord) {
  const clean = String(rawWord || "").replace(/[*_]/g, "");
  if (clean === "+") return 2.2; // Spoken as "plus"
  const letters = clean.replace(/[^A-Za-zÀ-ÿ0-9]/g, "");
  if (!letters) return 0.4;
  if (/^\d+$/.test(letters)) return Math.max(2, letters.length * 1.6);
  const vowelGroups = letters.match(/[aeiouáéíóúAEIOUÁÉÍÓÚ]+/g);
  let syl = vowelGroups ? vowelGroups.length : Math.max(1, Math.ceil(letters.length / 3));
  if (/[,;:—–]$/.test(clean)) syl += 0.65;
  else if (/[.?!]$/.test(clean)) syl += 0.9;
  return Math.max(1, syl);
}

function assignWordTimingsForSpan(spans, spanStart, spanEnd, clipIdx, globalOffset) {
  if (!spans || spans.length === 0) return;
  const totalDur = Math.max(0.08, spanEnd - spanStart);
  const weights = spans.map(sp => countWordSyllables(sp.textContent));
  const totalW = weights.reduce((a, b) => a + b, 0) || spans.length;

  let cur = spanStart;
  for (let i = 0; i < spans.length; i++) {
    const wStart = +cur.toFixed(3);
    const wEnd = (i === spans.length - 1)
      ? +spanEnd.toFixed(3)
      : +(cur + (weights[i] / totalW) * totalDur).toFixed(3);
    cur = wEnd;

    const sp = spans[i];
    sp.dataset.clipIndex = String(clipIdx);
    sp.dataset.start = String(wStart);
    sp.dataset.end = String(Math.max(wStart + 0.03, wEnd).toFixed(3));
    sp.dataset.globalStart = String(+(globalOffset + wStart).toFixed(3));
  }
}

function formatClockTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function appendInlineMarkupWords(containerEl, segmentText, curTimeRef, wordCollector) {
  if (!segmentText) return;
  if (/^\s/.test(segmentText)) {
    containerEl.appendChild(document.createTextNode(" "));
  }
  const words = segmentText.trim().split(/\s+/).filter(Boolean);
  const wordDur = 0.42;
  words.forEach((wordText, idx) => {
    const start = +(curTimeRef.value).toFixed(2);
    const end = +(curTimeRef.value + wordDur).toFixed(2);
    curTimeRef.value = end;
    const span = createWordSpan(wordText, start, end);
    containerEl.appendChild(span);
    if (wordCollector) wordCollector.push(span);
    if (idx < words.length - 1) {
      containerEl.appendChild(document.createTextNode(" "));
    }
  });
  if (words.length > 0 && /\s$/.test(segmentText)) {
    containerEl.appendChild(document.createTextNode(" "));
  }
}

function appendInlineTokenSegment(targetEl, rawSegment, curTimeRef, wordCollector) {
  const tokenRegex = /(\*\*[^*]+\*\*|__[^_]+__)/g;
  let lastIndex = 0;
  let match;
  tokenRegex.lastIndex = 0;

  while ((match = tokenRegex.exec(rawSegment)) !== null) {
    if (match.index > lastIndex) {
      appendInlineMarkupWords(targetEl, rawSegment.slice(lastIndex, match.index), curTimeRef, wordCollector);
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.className = "lecture-bold";
      appendInlineMarkupWords(strong, token.slice(2, -2), curTimeRef, wordCollector);
      targetEl.appendChild(strong);
    } else if (token.startsWith("__") && token.endsWith("__")) {
      const u = document.createElement("u");
      u.className = "lecture-underline";
      appendInlineMarkupWords(u, token.slice(2, -2), curTimeRef, wordCollector);
      targetEl.appendChild(u);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < rawSegment.length) {
    appendInlineMarkupWords(targetEl, rawSegment.slice(lastIndex), curTimeRef, wordCollector);
  }
}

function appendWordsToElement(targetEl, text, curTimeRef, utteranceQueue, collectIntoQueue = true, blockIdx = -1) {
  const lines = String(text || "").split("\n");

  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) {
      targetEl.appendChild(document.createElement("br"));
    }
    if (!utteranceQueue) {
      appendInlineTokenSegment(targetEl, line, curTimeRef, null);
      return;
    }

    const lineUtts = splitSingleLineIntoUtterances(line);
    lineUtts.forEach((uttText, uIdx) => {
      if (uIdx > 0) {
        targetEl.appendChild(document.createTextNode(" "));
      }
      const wordsInUtt = [];
      appendInlineTokenSegment(targetEl, uttText, curTimeRef, wordsInUtt);
      if (wordsInUtt.length > 0 && collectIntoQueue) {
        utteranceQueue.push({ blockIdx, words: wordsInUtt });
      }
    });
  });
}

function parseRomanSectionTitle(fullText) {
  const match = String(fullText || "").trim().match(/^([IVXLCDM]+\.)\s*(.+)$/i);
  if (match) {
    return { roman: match[1].toUpperCase(), title: match[2].trim() };
  }
  return { roman: "§", title: String(fullText || "").trim() };
}

function setActiveLectureToc(secIdx, scrollIntoTocView = false, speakerContext = null) {
  if (!currentLectureSections || currentLectureSections.length === 0) return;
  const clamped = Math.max(0, Math.min(secIdx, currentLectureSections.length - 1));
  activeLectureSecIndex = clamped;
  updateSpeakerCharacter(currentGrade, clamped, speakerContext);

  const progressEl = document.getElementById("lectureTocProgress");
  if (progressEl) {
    progressEl.textContent = `${clamped + 1} / ${currentLectureSections.length}`;
  }

  const items = document.querySelectorAll("#lectureTocList .lecture-toc-item");
  items.forEach(item => {
    const itemIdx = parseInt(item.dataset.secIndex, 10);
    const isActive = (itemIdx === clamped);
    item.classList.toggle("active", isActive);
    item.classList.toggle("passed", itemIdx < clamped);
    if (isActive && scrollIntoTocView) {
      scrollTocItemInsideListOnly(item);
    }
  });
}

function buildLectureToc(sections) {
  const listEl = document.getElementById("lectureTocList");
  const progressEl = document.getElementById("lectureTocProgress");
  if (!listEl) return;
  listEl.innerHTML = "";

  if (!sections || sections.length === 0) {
    if (progressEl) progressEl.textContent = "0 / 0";
    return;
  }

  sections.forEach((sec, idx) => {
    const parsed = parseRomanSectionTitle(sec.text);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lecture-toc-item" + (idx === 0 ? " active" : "");
    btn.dataset.secIndex = String(sec.index);
    btn.title = sec.text;

    const badge = document.createElement("span");
    badge.className = "toc-roman-badge";
    badge.textContent = parsed.roman;

    const label = document.createElement("span");
    label.className = "toc-item-label";
    label.textContent = parsed.title;

    btn.appendChild(badge);
    btn.appendChild(label);

    btn.addEventListener("click", () => {
      suppressScrollSpyUntil = Date.now() + 600;
      if (typeof sec.pageIndex === "number" && flipPages.length > 0) {
        const shouldSyncAudio = Boolean(isVoicePlaying || instructorAvatarState.isTalking);
        goToFlipPage(sec.pageIndex, {
          animate: true,
          source: shouldSyncAudio ? "toc-sync" : "manual"
        });
      }
      setActiveLectureToc(sec.index, false, { blockIdx: sec.blockIdx, pageIdx: sec.pageIndex });
      if (isClipAudioMode && typeof sec.clipIndex === "number") {
        if (instructorAvatarState.isTalking) {
          studentManualBrowseActive = false;
          updateAudioSyncBanner();
          playClipAt(sec.clipIndex, sec.start || 0);
        } else {
          currentClipIndex = sec.clipIndex;
          pendingClipSeekTime = sec.start || 0;
          activeLoadedClipSrc = "";
          audioCurrentPageIndex = typeof sec.pageIndex === "number" ? sec.pageIndex : audioCurrentPageIndex;
        }
      } else if (isClipAudioMode && typeof sec.clipIndex !== "number") {
        pauseVoice();
        let nextSecClip = 0;
        for (let s = sec.index + 1; s < currentLectureSections.length; s++) {
          if (typeof currentLectureSections[s].clipIndex === "number") {
            nextSecClip = currentLectureSections[s].clipIndex;
            break;
          }
        }
        currentClipIndex = nextSecClip;
        pendingClipSeekTime = 0;
        activeLoadedClipSrc = "";
        const statusText = document.getElementById("audioStatusText");
        if (statusText) {
          statusText.textContent = "Walang nakarekord na tinig sa bahaging ito — pindutin ang Play upang magpatuloy.";
        }
        const captionEl = document.getElementById("speakerLiveCaption");
        if (captionEl) {
          captionEl.textContent = "Walang nakarekord na tinig sa bahaging ito.";
        }
      } else if (instructorAvatarState.isTalking) {
        studentManualBrowseActive = false;
        updateAudioSyncBanner();
        seekAndPlay(sec.start);
      }
    });

    listEl.appendChild(btn);
  });

  setActiveLectureToc(0, false);
}

function syncLectureTocByScroll() {
  if (flipPages.length > 0) return;
  if (instructorAvatarState.isTalking || Date.now() < suppressScrollSpyUntil) return;
  const scrollPane = document.getElementById("lecturePaneScroll");
  if (!scrollPane || currentLectureSections.length === 0) return;

  const atBottom = (scrollPane.scrollTop + scrollPane.clientHeight) >= (scrollPane.scrollHeight - 20);
  if (atBottom) {
    const lastIdx = currentLectureSections.length - 1;
    if (lastIdx !== activeLectureSecIndex) {
      setActiveLectureToc(lastIdx, false);
    }
    return;
  }

  const paneTop = scrollPane.getBoundingClientRect().top;
  let activeIdx = 0;
  for (let i = 0; i < currentLectureSections.length; i++) {
    const el = currentLectureSections[i].el;
    if (!el) continue;
    const relTop = el.getBoundingClientRect().top - paneTop;
    if (relTop <= 48) {
      activeIdx = i;
    } else {
      break;
    }
  }
  if (activeIdx !== activeLectureSecIndex) {
    setActiveLectureToc(activeIdx, false);
  }
}

function updateSpeakerCaptionFromWord(wordSpan) {
  const captionEl = document.getElementById("speakerLiveCaption");
  if (!captionEl || !wordSpan) return;

  const parentScope = wordSpan.closest("li, tr, .lecture-block") || wordSpan.parentElement;
  if (!parentScope) {
    captionEl.textContent = `“${wordSpan.textContent}”`;
    return;
  }

  const scopeWords = Array.from(parentScope.querySelectorAll(".voice-word"));
  const pos = scopeWords.indexOf(wordSpan);
  if (pos === -1 || scopeWords.length === 0) {
    captionEl.textContent = `“${wordSpan.textContent}”`;
    return;
  }

  const startIdx = Math.max(0, pos - 3);
  const endIdx = Math.min(scopeWords.length, startIdx + 12);
  const slice = scopeWords.slice(startIdx, endIdx).map(w => w.textContent).join(" ");
  const prefix = startIdx > 0 ? "… " : "";
  const suffix = endIdx < scopeWords.length ? " …" : "";
  captionEl.textContent = `“${prefix}${slice}${suffix}”`;
}

function appendPrefixedWords(targetEl, blockType, text, curTimeRef, uttQueue, blockIdx) {
  const { prefix, rest } = splitLeadingOutlinePrefix(blockType, text);
  if (prefix) {
    const prefixSpan = document.createElement("span");
    prefixSpan.className = "lecture-prefix-marker";
    prefixSpan.textContent = prefix.trimEnd();
    targetEl.appendChild(prefixSpan);
    targetEl.appendChild(document.createTextNode(" "));
  }
  appendWordsToElement(targetEl, rest, curTimeRef, uttQueue, true, blockIdx);
}

function normalizeFlipIndex(pageIdx) {
  if (!flipPages || flipPages.length === 0) return 0;
  const maxIdx = flipPages.length - 1;
  const clamped = Math.max(0, Math.min(maxIdx, Number(pageIdx) || 0));
  if (isSinglePageFlipMode()) return clamped;
  return clamped - (clamped % 2);
}

function getVisiblePageRange(baseIdx = currentFlipPageIndex) {
  if (!flipPages || flipPages.length === 0) {
    return { leftIdx: -1, rightIdx: -1 };
  }
  const leftIdx = normalizeFlipIndex(baseIdx);
  const rightIdx = (!isSinglePageFlipMode() && leftIdx + 1 < flipPages.length) ? (leftIdx + 1) : -1;
  return { leftIdx, rightIdx };
}

function isPageIndexVisible(pageIdx) {
  if (typeof pageIdx !== "number" || pageIdx < 0) return false;
  const { leftIdx, rightIdx } = getVisiblePageRange(currentFlipPageIndex);
  return pageIdx === leftIdx || (rightIdx !== -1 && pageIdx === rightIdx);
}

function estimateBlockWeight(block) {
  const len = s => String(s || "").length;
  if (!block) return 34;
  if (block.type === "romanHeading") return 50 + Math.ceil(len(block.text) / 30) * 24;
  if (block.type === "subheading") return 30 + Math.ceil(len(block.text) / 34) * 22;
  if (block.type === "listLabel") return 22 + Math.ceil(len(block.text) / 38) * 20;
  if (block.type === "paragraph") return 20 + Math.ceil(len(block.text) / 38) * 24;
  if (block.type === "note") return 34 + Math.ceil(len(block.text) / 36) * 24;
  if (block.type === "numberedList" || block.type === "bulletList") {
    return 24 + (block.items || []).reduce((acc, it) => {
      const txt = typeof it === "string" ? it : (it && it.text ? it.text : "");
      return acc + 10 + Math.ceil(len(txt) / 34) * 24;
    }, 0);
  }
  if (block.type === "table") {
    const headH = (Array.isArray(block.headers) && block.headers.length > 0) ? 30 : 0;
    const rowsH = (block.rows || []).reduce((acc, r) => {
      const maxLen = Math.max(1, ...r.map(len));
      return acc + 20 + Math.ceil(maxLen / 20) * 20;
    }, 0);
    return 42 + headH + rowsH;
  }
  return 34;
}

function paginateLectureBlocks(blocksData, blockElsByIdx) {
  flipPages = [];
  const storage = document.getElementById("flipPagesStorage");
  if (!storage || !Array.isArray(blocksData)) return;
  storage.innerHTML = "";

  const PAGE_BUDGET = 390;
  const pageGroups = [];
  let curGroup = [];
  let curWeight = 0;

  blocksData.forEach((block, bi) => {
    const bEl = blockElsByIdx[bi];
    if (!bEl) return;
    const bw = estimateBlockWeight(block);
    const isHeading = block.type === "romanHeading" || block.type === "subheading" || block.type === "listLabel";
    const curOnlyHeadings = curGroup.length > 0 && curGroup.every(it => (
      it.block.type === "romanHeading" || it.block.type === "subheading" || it.block.type === "listLabel"
    ));

    if (curGroup.length > 0 && !curOnlyHeadings) {
      if (block.type === "romanHeading" && curWeight > PAGE_BUDGET * 0.32) {
        pageGroups.push(curGroup);
        curGroup = [];
        curWeight = 0;
      } else if (isHeading && curWeight + bw > PAGE_BUDGET * 0.72) {
        pageGroups.push(curGroup);
        curGroup = [];
        curWeight = 0;
      } else if (curWeight + bw > PAGE_BUDGET) {
        pageGroups.push(curGroup);
        curGroup = [];
        curWeight = 0;
      }
    }

    curGroup.push({ bi, block, el: bEl });
    curWeight += bw;
  });

  if (curGroup.length > 0) {
    pageGroups.push(curGroup);
  }

  let runningSecIdx = 0;
  pageGroups.forEach((items, pIdx) => {
    const pageEl = document.createElement("div");
    pageEl.className = "flip-page-content";
    pageEl.dataset.pageIndex = String(pIdx);

    let pageSecIdx = runningSecIdx;
    let sawSecInPage = false;

    items.forEach(item => {
      if (item.bi === grade9LykaStartBlockIdx) {
        grade9LykaStartPageIdx = pIdx;
      }
      if (item.el.dataset.secIndex !== undefined) {
        const sIdx = parseInt(item.el.dataset.secIndex, 10);
        if (!isNaN(sIdx)) {
          runningSecIdx = sIdx;
          if (!sawSecInPage) {
            pageSecIdx = sIdx;
            sawSecInPage = true;
          }
          if (currentLectureSections[sIdx]) {
            currentLectureSections[sIdx].pageIndex = pIdx;
          }
        }
      }
      item.el.dataset.pageIndex = String(pIdx);
      item.el.querySelectorAll(".voice-word").forEach(sp => {
        sp.dataset.pageIndex = String(pIdx);
      });
      pageEl.appendChild(item.el);
    });

    // Compute first spoken audio cue inside this page
    let firstClipIndex = null;
    let firstStart = 0;
    let firstGlobalStart = 0;
    let hasAudio = false;

    for (let i = 0; i < items.length; i++) {
      const words = items[i].el.querySelectorAll(".voice-word");
      for (let wi = 0; wi < words.length; wi++) {
        const sp = words[wi];
        if (isClipAudioMode && sp.dataset.clipIndex !== undefined) {
          const ci = parseInt(sp.dataset.clipIndex, 10);
          const st = parseFloat(sp.dataset.start);
          if (!isNaN(ci)) {
            firstClipIndex = ci;
            firstStart = isNaN(st) ? 0 : st;
            const gSt = parseFloat(sp.dataset.globalStart);
            firstGlobalStart = !isNaN(gSt) ? gSt : ((clipGlobalOffsets[ci] || 0) + firstStart);
            hasAudio = true;
            break;
          }
        } else if (!isClipAudioMode && sp.dataset.start !== undefined) {
          const st = parseFloat(sp.dataset.start);
          if (!isNaN(st)) {
            firstGlobalStart = st;
            hasAudio = true;
            break;
          }
        }
      }
      if (hasAudio) break;
    }

    let sectionLabel = "Teksto ng Aralin";
    const secObj = currentLectureSections[pageSecIdx];
    if (secObj && secObj.text) {
      const parsed = parseRomanSectionTitle(secObj.text);
      sectionLabel = `${parsed.roman} ${parsed.title}`;
    }

    storage.appendChild(pageEl);
    flipPages.push({
      index: pIdx,
      sectionIndex: pageSecIdx,
      sectionLabel,
      pageEl,
      firstClipIndex,
      firstStart,
      firstGlobalStart,
      hasAudio
    });
  });

  if (flipPages.length > 0) {
    const endPageIndex = flipPages.length;
    const lastContentPage = flipPages[endPageIndex - 1];
    const endPageEl = document.createElement("div");
    endPageEl.className = "flip-page-content flip-page-end-wrapper";
    endPageEl.dataset.pageIndex = String(endPageIndex);
    endPageEl.appendChild(buildEndOfLessonPageEl());
    storage.appendChild(endPageEl);

    flipPages.push({
      index: endPageIndex,
      sectionIndex: lastContentPage ? lastContentPage.sectionIndex : 0,
      sectionLabel: "Pagtatapos",
      footLabel: "Wakas",
      isEndPage: true,
      pageEl: endPageEl,
      firstClipIndex: null,
      firstStart: 0,
      firstGlobalStart: 0,
      hasAudio: false
    });
  }
}

function buildEndOfLessonPageEl() {
  const wrap = document.createElement("div");
  wrap.className = "flip-end-page";

  const iconWrap = document.createElement("div");
  iconWrap.className = "flip-end-emblem";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="var(--grade-accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5" fill="var(--grade-tint)" stroke="var(--ink-dark)" stroke-width="2.1"></circle><path d="M8.5 12.3l2.4 2.5 4.8-5.2" stroke="var(--grade-accent)" stroke-width="2.6"></path></svg>`;

  const heading = document.createElement("h4");
  heading.textContent = "Natapos mo ang Aralin!";

  const copy = document.createElement("p");
  copy.textContent = "Handa ka na bang subukan ang iyong natutuhan sa 30-aytem na pagsasanay?";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "flip-end-quiz-btn";
  btn.textContent = "Pumunta sa Pagsasanay";
  btn.addEventListener("click", () => {
    const exTabBtn = document.querySelectorAll(".nav-bar .tab-btn")[1];
    switchTab("exercise", exTabBtn);
    const exTab = document.getElementById("exerciseTab");
    if (exTab) {
      exTab.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  wrap.appendChild(iconWrap);
  wrap.appendChild(heading);
  wrap.appendChild(copy);
  wrap.appendChild(btn);
  return wrap;
}

function createLeafSnapshot(pageObj, fallbackHead, fallbackFoot) {
  const frag = document.createDocumentFragment();
  const isBlank = !(pageObj && pageObj.pageEl);
  const head = document.createElement("div");
  head.className = "flip-page-running-head";
  head.textContent = pageObj ? pageObj.sectionLabel : (fallbackHead || "");
  if (isBlank && !fallbackHead) head.style.visibility = "hidden";

  const body = document.createElement("div");
  body.className = "flip-page-body";
  if (pageObj && pageObj.pageEl) {
    const clone = pageObj.pageEl.cloneNode(true);
    clone.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    body.appendChild(clone);
  }

  const foot = document.createElement("div");
  foot.className = "flip-page-running-foot";
  foot.textContent = pageObj ? (pageObj.footLabel || `Pahina ${pageObj.index + 1}`) : (fallbackFoot || "");
  if (isBlank && !fallbackFoot) foot.style.visibility = "hidden";

  frag.appendChild(head);
  frag.appendChild(body);
  frag.appendChild(foot);
  return frag;
}

function stashMountedPages() {
  const storage = document.getElementById("flipPagesStorage");
  const leftBody = document.getElementById("flipLeftBody");
  const rightBody = document.getElementById("flipRightBody");
  [leftBody, rightBody].forEach(body => {
    if (!body) return;
    Array.from(body.querySelectorAll(".flip-page-content")).forEach(node => {
      if (storage) storage.appendChild(node);
    });
    body.innerHTML = "";
  });
}

function mountPageIntoSlot(bodyEl, headEl, footEl, pageObj, fallbackHead, fallbackFoot) {
  if (!bodyEl) return;
  const storage = document.getElementById("flipPagesStorage");
  Array.from(bodyEl.querySelectorAll(".flip-page-content")).forEach(node => {
    if (storage) storage.appendChild(node);
  });
  bodyEl.innerHTML = "";

  const isBlank = !(pageObj && pageObj.pageEl);
  const pageSlot = bodyEl.closest(".flip-page");
  if (pageSlot) pageSlot.classList.toggle("is-blank-slot", isBlank);

  if (pageObj && pageObj.pageEl) {
    bodyEl.appendChild(pageObj.pageEl);
    bodyEl.scrollTop = 0;
    if (headEl) headEl.textContent = pageObj.sectionLabel;
    if (footEl) footEl.textContent = pageObj.footLabel || `Pahina ${pageObj.index + 1}`;
  } else {
    bodyEl.scrollTop = 0;
    if (headEl) headEl.textContent = fallbackHead || "";
    if (footEl) footEl.textContent = fallbackFoot || "";
  }
}

function mountSpreadStatic(baseIdx) {
  const stage = document.getElementById("flipBookStage");
  const leftHead = document.getElementById("flipLeftHead");
  const leftBody = document.getElementById("flipLeftBody");
  const leftFoot = document.getElementById("flipLeftFoot");
  const rightHead = document.getElementById("flipRightHead");
  const rightBody = document.getElementById("flipRightBody");
  const rightFoot = document.getElementById("flipRightFoot");

  const single = isSinglePageFlipMode();
  if (stage) stage.classList.toggle("is-single-page", single);

  stashMountedPages();

  if (!flipPages || flipPages.length === 0) {
    if (leftBody) leftBody.innerHTML = "<p>Wala pang teksto na nakalagay para sa baitang na ito.</p>";
    if (leftHead) leftHead.textContent = "Teksto ng Aralin";
    if (leftFoot) leftFoot.textContent = "Pahina 0";
    if (rightHead) rightHead.textContent = "";
    if (rightFoot) rightFoot.textContent = "";
    const rightSlot = rightBody ? rightBody.closest(".flip-page") : null;
    if (rightSlot) rightSlot.classList.add("is-blank-slot");
    return;
  }

  const { leftIdx, rightIdx } = getVisiblePageRange(baseIdx);
  const leftPage = flipPages[leftIdx];
  mountPageIntoSlot(leftBody, leftHead, leftFoot, leftPage, "Teksto ng Aralin", "Pahina 1");

  if (!single) {
    const rightPage = rightIdx !== -1 ? flipPages[rightIdx] : null;
    mountPageIntoSlot(rightBody, rightHead, rightFoot, rightPage, "", "");
  }
}

function finishActiveFlipImmediately() {
  if (flipAnimTimer) {
    clearTimeout(flipAnimTimer);
    flipAnimTimer = null;
  }
  if (typeof flipAnimSafetyCommit === "function") {
    const commitFn = flipAnimSafetyCommit;
    flipAnimSafetyCommit = null;
    commitFn();
  }
  const leaf = document.getElementById("flipTurningLeaf");
  const front = document.getElementById("flipLeafFront");
  const back = document.getElementById("flipLeafBack");
  if (leaf) {
    leaf.classList.add("hidden");
    leaf.classList.remove("flip-dir-next", "flip-dir-prev", "flip-active", "flip-single-mode");
  }
  if (front) front.innerHTML = "";
  if (back) back.innerHTML = "";
  isFlipAnimating = false;
}

function getFlipStepPositions() {
  const step = isSinglePageFlipMode() ? 1 : 2;
  const positions = [];
  for (let i = 0; i < flipPages.length; i += step) {
    positions.push(i);
  }
  return positions;
}

function buildFlipNavigationOptions() {
  const select = document.getElementById("flipPageSelect");
  const scrubber = document.getElementById("flipPageScrubber");
  const total = flipPages.length;
  const contentTotal = flipPages.filter(p => !p.isEndPage).length || total;
  const single = isSinglePageFlipMode();

  if (select) {
    select.innerHTML = "";
    if (total === 0) {
      const opt = document.createElement("option");
      opt.value = "0";
      opt.textContent = "Walang Pahina";
      select.appendChild(opt);
    } else {
      const positions = getFlipStepPositions();
      positions.forEach(pos => {
        const opt = document.createElement("option");
        opt.value = String(pos);
        const pgLeft = flipPages[pos];
        const pgRight = (!single && pos + 1 < total) ? flipPages[pos + 1] : null;
        if (pgLeft && pgLeft.isEndPage) {
          opt.textContent = "Pagtatapos (Wakas)";
        } else if (pgRight && pgRight.isEndPage) {
          opt.textContent = `Pahina ${pos + 1} • Pagtatapos`;
        } else if (single || pos + 1 >= contentTotal) {
          opt.textContent = `Pahina ${pos + 1} ng ${contentTotal}`;
        } else {
          opt.textContent = `Pahina ${pos + 1}\u2013${pos + 2} ng ${contentTotal}`;
        }
        if (pgLeft && pgLeft.sectionLabel) {
          opt.title = pgLeft.sectionLabel;
        }
        select.appendChild(opt);
      });
    }
  }

  if (scrubber) {
    const positions = getFlipStepPositions();
    scrubber.min = "0";
    scrubber.max = String(Math.max(0, positions.length - 1));
    scrubber.step = "1";
    scrubber.disabled = positions.length <= 1;
  }
}

function updateFlipControlsUI() {
  const prevBtn = document.getElementById("flipPrevBtn");
  const nextBtn = document.getElementById("flipNextBtn");
  const select = document.getElementById("flipPageSelect");
  const scrubber = document.getElementById("flipPageScrubber");

  const positions = getFlipStepPositions();
  const baseIdx = normalizeFlipIndex(currentFlipPageIndex);
  const posIndex = Math.max(0, positions.indexOf(baseIdx));

  if (prevBtn) {
    prevBtn.disabled = posIndex <= 0 || flipPages.length === 0;
  }
  if (nextBtn) {
    nextBtn.disabled = posIndex >= positions.length - 1 || flipPages.length === 0;
  }
  if (select && select.options.length > 0) {
    select.value = String(baseIdx);
  }
  if (scrubber) {
    scrubber.value = String(posIndex);
  }

  const { leftIdx, rightIdx } = getVisiblePageRange(baseIdx);
  const listenBtn = document.getElementById("listenFromPageBtn");
  if (listenBtn) {
    const leftAudio = leftIdx >= 0 && flipPages[leftIdx] && flipPages[leftIdx].hasAudio;
    const rightAudio = rightIdx >= 0 && flipPages[rightIdx] && flipPages[rightIdx].hasAudio;
    listenBtn.disabled = !(leftAudio || rightAudio);
  }

  if (!isVoicePlaying && !isInBreathPause && flipPages.length > 0) {
    const progressFill = document.getElementById("readingProgressFill");
    if (progressFill) {
      const visibleEnd = rightIdx !== -1 ? rightIdx + 1 : leftIdx + 1;
      const pct = Math.min(100, Math.round((visibleEnd / flipPages.length) * 100));
      progressFill.style.width = `${pct}%`;
    }
  }
}

function updateAutoFlipUI() {
  const btn = document.getElementById("autoFlipToggleBtn");
  const labelEl = document.getElementById("autoFlipLabel");
  if (!btn) return;
  btn.classList.toggle("is-on", autoFlipEnabled);
  btn.setAttribute("aria-pressed", String(autoFlipEnabled));
  if (labelEl) {
    labelEl.textContent = autoFlipEnabled ? "Auto-Flip: ON" : "Auto-Flip: OFF";
  }
  btn.title = autoFlipEnabled
    ? "Auto-Flip: ON — awtomatikong lumilipat kasabay ng tinig"
    : "Auto-Flip: OFF — ikaw ang maglilipat ng pahina";
}

function updateAudioSyncBanner() {
  const banner = document.getElementById("audioSyncBanner");
  const textEl = document.getElementById("audioSyncPillText");
  if (!banner) return;

  const audioActive = Boolean(isVoicePlaying || isInBreathPause);
  if (
    audioActive &&
    audioCurrentPageIndex >= 0 &&
    audioCurrentPageIndex < flipPages.length &&
    !isPageIndexVisible(audioCurrentPageIndex)
  ) {
    if (textEl) {
      textEl.textContent = `Nasa Pahina ${audioCurrentPageIndex + 1} ang Tinig • Pumunta`;
    }
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function toggleAutoFlip() {
  autoFlipEnabled = !autoFlipEnabled;
  saveFlipPrefs();
  updateAutoFlipUI();

  if (
    autoFlipEnabled &&
    (isVoicePlaying || isInBreathPause) &&
    audioCurrentPageIndex >= 0 &&
    !isPageIndexVisible(audioCurrentPageIndex)
  ) {
    studentManualBrowseActive = false;
    goToFlipPage(audioCurrentPageIndex, { animate: true, source: "resync" });
  }
  updateAudioSyncBanner();
}

function jumpToAudioPage() {
  studentManualBrowseActive = false;
  if (audioCurrentPageIndex >= 0 && audioCurrentPageIndex < flipPages.length) {
    goToFlipPage(audioCurrentPageIndex, { animate: true, source: "resync" });
  }
  updateAudioSyncBanner();
}

function playFromCurrentPage() {
  if (!flipPages || flipPages.length === 0) return;
  const { leftIdx, rightIdx } = getVisiblePageRange(currentFlipPageIndex);
  const candidates = [];
  if (leftIdx >= 0 && flipPages[leftIdx]) candidates.push(flipPages[leftIdx]);
  if (rightIdx >= 0 && flipPages[rightIdx]) candidates.push(flipPages[rightIdx]);

  const targetPage = candidates.find(pg => pg.hasAudio);
  if (!targetPage) {
    pauseVoice();
    const statusText = document.getElementById("audioStatusText");
    if (statusText) {
      statusText.textContent = "Walang nakarekord na tinig sa pahinang ito. Lumipat sa ibang pahina.";
    }
    const captionEl = document.getElementById("speakerLiveCaption");
    if (captionEl) {
      captionEl.textContent = "Walang nakarekord na tinig sa pahinang ito.";
    }
    return;
  }

  studentManualBrowseActive = false;
  audioCurrentPageIndex = targetPage.index;
  updateAudioSyncBanner();
  updateSpeakerCharacter(currentGrade, targetPage.sectionIndex, { pageIdx: targetPage.index });

  if (isClipAudioMode && typeof targetPage.firstClipIndex === "number") {
    playClipAt(targetPage.firstClipIndex, targetPage.firstStart || 0);
  } else {
    seekAndPlay(targetPage.firstGlobalStart || 0);
  }
}

function goToFlipPage(targetPageIdx, opts = {}) {
  const { animate = true, source = "manual", skipBookmark = false } = opts;
  if (!flipPages || flipPages.length === 0) {
    mountSpreadStatic(0);
    updateFlipControlsUI();
    updateAudioSyncBanner();
    return;
  }

  finishActiveFlipImmediately();

  const prevBase = normalizeFlipIndex(currentFlipPageIndex);
  const nextBase = normalizeFlipIndex(targetPageIdx);

  if (source === "manual") {
    setFlipBookmarkTagVisible(false);
    if ((isVoicePlaying || isInBreathPause) && audioCurrentPageIndex >= 0) {
      const targetRange = getVisiblePageRange(nextBase);
      const audioInTarget = (audioCurrentPageIndex === targetRange.leftIdx) ||
        (targetRange.rightIdx !== -1 && audioCurrentPageIndex === targetRange.rightIdx);
      studentManualBrowseActive = !audioInTarget;
    }
  } else if (source === "resync" || source === "audio" || source === "restart") {
    studentManualBrowseActive = false;
  }

  const leftBody = document.getElementById("flipLeftBody");
  const hasMounted = Boolean(leftBody && leftBody.querySelector(".flip-page-content"));

  currentFlipPageIndex = nextBase;
  if (!skipBookmark) {
    saveFlipBookmark(currentGrade, nextBase);
  }

  if (nextBase === prevBase && hasMounted) {
    updateFlipControlsUI();
    updateAudioSyncBanner();
    return;
  }

  const single = isSinglePageFlipMode();
  const stage = document.getElementById("flipBookStage");
  if (stage) stage.classList.toggle("is-single-page", single);

  if (!animate || flipPages.length <= 1 || !hasMounted) {
    mountSpreadStatic(nextBase);
  } else if (prefersReducedMotion()) {
    playPageFlipSound(nextBase > prevBase);
    mountSpreadStatic(nextBase);
    const spread = document.getElementById("flipBookSpread");
    if (spread) {
      if (flipReducedFadeTimer) clearTimeout(flipReducedFadeTimer);
      spread.classList.remove("flip-reduced-fade");
      void spread.offsetWidth;
      spread.classList.add("flip-reduced-fade");
      flipReducedFadeTimer = setTimeout(() => {
        spread.classList.remove("flip-reduced-fade");
        flipReducedFadeTimer = null;
      }, 170);
    }
  } else {
    const isForward = nextBase > prevBase;
    playPageFlipSound(isForward);
    const prevRange = getVisiblePageRange(prevBase);
    const nextRange = getVisiblePageRange(nextBase);
    const oldLeft = prevRange.leftIdx >= 0 ? flipPages[prevRange.leftIdx] : null;
    const oldRight = prevRange.rightIdx >= 0 ? flipPages[prevRange.rightIdx] : null;
    const newLeft = nextRange.leftIdx >= 0 ? flipPages[nextRange.leftIdx] : null;
    const newRight = nextRange.rightIdx >= 0 ? flipPages[nextRange.rightIdx] : null;

    const leaf = document.getElementById("flipTurningLeaf");
    const front = document.getElementById("flipLeafFront");
    const back = document.getElementById("flipLeafBack");
    const leftHead = document.getElementById("flipLeftHead");
    const leftFoot = document.getElementById("flipLeftFoot");
    const rightHead = document.getElementById("flipRightHead");
    const rightBody = document.getElementById("flipRightBody");
    const rightFoot = document.getElementById("flipRightFoot");

    if (leaf && front && back) {
      isFlipAnimating = true;
      front.innerHTML = "";
      back.innerHTML = "";

      if (single) {
        if (isForward) {
          front.appendChild(createLeafSnapshot(oldLeft, "Teksto ng Aralin", "Pahina 1"));
          mountPageIntoSlot(leftBody, leftHead, leftFoot, newLeft, "Teksto ng Aralin", "Pahina 1");
          leaf.className = "flip-turning-leaf flip-single-mode flip-dir-next";
          void leaf.offsetWidth;
          leaf.classList.add("flip-active");
        } else {
          front.appendChild(createLeafSnapshot(newLeft, "Teksto ng Aralin", "Pahina 1"));
          leaf.className = "flip-turning-leaf flip-single-mode flip-dir-prev";
          void leaf.offsetWidth;
          leaf.classList.add("flip-active");
        }
        flipAnimSafetyCommit = () => { mountSpreadStatic(nextBase); };
        flipAnimTimer = setTimeout(() => { finishActiveFlipImmediately(); }, 870);
      } else {
        if (isForward) {
          front.appendChild(createLeafSnapshot(oldRight, "", ""));
          back.appendChild(createLeafSnapshot(newLeft, "Teksto ng Aralin", "Pahina 1"));
          mountPageIntoSlot(rightBody, rightHead, rightFoot, newRight, "", "");
          leaf.className = "flip-turning-leaf flip-dir-next";
          void leaf.offsetWidth;
          leaf.classList.add("flip-active");
        } else {
          front.appendChild(createLeafSnapshot(newRight, "", ""));
          back.appendChild(createLeafSnapshot(oldLeft, "Teksto ng Aralin", "Pahina 1"));
          mountPageIntoSlot(leftBody, leftHead, leftFoot, newLeft, "Teksto ng Aralin", "Pahina 1");
          leaf.className = "flip-turning-leaf flip-dir-prev";
          void leaf.offsetWidth;
          leaf.classList.add("flip-active");
        }
        flipAnimSafetyCommit = () => { mountSpreadStatic(nextBase); };
        flipAnimTimer = setTimeout(() => { finishActiveFlipImmediately(); }, 920);
      }
    } else {
      mountSpreadStatic(nextBase);
    }
  }

  updateFlipControlsUI();
  updateAudioSyncBanner();

  const visiblePg = flipPages[nextBase];
  if (visiblePg && !isVoicePlaying && !isInBreathPause) {
    setActiveLectureToc(visiblePg.sectionIndex, true, { pageIdx: visiblePg.index });
  }
}

function flipBookStep(delta) {
  if (!flipPages || flipPages.length <= 1) return;
  const step = isSinglePageFlipMode() ? 1 : 2;
  const positions = getFlipStepPositions();
  const maxPos = positions.length > 0 ? positions[positions.length - 1] : 0;
  const target = Math.max(0, Math.min(maxPos, currentFlipPageIndex + delta * step));
  if (target !== currentFlipPageIndex) {
    goToFlipPage(target, { animate: true, source: "manual" });
  }
}

function syncFlipBookToAudioWord(wordEl) {
  if (!wordEl || !flipPages || flipPages.length === 0) return;
  let pIdx = parseInt(wordEl.dataset.pageIndex, 10);
  if (isNaN(pIdx)) {
    const parentBlock = wordEl.closest(".lecture-block");
    if (parentBlock && parentBlock.dataset.pageIndex !== undefined) {
      pIdx = parseInt(parentBlock.dataset.pageIndex, 10);
    }
  }
  if (isNaN(pIdx) || pIdx < 0 || pIdx >= flipPages.length) return;

  audioCurrentPageIndex = pIdx;

  if (isPageIndexVisible(pIdx)) {
    studentManualBrowseActive = false;
    updateAudioSyncBanner();
    scrollWordInsidePaneOnly(wordEl);
    return;
  }

  if (autoFlipEnabled && !studentManualBrowseActive) {
    goToFlipPage(pIdx, { animate: true, source: "audio" });
    updateAudioSyncBanner();
    return;
  }

  updateAudioSyncBanner();
}

function initFlipBookControls() {
  const prefs = loadFlipPrefs();
  autoFlipEnabled = prefs.autoFlip;
  lastKnownSinglePageMode = isSinglePageFlipMode();
  updateAutoFlipUI();

  const select = document.getElementById("flipPageSelect");
  if (select) {
    select.addEventListener("change", e => {
      const target = parseInt(e.target.value, 10);
      if (!isNaN(target)) {
        goToFlipPage(target, { animate: true, source: "manual" });
      }
    });
  }

  const scrubber = document.getElementById("flipPageScrubber");
  if (scrubber) {
    scrubber.addEventListener("input", e => {
      const positions = getFlipStepPositions();
      const idx = parseInt(e.target.value, 10);
      if (!isNaN(idx) && positions[idx] !== undefined) {
        goToFlipPage(positions[idx], { animate: false, source: "manual" });
      }
    });
  }

  const stage = document.getElementById("flipBookStage");
  if (stage) {
    let touchStartX = 0;
    let touchStartY = 0;
    let swipeIgnored = false;
    stage.addEventListener("touchstart", e => {
      if (!e.touches || e.touches.length !== 1) {
        swipeIgnored = true;
        return;
      }
      const targetEl = e.target;
      swipeIgnored = Boolean(targetEl && targetEl.closest("button, select, input, .lecture-table-wrap"));
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    stage.addEventListener("touchend", e => {
      if (swipeIgnored || !e.changedTouches || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        flipBookStep(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    stage.addEventListener("click", e => {
      const wordEl = e.target && typeof e.target.closest === "function"
        ? e.target.closest(".voice-word")
        : null;
      if (!wordEl) return;
      handleVoiceWordClick(wordEl, e);
    });
  }

  let resizeDebounce = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      const nowSingle = isSinglePageFlipMode();
      if (nowSingle !== lastKnownSinglePageMode) {
        lastKnownSinglePageMode = nowSingle;
        if (flipPages.length > 0) {
          finishActiveFlipImmediately();
          currentFlipPageIndex = normalizeFlipIndex(currentFlipPageIndex);
          buildFlipNavigationOptions();
          mountSpreadStatic(currentFlipPageIndex);
          updateFlipControlsUI();
          updateAudioSyncBanner();
        }
      }
    }, 140);
  });
}

function loadAralin() {
  pauseVoice();
  clearClipPauseTimer();
  finishActiveFlipImmediately();
  playbackRequestId++;
  stopKaraokeRaf();
  clearLectureHighlights();
  simCurrentTime = 0;
  simMaxTime = 0;
  isUsingSimulation = false;
  currentLectureSections = [];
  activeLectureSecIndex = 0;
  lastKaraokeClipIdx = -1;
  lastActiveWordEl = null;
  flipPages = [];
  currentFlipPageIndex = 0;
  audioCurrentPageIndex = -1;
  studentManualBrowseActive = false;
  grade9LykaStartBlockIdx = 129;
  grade9LykaStartClipIdx = 37;
  grade9LykaStartPageIdx = -1;
  lastKnownSinglePageMode = isSinglePageFlipMode();
  setFlipBookmarkTagVisible(false);
  updateAudioSyncBanner();
  updateAutoFlipUI();
  updateSpeakerCharacter(currentGrade, 0);

  const progressFill = document.getElementById("readingProgressFill");
  if (progressFill) progressFill.style.width = "0%";

  const captionEl = document.getElementById("speakerLiveCaption");
  if (captionEl) {
    captionEl.textContent = "Pindutin ang Play o alinmang salita upang simulan ang sabayang pagbasa.";
  }

  const gradeObj = modulesData[currentGrade];
  const data = (gradeObj && gradeObj.aralin) ? gradeObj.aralin : null;
  const chapterMetaEl = document.getElementById("aralinChapterMeta");
  const titleEl = document.getElementById("aralinTitle");

  if (chapterMetaEl) {
    chapterMetaEl.textContent = `Lektyur at Talakayan • ${formatGradeLabel(currentGrade)}`;
  }
  if (titleEl) {
    titleEl.textContent = data ? data.title : "";
  }

  isClipAudioMode = Boolean(data && Array.isArray(data.audioClips) && data.audioClips.length > 0);
  currentAudioClips = isClipAudioMode ? data.audioClips : [];
  currentClipIndex = 0;
  pendingClipSeekTime = 0;
  activeLoadedClipSrc = "";
  clipWordSpans = [];
  clipBlockEls = [];
  clipGlobalOffsets = [];
  totalLectureDuration = 0;

  if (isClipAudioMode) {
    let globalAcc = 0;
    currentAudioClips.forEach((clip, ci) => {
      clipGlobalOffsets[ci] = +globalAcc.toFixed(3);
      clipWordSpans[ci] = [];
      clipBlockEls[ci] = [];
      globalAcc += (clip.duration || 0);
    });
    totalLectureDuration = +globalAcc.toFixed(3);
    simMaxTime = totalLectureDuration;

    try {
      lectureAudio.preload = "auto";
      const firstUrl = resolveClipAudioUrl(currentAudioClips[0].src);
      lectureAudio.src = firstUrl;
      activeLoadedClipSrc = firstUrl;
      if (currentAudioClips[1]) {
        preloadAudio.src = resolveClipAudioUrl(currentAudioClips[1].src);
      }
    } catch (e) {}
  } else if (data && data.audioSrc) {
    lectureAudio.src = data.audioSrc;
  } else {
    lectureAudio.removeAttribute("src");
    lectureAudio.load();
    try {
      preloadAudio.removeAttribute("src");
    } catch (e) {}
  }

  const statusText = document.getElementById("audioStatusText");
  if (statusText) {
    statusText.textContent = isClipAudioMode
      ? `Handa ang Voice-Over (${formatClockTime(totalLectureDuration)}). Pindutin ang Play o alinmang salita.`
      : "Pindutin ang alinmang salita upang simulan ang sabayang pagbasa.";
  }

  const container = document.getElementById("lectureContainer");
  if (container) {
    container.style.fontSize = `${lectureFontSize}rem`;
  }
  stashMountedPages();
  const storageEl = document.getElementById("flipPagesStorage");
  if (storageEl) storageEl.innerHTML = "";

  const scrollPane = document.getElementById("lecturePaneScroll");
  if (scrollPane) {
    scrollPane.scrollTop = 0;
  }

  if (data && Array.isArray(data.blocks) && data.blocks.length > 0) {
    const curTimeRef = { value: 0 };
    const blockToClip = new Map();
    const clipUtterances = currentAudioClips.map(() => []);
    const blockElsByIdx = [];
    const pendingMirrors = new Map();

    if (isClipAudioMode) {
      currentAudioClips.forEach((clip, ci) => {
        for (let bi = clip.startBlock; bi <= clip.endBlock; bi++) {
          blockToClip.set(bi, ci);
        }
      });
    }

    if (currentGrade === "Grade 9") {
      for (let bi = 0; bi < data.blocks.length; bi++) {
        const blk = data.blocks[bi];
        const nextBlk = bi + 1 < data.blocks.length ? data.blocks[bi + 1] : null;
        const nextFirstItem = nextBlk && Array.isArray(nextBlk.items) && nextBlk.items[0]
          ? (typeof nextBlk.items[0] === "string" ? nextBlk.items[0] : (nextBlk.items[0].text || ""))
          : (nextBlk && nextBlk.text ? nextBlk.text : "");
        if (
          blk &&
          blk.type === "listLabel" &&
          /^mga\s+halimbawa\s*:/i.test(String(blk.text || "").trim()) &&
          /Dahil mahalaga ang edukasyon/i.test(nextFirstItem)
        ) {
          grade9LykaStartBlockIdx = bi;
          const mappedLykaClip = blockToClip.get(bi);
          if (typeof mappedLykaClip === "number") {
            grade9LykaStartClipIdx = mappedLykaClip;
          }
          break;
        }
      }
    }

    data.blocks.forEach((block, bi) => {
      const blockStart = +curTimeRef.value.toFixed(2);
      const mappedClipIdx = isClipAudioMode ? blockToClip.get(bi) : undefined;
      const uttQueue = (isClipAudioMode && typeof mappedClipIdx === "number")
        ? clipUtterances[mappedClipIdx]
        : null;
      let blockEl = null;

      let isDuplicateRomanHeading = false;
      if (
        isClipAudioMode &&
        typeof mappedClipIdx === "number" &&
        block.type === "romanHeading" &&
        bi + 1 < data.blocks.length &&
        data.blocks[bi + 1].type === "subheading" &&
        blockToClip.get(bi + 1) === mappedClipIdx
      ) {
        const n1 = splitLeadingOutlinePrefix(block.type, block.text).rest.replace(/\*\*|__/g, "").trim().toLowerCase();
        const n2 = splitLeadingOutlinePrefix(data.blocks[bi + 1].type, data.blocks[bi + 1].text).rest.replace(/\*\*|__/g, "").trim().toLowerCase();
        if (n1 && n1 === n2) {
          isDuplicateRomanHeading = true;
        }
      }

      if (block.type === "romanHeading") {
        blockEl = document.createElement("h4");
        blockEl.className = "lecture-block lecture-roman-heading";
        const secIdx = currentLectureSections.length;
        blockEl.id = `lecture-sec-${secIdx}`;
        blockEl.dataset.secIndex = String(secIdx);
        if (isDuplicateRomanHeading) {
          const dupTempQueue = [];
          appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, dupTempQueue, bi);
          pendingMirrors.set(bi + 1, {
            srcBlockIdx: bi,
            clipIdx: mappedClipIdx,
            headingEl: blockEl,
            words: dupTempQueue.flatMap(u => u.words)
          });
        } else {
          appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, uttQueue, bi);
        }
        currentLectureSections.push({
          index: secIdx,
          blockIdx: bi,
          id: blockEl.id,
          text: block.text,
          clipIndex: typeof mappedClipIdx === "number" ? mappedClipIdx : undefined,
          start: blockStart,
          globalStart: blockStart,
          el: blockEl
        });
      } else if (block.type === "subheading") {
        blockEl = document.createElement("h5");
        blockEl.className = "lecture-block lecture-subheading";
        appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, uttQueue, bi);
      } else if (block.type === "listLabel") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-list-label";
        appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, uttQueue, bi);
      } else if (block.type === "paragraph") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-paragraph";
        appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, uttQueue, bi);
      } else if (block.type === "numberedList") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-list-box";
        const ol = document.createElement("ol");
        ol.className = "lecture-numbered-list";
        (block.items || []).forEach(item => {
          const li = document.createElement("li");
          const numSpan = document.createElement("span");
          numSpan.className = "lecture-num-marker";
          numSpan.textContent = item.num || "";
          const bodyDiv = document.createElement("div");
          bodyDiv.className = "lecture-num-body";
          appendWordsToElement(bodyDiv, item.text, curTimeRef, uttQueue, true, bi);
          li.appendChild(numSpan);
          li.appendChild(bodyDiv);
          ol.appendChild(li);
          curTimeRef.value += 0.15;
        });
        blockEl.appendChild(ol);
      } else if (block.type === "bulletList") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-list-box";
        const ul = document.createElement("ul");
        ul.className = "lecture-bullet-list";
        (block.items || []).forEach(itemText => {
          const li = document.createElement("li");
          appendWordsToElement(li, itemText, curTimeRef, uttQueue, true, bi);
          ul.appendChild(li);
          curTimeRef.value += 0.15;
        });
        blockEl.appendChild(ul);
      } else if (block.type === "note") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-note-box";
        appendPrefixedWords(blockEl, block.type, block.text, curTimeRef, uttQueue, bi);
      } else if (block.type === "table") {
        blockEl = document.createElement("div");
        blockEl.className = "lecture-block lecture-table-wrap";
        const table = document.createElement("table");
        table.className = "lecture-table";

        if (Array.isArray(block.headers) && block.headers.length > 0) {
          const thead = document.createElement("thead");
          const tr = document.createElement("tr");
          block.headers.forEach(hText => {
            const th = document.createElement("th");
            appendWordsToElement(th, hText, curTimeRef, null);
            tr.appendChild(th);
          });
          thead.appendChild(tr);
          table.appendChild(thead);
        }

        const tbody = document.createElement("tbody");
        (block.rows || []).forEach(rowCells => {
          const tr = document.createElement("tr");
          rowCells.forEach(cellText => {
            const td = document.createElement("td");
            appendWordsToElement(td, cellText, curTimeRef, uttQueue, true, bi);
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
          curTimeRef.value += 0.15;
        });
        table.appendChild(tbody);
        blockEl.appendChild(table);
      }

      if (blockEl) {
        const blockEnd = +curTimeRef.value.toFixed(2);
        blockEl.dataset.blockIndex = String(bi);
        blockEl.dataset.start = blockStart;
        blockEl.dataset.end = blockEnd;
        blockElsByIdx[bi] = blockEl;
        curTimeRef.value += 0.25;
      }
    });

    if (isClipAudioMode) {
      const firstUttSpanByBlock = new Map();
      const blockRangeMap = new Map();

      const recordBlockSpan = (blockIdx, clipIdx, s, e) => {
        if (!firstUttSpanByBlock.has(blockIdx)) {
          firstUttSpanByBlock.set(blockIdx, { clipIdx, s, e });
        }
        const prev = blockRangeMap.get(blockIdx);
        if (!prev) {
          blockRangeMap.set(blockIdx, { clipIdx, minS: s, maxE: e });
        } else {
          prev.minS = Math.min(prev.minS, s);
          prev.maxE = Math.max(prev.maxE, e);
        }
      };

      currentAudioClips.forEach((clip, clipIdx) => {
        const utts = clipUtterances[clipIdx] || [];
        const spans = Array.isArray(clip.spans) ? clip.spans : [];
        const gOffset = clipGlobalOffsets[clipIdx] || 0;

        if (utts.length === spans.length) {
          utts.forEach((u, uIdx) => {
            const [s, e] = spans[uIdx];
            assignWordTimingsForSpan(u.words, s, e, clipIdx, gOffset);
            clipWordSpans[clipIdx].push(...u.words);
            recordBlockSpan(u.blockIdx, clipIdx, s, e);
          });
        } else {
          console.warn(`[Karaoke] Utterance mismatch on clip ${clipIdx + 1}: dom=${utts.length}, spans=${spans.length}`);
          const sStart = typeof clip.speechStart === "number" ? clip.speechStart : 0;
          const sEnd = (typeof clip.speechEnd === "number" && clip.speechEnd > sStart)
            ? clip.speechEnd
            : Math.max(sStart + 0.5, clip.duration || 1);
          const weights = utts.map(u => u.words.reduce((acc, w) => acc + countWordSyllables(w.textContent), 0) || u.words.length || 1);
          const sumW = weights.reduce((a, b) => a + b, 0) || utts.length || 1;
          let cursor = sStart;
          utts.forEach((u, ui) => {
            const wStart = +cursor.toFixed(3);
            const wEnd = ui === utts.length - 1 ? sEnd : +(cursor + (weights[ui] / sumW) * (sEnd - sStart)).toFixed(3);
            cursor = wEnd;
            assignWordTimingsForSpan(u.words, wStart, wEnd, clipIdx, gOffset);
            clipWordSpans[clipIdx].push(...u.words);
            recordBlockSpan(u.blockIdx, clipIdx, wStart, wEnd);
          });
        }
      });

      blockRangeMap.forEach((range, bi) => {
        const bEl = blockElsByIdx[bi];
        if (!bEl) return;
        bEl.dataset.clipIndex = String(range.clipIdx);
        bEl.dataset.start = String(range.minS);
        bEl.dataset.end = String(range.maxE);
        if (clipBlockEls[range.clipIdx]) {
          clipBlockEls[range.clipIdx].push(bEl);
        }
      });

      pendingMirrors.forEach((mirror, targetBi) => {
        const spanInfo = firstUttSpanByBlock.get(targetBi);
        if (!spanInfo || mirror.words.length === 0) return;
        const gOffset = clipGlobalOffsets[mirror.clipIdx] || 0;
        assignWordTimingsForSpan(mirror.words, spanInfo.s, spanInfo.e, mirror.clipIdx, gOffset);
        clipWordSpans[mirror.clipIdx].push(...mirror.words);
        mirror.headingEl.dataset.clipIndex = String(mirror.clipIdx);
        mirror.headingEl.dataset.start = String(spanInfo.s);
        mirror.headingEl.dataset.end = String(spanInfo.e);
        if (clipBlockEls[mirror.clipIdx]) {
          clipBlockEls[mirror.clipIdx].push(mirror.headingEl);
        }
        firstUttSpanByBlock.set(mirror.srcBlockIdx, {
          clipIdx: mirror.clipIdx,
          s: spanInfo.s,
          e: spanInfo.e
        });
      });

      currentLectureSections.forEach(sec => {
        const info = firstUttSpanByBlock.get(sec.blockIdx);
        if (info) {
          sec.clipIndex = info.clipIdx;
          sec.start = info.s;
          sec.globalStart = +((clipGlobalOffsets[info.clipIdx] || 0) + info.s).toFixed(3);
        }
      });

      // Mark uncovered blocks (e.g. G7 [0,1], G9 [146], G10 [107]) and record next covered clip index
      for (let bi = 0; bi < blockElsByIdx.length; bi++) {
        const bEl = blockElsByIdx[bi];
        if (!bEl) continue;
        if (bEl.dataset.clipIndex === undefined) {
          bEl.dataset.uncovered = "1";
          for (let nbi = bi + 1; nbi < blockElsByIdx.length; nbi++) {
            const nextEl = blockElsByIdx[nbi];
            if (nextEl && nextEl.dataset.clipIndex !== undefined) {
              bEl.dataset.nextClipIndex = nextEl.dataset.clipIndex;
              break;
            }
          }
        }
      }
    } else {
      simMaxTime = +curTimeRef.value.toFixed(2);
    }

    paginateLectureBlocks(data.blocks, blockElsByIdx);
    buildFlipNavigationOptions();
    buildLectureToc(currentLectureSections);

    const savedPageIdx = getFlipBookmark(currentGrade);
    const startPageIdx = (savedPageIdx > 0 && savedPageIdx < flipPages.length) ? savedPageIdx : 0;
    const restored = startPageIdx > 0;

    goToFlipPage(startPageIdx, { animate: false, source: "bookmark", skipBookmark: true });
    setFlipBookmarkTagVisible(restored);

    if (restored) {
      const bmPage = flipPages[normalizeFlipIndex(startPageIdx)];
      if (bmPage && bmPage.hasAudio) {
        audioCurrentPageIndex = bmPage.index;
        if (isClipAudioMode && typeof bmPage.firstClipIndex === "number") {
          currentClipIndex = bmPage.firstClipIndex;
          pendingClipSeekTime = bmPage.firstStart || 0;
          activeLoadedClipSrc = "";
        } else {
          simCurrentTime = bmPage.firstGlobalStart || 0;
        }
      }
      if (statusText) {
        statusText.textContent = (bmPage && bmPage.isEndPage)
          ? "Naibalik sa Pagtatapos (Bookmark). Maaari ka nang pumunta sa Pagsasanay."
          : `Naibalik sa Pahina ${normalizeFlipIndex(startPageIdx) + 1} (Bookmark). Pindutin ang Play upang magpatuloy.`;
      }
    }
    return;
  }

  buildLectureToc([]);
  buildFlipNavigationOptions();
  mountSpreadStatic(0);
  updateFlipControlsUI();
}

function createWordSpan(wordText, start, end) {
  const span = document.createElement("span");
  span.className = "voice-word";
  span.textContent = wordText;
  span.dataset.start = start;
  span.dataset.end = end;
  return span;
}

function handleVoiceWordClick(span, event = null) {
  if (!span) return;
  if (event && typeof event.stopPropagation === "function") {
    event.stopPropagation();
  }
  stopQuizFeedbackVoice();
  studentManualBrowseActive = false;

  let pIdx = parseInt(span.dataset.pageIndex, 10);
  const clickedBlock = typeof span.closest === "function" ? span.closest(".lecture-block") : null;
  if (isNaN(pIdx) && clickedBlock && clickedBlock.dataset.pageIndex !== undefined) {
    pIdx = parseInt(clickedBlock.dataset.pageIndex, 10);
  }
  if (isNaN(pIdx)) {
    pIdx = currentFlipPageIndex;
  }
  if (!isNaN(pIdx) && pIdx >= 0 && pIdx < flipPages.length) {
    audioCurrentPageIndex = pIdx;
  }

  const clickedBlockIdx = clickedBlock && clickedBlock.dataset.blockIndex !== undefined
    ? parseInt(clickedBlock.dataset.blockIndex, 10)
    : NaN;
  const clickedClipIdx = span.dataset.clipIndex !== undefined
    ? parseInt(span.dataset.clipIndex, 10)
    : NaN;
  const secIdx = (!isNaN(pIdx) && flipPages[pIdx] && typeof flipPages[pIdx].sectionIndex === "number")
    ? flipPages[pIdx].sectionIndex
    : activeLectureSecIndex;

  updateSpeakerCharacter(
    currentGrade,
    secIdx,
    !isNaN(clickedBlockIdx)
      ? { blockIdx: clickedBlockIdx, pageIdx: pIdx }
      : (!isNaN(clickedClipIdx) ? { clipIdx: clickedClipIdx, pageIdx: pIdx } : { pageIdx: pIdx })
  );
  updateAudioSyncBanner();

  if (isClipAudioMode) {
    if (!isNaN(clickedClipIdx) && currentAudioClips[clickedClipIdx]) {
      const t = parseFloat(span.dataset.start);
      clearLectureHighlights();
      span.classList.add("active-word");
      lastActiveWordEl = span;
      if (clickedBlock) clickedBlock.classList.add("active-paragraph");
      setInstructorVoiceActive(true);
      playClipAt(clickedClipIdx, isNaN(t) ? 0 : t);
      return;
    }
    // Uncovered block in clip mode: pause cleanly and arm the next covered clip
    pauseVoice();
    if (clickedBlock) {
      clickedBlock.classList.add("active-paragraph");
      const nextCi = parseInt(clickedBlock.dataset.nextClipIndex, 10);
      if (!isNaN(nextCi) && currentAudioClips[nextCi]) {
        currentClipIndex = nextCi;
        pendingClipSeekTime = 0;
        activeLoadedClipSrc = "";
      }
    }
    const statusText = document.getElementById("audioStatusText");
    if (statusText) {
      statusText.textContent = "Walang nakarekord na tinig para sa bahaging ito. Pindutin ang kasunod na linya o Play.";
    }
    const captionEl = document.getElementById("speakerLiveCaption");
    if (captionEl) {
      captionEl.textContent = "Walang nakarekord na tinig para sa bahaging ito.";
    }
    return;
  }

  const fallbackStart = parseFloat(span.dataset.start);
  clearLectureHighlights();
  span.classList.add("active-word");
  lastActiveWordEl = span;
  if (clickedBlock) clickedBlock.classList.add("active-paragraph");
  setInstructorVoiceActive(true);
  seekAndPlay(isNaN(fallbackStart) ? 0 : fallbackStart);
}

function stopKaraokeRaf() {
  if (karaokeRafId !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(karaokeRafId);
  }
  karaokeRafId = null;
}

function startKaraokeRaf() {
  stopKaraokeRaf();
  if (!isClipAudioMode || isUsingSimulation || typeof requestAnimationFrame !== "function") return;
  const tick = () => {
    if (!isClipAudioMode || isUsingSimulation || lectureAudio.paused || lectureAudio.ended) {
      karaokeRafId = null;
      return;
    }
    updateKaraokeAtTime(currentClipIndex, lectureAudio.currentTime || 0);
    karaokeRafId = requestAnimationFrame(tick);
  };
  karaokeRafId = requestAnimationFrame(tick);
}

function updateKaraokeAtTime(clipIdx, curTime) {
  if (!isClipAudioMode || !currentAudioClips[clipIdx]) return;

  const clip = currentAudioClips[clipIdx];
  const gOffset = clipGlobalOffsets[clipIdx] || 0;
  const clipDur = clip.duration || 0;
  const clampedT = clipDur > 0 ? Math.max(0, Math.min(curTime, clipDur)) : Math.max(0, curTime);
  const globalTime = gOffset + clampedT;
  simCurrentTime = globalTime;

  const progressFill = document.getElementById("readingProgressFill");
  if (progressFill && totalLectureDuration > 0) {
    const pct = Math.min(100, Math.max(0, (globalTime / totalLectureDuration) * 100));
    progressFill.style.width = `${pct.toFixed(1)}%`;
  }

  const statusText = document.getElementById("audioStatusText");
  if (statusText) {
    statusText.textContent = `${formatClockTime(globalTime)} / ${formatClockTime(totalLectureDuration)}`;
  }

  if (lastKaraokeClipIdx !== clipIdx) {
    for (let ci = 0; ci < currentAudioClips.length; ci++) {
      if (ci === clipIdx) continue;
      const otherWords = clipWordSpans[ci] || [];
      for (let wi = 0; wi < otherWords.length; wi++) {
        otherWords[wi].classList.remove("active-word", "spoken-word");
      }
      const otherBlocks = clipBlockEls[ci] || [];
      for (let bi = 0; bi < otherBlocks.length; bi++) {
        otherBlocks[bi].classList.remove("active-paragraph");
      }
    }
    lastKaraokeClipIdx = clipIdx;
  }

  const bEls = clipBlockEls[clipIdx] || [];
  let activeBlockIdx = NaN;
  for (let bi = 0; bi < bEls.length; bi++) {
    const bEl = bEls[bi];
    const bs = parseFloat(bEl.dataset.start);
    const be = parseFloat(bEl.dataset.end);
    const isActiveBlock = !isNaN(bs) && !isNaN(be) && (clampedT + 0.02 >= bs && clampedT <= be + 0.05);
    bEl.classList.toggle("active-paragraph", isActiveBlock);
    if (isActiveBlock && isNaN(activeBlockIdx) && bEl.dataset.blockIndex !== undefined) {
      activeBlockIdx = parseInt(bEl.dataset.blockIndex, 10);
    }
  }

  const words = clipWordSpans[clipIdx] || [];
  let activeWordEl = null;
  let activeSpeech = false;
  const lookAheadT = clampedT + 0.015;

  for (let wi = 0; wi < words.length; wi++) {
    const sp = words[wi];
    const s = parseFloat(sp.dataset.start);
    const e = parseFloat(sp.dataset.end);
    if (lookAheadT >= s && clampedT <= e) {
      sp.classList.add("active-word");
      sp.classList.remove("spoken-word");
      if (!activeWordEl) activeWordEl = sp;
      activeSpeech = true;
    } else {
      sp.classList.remove("active-word", "spoken-word");
    }
  }

  if (activeWordEl) {
    const wordBlock = activeWordEl.closest(".lecture-block");
    if (wordBlock && wordBlock.dataset.blockIndex !== undefined) {
      const wbIdx = parseInt(wordBlock.dataset.blockIndex, 10);
      if (!isNaN(wbIdx)) activeBlockIdx = wbIdx;
    }
  }

  if (activeWordEl && activeWordEl !== lastActiveWordEl) {
    lastActiveWordEl = activeWordEl;
    syncFlipBookToAudioWord(activeWordEl);
    updateSpeakerCaptionFromWord(activeWordEl);
  } else if (!activeWordEl) {
    lastActiveWordEl = null;
  }

  let inVoiceSpan = false;
  if (Array.isArray(clip.spans)) {
    for (let si = 0; si < clip.spans.length; si++) {
      const [ss, se] = clip.spans[si];
      if (clampedT >= ss - 0.03 && clampedT <= se + 0.03) {
        inVoiceSpan = true;
        break;
      }
    }
  }
  setInstructorVoiceActive(inVoiceSpan || activeSpeech);

  const speakerCtx = !isNaN(activeBlockIdx) ? { clipIdx, blockIdx: activeBlockIdx } : { clipIdx };
  let resolvedSecIdx = activeLectureSecIndex;
  if (currentLectureSections.length > 0) {
    let secIdx = -1;
    for (let i = 0; i < currentLectureSections.length; i++) {
      const sec = currentLectureSections[i];
      if (typeof sec.clipIndex !== "number") continue;
      const secGlobal = (typeof sec.globalStart === "number") ? sec.globalStart : (sec.start || 0);
      if (globalTime + 0.05 >= secGlobal || secIdx === -1) {
        secIdx = i;
      } else {
        break;
      }
    }
    if (secIdx >= 0) {
      resolvedSecIdx = secIdx;
      if (secIdx !== activeLectureSecIndex) {
        setActiveLectureToc(secIdx, true, speakerCtx);
      }
    }
  }
  updateSpeakerCharacter(currentGrade, resolvedSecIdx, speakerCtx);
}

function playClipAt(clipIdx, seekTime = 0) {
  if (!isClipAudioMode || !currentAudioClips[clipIdx]) return;
  userManualPaneScrollUntil = 0;
  clearClipPauseTimer();
  ensureAudioContextReady();
  isUsingSimulation = false;
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  stopKaraokeRaf();
  clearLectureHighlights();

  const reqId = ++playbackRequestId;
  currentClipIndex = clipIdx;
  pendingClipSeekTime = null;

  const clip = currentAudioClips[clipIdx];
  const targetClipUrl = resolveClipAudioUrl(clip.src);
  const maxSeek = clip.duration > 0.05 ? clip.duration - 0.05 : 0;
  const safeSeek = Math.max(0, Math.min(seekTime || 0, maxSeek));

  if (currentAudioClips[clipIdx + 1]) {
    try {
      preloadAudio.src = resolveClipAudioUrl(currentAudioClips[clipIdx + 1].src);
    } catch (e) {}
  }

  const applySeekAndStart = () => {
    if (reqId !== playbackRequestId) return;
    try {
      if (Math.abs((lectureAudio.currentTime || 0) - safeSeek) > 0.04) {
        lectureAudio.currentTime = safeSeek;
      }
    } catch (e) {}

    updateKaraokeAtTime(clipIdx, safeSeek);

    const onPlaying = () => {
      if (reqId !== playbackRequestId || lectureAudio.paused) {
        lectureAudio.pause();
        clearLectureHighlights();
        setSoundwavePlaying(false);
        setInstructorTalking(false);
        return;
      }
      try {
        if (safeSeek > 0 && Math.abs((lectureAudio.currentTime || 0) - safeSeek) > 0.15) {
          lectureAudio.currentTime = safeSeek;
        }
      } catch (e) {}
      setSoundwavePlaying(true);
      setInstructorVoiceActive(true);
      updateKaraokeAtTime(clipIdx, lectureAudio.currentTime || safeSeek);
      setInstructorTalking(true);
      startKaraokeRaf();
    };

    const playPromise = lectureAudio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(onPlaying).catch(err => {
        if (reqId !== playbackRequestId) return;
        if (!useRemoteAudioFallback && !/^https?:\/\//i.test(clip.src)) {
          useRemoteAudioFallback = true;
          activeLoadedClipSrc = "";
          playClipAt(clipIdx, safeSeek);
          return;
        }
        console.warn("[Karaoke] Audio playback fallback:", err);
        const gStart = (clipGlobalOffsets[clipIdx] || 0) + safeSeek;
        startSimulatedPlayback(gStart);
      });
    } else {
      onPlaying();
    }
  };

  const needNewSrc = activeLoadedClipSrc !== targetClipUrl || lectureAudio.getAttribute("src") !== targetClipUrl;
  if (needNewSrc) {
    activeLoadedClipSrc = targetClipUrl;
    lectureAudio.src = targetClipUrl;
    try {
      lectureAudio.load();
    } catch (e) {}

    if (safeSeek > 0.02 && typeof lectureAudio.readyState === "number" && lectureAudio.readyState < 1) {
      let handled = false;
      const cleanup = () => {
        lectureAudio.removeEventListener("loadedmetadata", onReady);
        lectureAudio.removeEventListener("canplay", onReady);
        lectureAudio.removeEventListener("error", onErr);
      };
      const onReady = () => {
        if (handled) return;
        handled = true;
        cleanup();
        applySeekAndStart();
      };
      const onErr = () => {
        if (handled) return;
        handled = true;
        cleanup();
        if (reqId !== playbackRequestId) return;
        if (!useRemoteAudioFallback && !/^https?:\/\//i.test(clip.src)) {
          useRemoteAudioFallback = true;
          activeLoadedClipSrc = "";
          playClipAt(clipIdx, safeSeek);
          return;
        }
        const gStart = (clipGlobalOffsets[clipIdx] || 0) + safeSeek;
        startSimulatedPlayback(gStart);
      };
      lectureAudio.addEventListener("loadedmetadata", onReady);
      lectureAudio.addEventListener("canplay", onReady);
      lectureAudio.addEventListener("error", onErr);
      return;
    }
  }

  applySeekAndStart();
}

function seekAndPlay(targetTime) {
  userManualPaneScrollUntil = 0;
  clearClipPauseTimer();
  ensureAudioContextReady();
  clearLectureHighlights();
  if (isClipAudioMode && currentAudioClips.length > 0) {
    let targetClip = 0;
    let localTime = 0;
    for (let ci = 0; ci < currentAudioClips.length; ci++) {
      const startG = clipGlobalOffsets[ci] || 0;
      const endG = startG + (currentAudioClips[ci].duration || 0);
      if (targetTime <= endG || ci === currentAudioClips.length - 1) {
        targetClip = ci;
        localTime = Math.max(0, targetTime - startG);
        break;
      }
    }
    playClipAt(targetClip, localTime);
    return;
  }

  simCurrentTime = targetTime;
  highlightAtTime(targetTime);

  if (isUsingSimulation || !lectureAudio.getAttribute("src")) {
    startSimulatedPlayback(targetTime);
    return;
  }

  try {
    lectureAudio.currentTime = targetTime;
  } catch (e) {
    // Metadata may not be loaded yet; fallback or apply after play
  }

  lectureAudio.play().then(() => {
    try {
      if (Math.abs(lectureAudio.currentTime - targetTime) > 0.25) {
        lectureAudio.currentTime = targetTime;
      }
    } catch (e) {}
    setSoundwavePlaying(true);
    setInstructorTalking(true);
  }).catch(() => {
    startSimulatedPlayback(targetTime);
  });
}

function playVoice() {
  userManualPaneScrollUntil = 0;
  ensureAudioContextReady();
  const statusText = document.getElementById("audioStatusText");
  if (isClipAudioMode && currentAudioClips.length > 0) {
    if (isInBreathPause) {
      clearClipPauseTimer();
      playClipAt(currentClipIndex, 0);
      return;
    }
    if (isUsingSimulation) {
      startSimulatedPlayback(simCurrentTime);
      return;
    }
    const targetIdx = (currentClipIndex >= 0 && currentClipIndex < currentAudioClips.length) ? currentClipIndex : 0;
    const clip = currentAudioClips[targetIdx];
    const resolvedClipUrl = resolveClipAudioUrl(clip.src);
    if (
      pendingClipSeekTime === null &&
      activeLoadedClipSrc === resolvedClipUrl &&
      lectureAudio.getAttribute("src") === resolvedClipUrl &&
      !lectureAudio.ended
    ) {
      const reqId = ++playbackRequestId;
      const resumePlay = () => {
        if (reqId !== playbackRequestId || lectureAudio.paused) {
          lectureAudio.pause();
          clearLectureHighlights();
          setSoundwavePlaying(false);
          setInstructorTalking(false);
          return;
        }
        setSoundwavePlaying(true);
        updateKaraokeAtTime(targetIdx, lectureAudio.currentTime || 0);
        setInstructorTalking(true);
        startKaraokeRaf();
      };
      const playPromise = lectureAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(resumePlay).catch(() => {
          if (reqId !== playbackRequestId) return;
          startSimulatedPlayback(simCurrentTime);
        });
      } else {
        resumePlay();
      }
    } else {
      playClipAt(targetIdx, pendingClipSeekTime || 0);
    }
    return;
  }

  if (isUsingSimulation || !lectureAudio.getAttribute("src")) {
    startSimulatedPlayback(simCurrentTime);
    return;
  }

  try {
    if (simCurrentTime > 0 && Math.abs(lectureAudio.currentTime - simCurrentTime) > 0.25) {
      lectureAudio.currentTime = simCurrentTime;
    }
  } catch (e) {}

  lectureAudio.play().then(() => {
    isUsingSimulation = false;
    setSoundwavePlaying(true);
    setInstructorTalking(true);
    if (statusText) {
      statusText.textContent = "Nagpe-play ang tinig ng aralin...";
    }
  }).catch(() => {
    startSimulatedPlayback(simCurrentTime);
  });
}

function startSimulatedPlayback(fromTime = 0) {
  stopKaraokeRaf();
  isUsingSimulation = true;
  clearInterval(simTimer);
  const effectiveMax = isClipAudioMode ? totalLectureDuration : simMaxTime;
  simCurrentTime = fromTime >= effectiveMax ? 0 : fromTime;
  setSoundwavePlaying(true);
  setInstructorVoiceActive(true);
  setInstructorTalking(true);

  const statusText = document.getElementById("audioStatusText");
  if (statusText) {
    statusText.textContent = "Sabayang Pagbasa (Interactive Highlight Mode)...";
  }

  highlightAtTime(simCurrentTime);

  simTimer = setInterval(() => {
    simCurrentTime = +(simCurrentTime + 0.1).toFixed(2);
    highlightAtTime(simCurrentTime);

    if (simCurrentTime > effectiveMax) {
      pauseVoice();
      clearLectureHighlights();
      simCurrentTime = 0;
      if (statusText) {
        statusText.textContent = "Tapos na ang pagbabasa. Pindutin ang Ulitin upang basahin muli.";
      }
      const captionEl = document.getElementById("speakerLiveCaption");
      if (captionEl) {
        captionEl.textContent = "Tapos na ang pagbabasa ng lektyur! Maaari ka nang pumunta sa Pagsasanay.";
      }
    }
  }, 100);
}

function clearLectureHighlights() {
  lastKaraokeClipIdx = -1;
  lastActiveWordEl = null;
  document.querySelectorAll(".voice-word.active-word, .voice-word.spoken-word").forEach(w => {
    w.classList.remove("active-word", "spoken-word");
  });
  document.querySelectorAll(".lecture-block.active-paragraph, .lecture-paragraph.active-paragraph").forEach(p => {
    p.classList.remove("active-paragraph");
  });
}

function pauseVoice() {
  clearClipPauseTimer();
  playbackRequestId++;
  stopKaraokeRaf();
  lectureAudio.pause();
  clearLectureHighlights();
  setSoundwavePlaying(false);
  setInstructorTalking(false);
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  updateAudioSyncBanner();
  const statusText = document.getElementById("audioStatusText");
  if (isClipAudioMode) {
    if (statusText && simCurrentTime > 0 && simCurrentTime < totalLectureDuration) {
      statusText.textContent = `Nakahinto • ${formatClockTime(simCurrentTime)} / ${formatClockTime(totalLectureDuration)}`;
    }
    return;
  }
  if (statusText && simCurrentTime > 0 && simCurrentTime < simMaxTime) {
    statusText.textContent = "Nakahinto ang pagbabasa. Pindutin ang Patugtugin upang magpatuloy.";
  }
}

function restartVoice() {
  pauseVoice();
  clearClipPauseTimer();
  studentManualBrowseActive = false;
  audioCurrentPageIndex = 0;
  simCurrentTime = 0;
  currentClipIndex = 0;
  pendingClipSeekTime = 0;
  activeLoadedClipSrc = "";
  const progressFill = document.getElementById("readingProgressFill");
  if (progressFill) progressFill.style.width = "0%";
  try {
    if (lectureAudio.getAttribute("src")) {
      lectureAudio.currentTime = 0;
    }
  } catch (e) {}
  clearLectureHighlights();
  if (flipPages.length > 0) {
    goToFlipPage(0, { animate: false, source: "restart" });
  }
  updateAudioSyncBanner();
  playVoice();
}

function highlightAtTime(curTime) {
  const maxDur = isClipAudioMode ? totalLectureDuration : simMaxTime;
  const progressFill = document.getElementById("readingProgressFill");
  if (progressFill && maxDur > 0) {
    const pct = Math.min(100, Math.max(0, (curTime / maxDur) * 100));
    progressFill.style.width = `${pct.toFixed(1)}%`;
  }

  let activeBlockIdx = NaN;
  const blocks = document.querySelectorAll("#lectureContainer .lecture-block");
  blocks.forEach(b => {
    const bClip = isClipAudioMode ? parseInt(b.dataset.clipIndex, 10) : NaN;
    const bOffset = (!isNaN(bClip) && clipGlobalOffsets[bClip]) ? clipGlobalOffsets[bClip] : 0;
    const bStart = parseFloat(b.dataset.start) + bOffset;
    const bEnd = parseFloat(b.dataset.end) + bOffset;
    if (!isNaN(bStart) && !isNaN(bEnd)) {
      if (curTime >= bStart && curTime <= bEnd) {
        b.classList.add("active-paragraph");
        if (isNaN(activeBlockIdx) && b.dataset.blockIndex !== undefined) {
          activeBlockIdx = parseInt(b.dataset.blockIndex, 10);
        }
      } else {
        b.classList.remove("active-paragraph");
      }
    }
  });

  const words = document.querySelectorAll("#lectureContainer .voice-word");
  words.forEach(span => {
    const start = (isClipAudioMode && span.dataset.globalStart !== undefined)
      ? parseFloat(span.dataset.globalStart)
      : parseFloat(span.dataset.start);
    const localStart = parseFloat(span.dataset.start);
    const localEnd = parseFloat(span.dataset.end);
    const end = (isClipAudioMode && !isNaN(start) && !isNaN(localStart) && !isNaN(localEnd))
      ? start + (localEnd - localStart)
      : localEnd;

    if (curTime >= start && curTime <= end) {
      if (!span.classList.contains("active-word")) {
        document.querySelectorAll(".voice-word.active-word").forEach(w => w.classList.remove("active-word"));
        span.classList.add("active-word");
        span.classList.remove("spoken-word");
        const wb = span.closest(".lecture-block");
        const wbIdx = wb && wb.dataset.blockIndex !== undefined ? parseInt(wb.dataset.blockIndex, 10) : NaN;
        if (!isNaN(wbIdx)) activeBlockIdx = wbIdx;
        syncFlipBookToAudioWord(span);
        updateSpeakerCaptionFromWord(span);
      }
    } else {
      span.classList.remove("active-word", "spoken-word");
    }
  });

  const simSpeakerCtx = !isNaN(activeBlockIdx) ? { blockIdx: activeBlockIdx } : null;
  let resolvedSecIdx = activeLectureSecIndex;
  if (currentLectureSections.length > 0) {
    let timeSecIdx = 0;
    for (let i = 0; i < currentLectureSections.length; i++) {
      const secT = (isClipAudioMode && typeof currentLectureSections[i].globalStart === "number")
        ? currentLectureSections[i].globalStart
        : currentLectureSections[i].start;
      if (curTime >= secT) {
        timeSecIdx = i;
      } else {
        break;
      }
    }
    resolvedSecIdx = timeSecIdx;
    if (timeSecIdx !== activeLectureSecIndex) {
      setActiveLectureToc(timeSecIdx, true, simSpeakerCtx);
    }
  }
  updateSpeakerCharacter(currentGrade, resolvedSecIdx, simSpeakerCtx);
}

lectureAudio.addEventListener("timeupdate", () => {
  if (isUsingSimulation || lectureAudio.paused || isInBreathPause) return;
  if (isClipAudioMode) {
    updateKaraokeAtTime(currentClipIndex, lectureAudio.currentTime || 0);
    return;
  }
  simCurrentTime = lectureAudio.currentTime;
  highlightAtTime(lectureAudio.currentTime);
});

lectureAudio.addEventListener("ended", () => {
  if (isClipAudioMode) {
    stopKaraokeRaf();
    if (currentClipIndex + 1 < currentAudioClips.length) {
      const finishedClip = currentAudioClips[currentClipIndex] || {};
      const nextClipIndex = currentClipIndex + 1;
      const nextClip = currentAudioClips[nextClipIndex] || {};

      // Natural breathing gap between segments / unit transitions
      const blocks = (modulesData[currentGrade] && modulesData[currentGrade].aralin && Array.isArray(modulesData[currentGrade].aralin.blocks))
        ? modulesData[currentGrade].aralin.blocks
        : [];
      const nextStartBlock = (typeof nextClip.startBlock === "number") ? blocks[nextClip.startBlock] : null;
      const isUnitBoundary = Boolean(nextStartBlock && nextStartBlock.type === "romanHeading");
      const targetGapMs = isUnitBoundary ? 1100 : 620;

      const tailSil = Math.max(
        0,
        (finishedClip.duration || 0) - (typeof finishedClip.speechEnd === "number" ? finishedClip.speechEnd : (finishedClip.duration || 0))
      );
      const headSil = Math.max(0, typeof nextClip.speechStart === "number" ? nextClip.speechStart : 0);
      const existingGapMs = (tailSil + headSil) * 1000;
      const pauseDelayMs = Math.max(220, Math.min(950, Math.round(targetGapMs - existingGapMs)));

      const globalAfterClip = (clipGlobalOffsets[currentClipIndex] || 0) + (finishedClip.duration || 0);
      simCurrentTime = globalAfterClip;
      const progressFill = document.getElementById("readingProgressFill");
      if (progressFill && totalLectureDuration > 0) {
        progressFill.style.width = `${Math.min(100, (globalAfterClip / totalLectureDuration) * 100).toFixed(1)}%`;
      }

      clearLectureHighlights();
      setSoundwavePlaying(false);
      setInstructorVoiceActive(false);

      isInBreathPause = true;
      currentClipIndex = nextClipIndex;
      pendingClipSeekTime = 0;
      activeLoadedClipSrc = "";
      const panel = document.getElementById("speakerStagePanel");
      if (panel) panel.classList.add("is-paused-breath");

      const reqId = ++playbackRequestId;
      clipPauseTimer = setTimeout(() => {
        clipPauseTimer = null;
        isInBreathPause = false;
        if (panel) panel.classList.remove("is-paused-breath");
        if (reqId !== playbackRequestId) return;
        playClipAt(nextClipIndex, 0);
      }, pauseDelayMs);
      return;
    }
    const lastDur = currentAudioClips[currentClipIndex] ? (currentAudioClips[currentClipIndex].duration || 0) : 0;
    updateKaraokeAtTime(currentClipIndex, lastDur + 1);
    clearLectureHighlights();
    setSoundwavePlaying(false);
    setInstructorTalking(false);
    audioCurrentPageIndex = -1;
    if (autoFlipEnabled && !studentManualBrowseActive && flipPages.length > 0) {
      const endIdx = flipPages.length - 1;
      if (!isPageIndexVisible(endIdx)) {
        goToFlipPage(endIdx, { animate: true, source: "audio" });
      }
    }
    studentManualBrowseActive = false;
    updateAudioSyncBanner();
    const progressFill = document.getElementById("readingProgressFill");
    if (progressFill) progressFill.style.width = "100%";
    currentClipIndex = 0;
    pendingClipSeekTime = 0;
    activeLoadedClipSrc = "";
    const statusText = document.getElementById("audioStatusText");
    if (statusText) {
      statusText.textContent = "Tapos na ang pagbabasa ng aralin. Pindutin ang Ulitin upang basahin muli.";
    }
    const captionEl = document.getElementById("speakerLiveCaption");
    if (captionEl) {
      captionEl.textContent = "Tapos na ang pagbabasa ng lektyur! Maaari ka nang pumunta sa Pagsasanay.";
    }
    return;
  }

  clearLectureHighlights();
  setSoundwavePlaying(false);
  setInstructorTalking(false);
  audioCurrentPageIndex = -1;
  studentManualBrowseActive = false;
  updateAudioSyncBanner();
  const statusText = document.getElementById("audioStatusText");
  if (statusText) {
    statusText.textContent = "Tapos na ang pagbabasa ng aralin.";
  }
});

// =========================================
// PPT SLIDE VIEWER COMPONENT
// =========================================
function loadSlides() {
  currentSlideIndex = 0;
  renderSlideDots();
  updateSlideDisplay();
}

function renderSlideDots() {
  const dotsContainer = document.getElementById("slideDots");
  if (!dotsContainer) return;
  dotsContainer.innerHTML = "";

  const gradeObj = modulesData[currentGrade];
  const slides = (gradeObj && gradeObj.slides) ? gradeObj.slides : [];
  slides.forEach((_, idx) => {
    const dot = document.createElement("button");
    dot.className = "slide-dot" + (idx === currentSlideIndex ? " active" : "");
    dot.setAttribute("aria-label", `Pumunta sa Slide ${idx + 1}`);
    dot.addEventListener("click", () => {
      currentSlideIndex = idx;
      updateSlideDisplay();
    });
    dotsContainer.appendChild(dot);
  });
}

function updateSlideDisplay() {
  const titleEl = document.getElementById("slideTitle");
  const bodyEl = document.getElementById("slideBody");
  const counterEl = document.getElementById("slideCounter");
  if (!titleEl || !bodyEl || !counterEl) return;

  const gradeObj = modulesData[currentGrade];
  const slides = (gradeObj && gradeObj.slides) ? gradeObj.slides : [];
  const topCounter = document.getElementById("slideCounterTop");
  const watermark = document.getElementById("slideWatermark");

  if (!slides || slides.length === 0) {
    titleEl.textContent = "Walang Slides";
    bodyEl.textContent = "";
    counterEl.textContent = "0 / 0";
    if (topCounter) topCounter.textContent = "SLIDE 00";
    if (watermark) watermark.textContent = "00";
    return;
  }

  const slide = slides[currentSlideIndex];
  const formattedNum = String(currentSlideIndex + 1).padStart(2, "0");

  titleEl.textContent = slide.title;
  bodyEl.textContent = slide.content;
  counterEl.textContent = `SLIDE ${formattedNum} / ${String(slides.length).padStart(2, "0")}`;
  if (topCounter) topCounter.textContent = `SLIDE ${formattedNum} NG ${String(slides.length).padStart(2, "0")}`;
  if (watermark) watermark.textContent = formattedNum;

  const dots = document.querySelectorAll("#slideDots .slide-dot");
  dots.forEach((d, idx) => {
    d.classList.toggle("active", idx === currentSlideIndex);
  });
}

function changeSlide(step) {
  const gradeObj = modulesData[currentGrade];
  const slides = (gradeObj && gradeObj.slides) ? gradeObj.slides : [];
  if (!slides || slides.length === 0) return;
  currentSlideIndex = (currentSlideIndex + step + slides.length) % slides.length;
  updateSlideDisplay();
}

// =========================================
// SANAYAN (WORKBOOK EXERCISE) COMPONENT
// =========================================
const CORRECT_FEEDBACK = [
  "Tumpak! Husay mo!",
  "Sakto! Nakuha mo agad!",
  "Magaling! Tuloy-tuloy lang!",
  "Swak na swak ang sagot mo!",
  "Ayos! Malinaw ang pagkakaunawa mo.",
  "Bilib ako sa’yo—tama ’yan!",
  "Galing! Parang handang-handa ka na sa pagsusulit.",
  "Tama! Ang talas ng isip mo!",
  "Napakahusay! Isa pang hakbang pasulong.",
  "Eksakto! Mukhang nakinig ka nang mabuti."
];

const STREAK_FEEDBACK = [
  "Grabe, sunod-sunod na tama! Tuloy mo lang!",
  "Walang sablay! Ang galing ng momentum mo!",
  "Ang husay ng streak mo! Keep it up!",
  "Sunod-sunod na tumpak—galing!"
];

const INCORRECT_FEEDBACK = [
  "Sayang, malapit na! Subukan muli sa susunod.",
  "Hindi pa ’yan, pero ayos lang—parte ’yan ng pagkatuto!",
  "Konting balikan pa sa aralin, makukuha mo rin ’yan.",
  "Naku, sumablay nang konti! Tingnan ang tamang sagot para matandaan.",
  "Malapit na sana! Huwag mawalan ng pag-asa.",
  "Hindi tama sa pagkakataong ito—bawi sa susunod na tanong!",
  "Oks lang ’yan! Bawat pagkakamali ay dagdag kaalaman.",
  "Suriin muli ang pangungusap—kaya mo ang susunod!",
  "Hindi tugma ang napili mo, pero magandang subok pa rin.",
  "Bawi tayo sa susunod na aytem!"
];

const quizFeedbackState = {
  lastCorrectIdx: -1,
  lastStreakIdx: -1,
  lastIncorrectIdx: -1,
  correctStreak: 0
};

function resetQuizFeedbackState() {
  quizFeedbackState.lastCorrectIdx = -1;
  quizFeedbackState.lastStreakIdx = -1;
  quizFeedbackState.lastIncorrectIdx = -1;
  quizFeedbackState.correctStreak = 0;
}

function pickNonRepeatingFeedbackEntry(pool, lastIdxKey) {
  if (!Array.isArray(pool) || pool.length === 0) return { text: "", index: -1 };
  if (pool.length === 1) {
    quizFeedbackState[lastIdxKey] = 0;
    return { text: pool[0], index: 0 };
  }
  let idx = Math.floor(Math.random() * pool.length);
  if (idx === quizFeedbackState[lastIdxKey]) {
    idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  }
  quizFeedbackState[lastIdxKey] = idx;
  return { text: pool[idx], index: idx };
}

function pickNonRepeatingFeedback(pool, lastIdxKey) {
  return pickNonRepeatingFeedbackEntry(pool, lastIdxKey).text;
}

let quizToastTimer = null;
const QUIZ_TOAST_DURATION_MS = 2400;

function getQuizFeedbackResult(isCorrect) {
  if (isCorrect) {
    quizFeedbackState.correctStreak += 1;
    if (quizFeedbackState.correctStreak >= 3 && quizFeedbackState.correctStreak % 2 === 1) {
      const entry = pickNonRepeatingFeedbackEntry(STREAK_FEEDBACK, "lastStreakIdx");
      return {
        text: entry.text,
        tone: "streak",
        streak: quizFeedbackState.correctStreak,
        audioSrc: entry.index >= 0 ? `assets/audio/quiz/streak_${String(entry.index + 1).padStart(2, "0")}.mp3` : ""
      };
    }
    const entry = pickNonRepeatingFeedbackEntry(CORRECT_FEEDBACK, "lastCorrectIdx");
    return {
      text: entry.text,
      tone: "correct",
      streak: quizFeedbackState.correctStreak,
      audioSrc: entry.index >= 0 ? `assets/audio/quiz/correct_${String(entry.index + 1).padStart(2, "0")}.mp3` : ""
    };
  }
  quizFeedbackState.correctStreak = 0;
  const entry = pickNonRepeatingFeedbackEntry(INCORRECT_FEEDBACK, "lastIncorrectIdx");
  return {
    text: entry.text,
    tone: "incorrect",
    streak: 0,
    audioSrc: entry.index >= 0 ? `assets/audio/quiz/incorrect_${String(entry.index + 1).padStart(2, "0")}.mp3` : ""
  };
}

function getQuizFeedbackDialogue(isCorrect) {
  return getQuizFeedbackResult(isCorrect).text;
}

function hideQuizFeedbackToast() {
  stopQuizFeedbackVoice();
  if (quizToastTimer) {
    clearTimeout(quizToastTimer);
    quizToastTimer = null;
  }
  const toastEl = document.getElementById("quizFeedbackToast");
  if (toastEl) {
    toastEl.classList.remove("is-visible");
  }
}

function showQuizFeedbackToast(message, tone = "correct", streakCount = 0) {
  const toastEl = document.getElementById("quizFeedbackToast");
  const badgeEl = document.getElementById("quizToastBadge");
  const textEl = document.getElementById("quizToastText");
  if (!toastEl || !textEl) return;

  if (quizToastTimer) {
    clearTimeout(quizToastTimer);
    quizToastTimer = null;
  }

  toastEl.classList.remove("toast-correct", "toast-streak", "toast-incorrect");
  if (tone === "streak") {
    toastEl.classList.add("toast-streak");
    if (badgeEl) badgeEl.textContent = `STREAK ${streakCount}x`;
  } else if (tone === "incorrect") {
    toastEl.classList.add("toast-incorrect");
    if (badgeEl) badgeEl.textContent = "✕ MALI";
  } else {
    toastEl.classList.add("toast-correct");
    if (badgeEl) badgeEl.textContent = "✓ TAMA";
  }

  textEl.textContent = message;

  toastEl.classList.remove("is-visible");
  void toastEl.offsetWidth;
  toastEl.classList.add("is-visible");

  quizToastTimer = setTimeout(() => {
    toastEl.classList.remove("is-visible");
    quizToastTimer = null;
  }, QUIZ_TOAST_DURATION_MS);
}

function appendFormattedQuestionText(targetEl, rawText) {
  const cleanText = String(rawText || "").replace(/^\d+[\.\)]\s*/, "");
  const tokenRegex = /(\*\*[^*]+\*\*|__[^_]+__)/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(cleanText)) !== null) {
    if (match.index > lastIndex) {
      targetEl.appendChild(document.createTextNode(cleanText.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.className = "q-bold-word";
      strong.textContent = token.slice(2, -2);
      targetEl.appendChild(strong);
    } else if (token.startsWith("__") && token.endsWith("__")) {
      const u = document.createElement("u");
      u.className = "q-underline-word";
      u.textContent = token.slice(2, -2);
      targetEl.appendChild(u);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < cleanText.length) {
    targetEl.appendChild(document.createTextNode(cleanText.slice(lastIndex)));
  }
}

function scrollToQuizSummary() {
  const summaryEl = document.getElementById("quizResultSummary");
  if (summaryEl && !summaryEl.classList.contains("hidden")) {
    summaryEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function getQuizPerformanceRemark(pct) {
  if (pct === 100) return "Perpektong Iskor! Napakahusay ng iyong pag-unawa!";
  if (pct >= 90) return "Napakagaling! Halos perpekto ang iyong resulta.";
  if (pct >= 75) return "Magaling! Matagumpay mong naipasa ang pagsasanay.";
  if (pct >= 50) return "Magandang Simula! Balikan ang ilang bahagi ng aralin.";
  return "Paghusayan Pa! Basahin muli ang lektyur at ulitin ang pagsasanay.";
}

function computeQuizResults(quizSections, selections) {
  let totalItems = 0;
  let totalCorrect = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const sectionStats = [];

  quizSections.forEach(sec => {
    const items = sec.exercises || [];
    let secCorrect = 0;
    items.forEach(q => {
      totalItems++;
      const chosen = selections[String(q.num)];
      if (typeof chosen === "number") {
        if (chosen === q.answerIndex) {
          totalCorrect++;
          secCorrect++;
        } else {
          wrongCount++;
        }
      } else {
        unansweredCount++;
      }
    });
    sectionStats.push({
      roman: sec.roman || "I.",
      correct: secCorrect,
      total: items.length
    });
  });

  const pct = totalItems > 0 ? Math.round((totalCorrect / totalItems) * 100) : 0;
  return { totalItems, totalCorrect, wrongCount, unansweredCount, pct, sectionStats };
}

function renderQuizResultSummary(results, resultRecord = null) {
  const summaryEl = document.getElementById("quizResultSummary");
  if (!summaryEl) return;

  summaryEl.innerHTML = "";
  summaryEl.classList.remove("hidden");

  const topRow = document.createElement("div");
  topRow.className = "result-summary-top";

  const titleWrap = document.createElement("div");
  const eyebrow = document.createElement("span");
  eyebrow.className = "result-summary-eyebrow";
  eyebrow.textContent = `KABUUANG RESULTA • ${formatGradeLabel(currentGrade).toUpperCase()}`;

  const heading = document.createElement("h4");
  heading.className = "result-summary-heading";
  heading.textContent = "Natapos ang Pagsasanay!";

  const remark = document.createElement("p");
  remark.className = "result-summary-remark";
  remark.textContent = getQuizPerformanceRemark(results.pct);

  titleWrap.appendChild(eyebrow);
  titleWrap.appendChild(heading);
  titleWrap.appendChild(remark);

  const scoreBadge = document.createElement("div");
  scoreBadge.className = "result-score-badge";
  const scoreBig = document.createElement("span");
  scoreBig.className = "result-score-big";
  scoreBig.textContent = `${results.totalCorrect} / ${results.totalItems}`;
  const scorePct = document.createElement("span");
  scorePct.className = "result-score-pct";
  scorePct.textContent = `${results.pct}%`;
  scoreBadge.appendChild(scoreBig);
  scoreBadge.appendChild(scorePct);

  topRow.appendChild(titleWrap);
  topRow.appendChild(scoreBadge);
  summaryEl.appendChild(topRow);

  const track = document.createElement("div");
  track.className = "result-progress-track";
  const fill = document.createElement("div");
  fill.className = "result-progress-fill";
  fill.style.width = `${results.pct}%`;
  track.appendChild(fill);
  summaryEl.appendChild(track);

  const metrics = document.createElement("div");
  metrics.className = "result-summary-metrics";
  [
    { label: "Tama", val: `${results.totalCorrect} aytem` },
    { label: "Mali", val: `${results.wrongCount} aytem` },
    { label: "Walang Sagot", val: `${results.unansweredCount} aytem` }
  ].forEach(m => {
    const box = document.createElement("div");
    box.className = "result-metric-box";
    const lbl = document.createElement("span");
    lbl.className = "result-metric-label";
    lbl.textContent = m.label;
    const val = document.createElement("strong");
    val.className = "result-metric-val";
    val.textContent = m.val;
    box.appendChild(lbl);
    box.appendChild(val);
    metrics.appendChild(box);
  });
  summaryEl.appendChild(metrics);

  const chips = document.createElement("div");
  chips.className = "result-section-chips";
  results.sectionStats.forEach(s => {
    const chip = document.createElement("span");
    chip.className = "result-section-chip";
    chip.appendChild(document.createTextNode(`${s.roman} `));
    const strong = document.createElement("strong");
    strong.textContent = `${s.correct} / ${s.total}`;
    chip.appendChild(strong);
    chips.appendChild(chip);
  });
  summaryEl.appendChild(chips);

  const recordForQr = resultRecord || {
    name: loadStudentProfile().name || "Mag-aaral",
    section: loadStudentProfile().section || "Walang Seksyon",
    grade: formatGradeLabel(currentGrade),
    score: results.totalCorrect,
    total: results.totalItems,
    percentage: results.pct,
    timestamp: Date.now()
  };

  if (typeof window !== "undefined" && typeof window.qrcode === "function") {
    const qrFigure = document.createElement("figure");
    qrFigure.className = "result-qr-figure";

    const qrMeta = document.createElement("p");
    qrMeta.className = "result-qr-meta";
    qrMeta.textContent = `${recordForQr.name} • ${recordForQr.section}`;

    const qrCanvas = document.createElement("canvas");
    qrCanvas.className = "result-qr-canvas";
    qrCanvas.width = 176;
    qrCanvas.height = 176;
    qrCanvas.setAttribute("aria-label", `QR Code ng iskor para kay ${recordForQr.name}`);

    const qrPayload = buildStudentQrPayload(recordForQr);
    renderQrCodeToCanvas(qrCanvas, qrPayload);

    const qrCap = document.createElement("figcaption");
    qrCap.className = "result-qr-caption";
    qrCap.textContent = "Ipakita ang QR code na ito sa iyong guro upang maitala ang iyong iskor.";

    qrFigure.appendChild(qrMeta);
    qrFigure.appendChild(qrCanvas);
    qrFigure.appendChild(qrCap);
    summaryEl.appendChild(qrFigure);
  }

  const retakeBtn = document.createElement("button");
  retakeBtn.type = "button";
  retakeBtn.className = "result-retake-btn";
  retakeBtn.textContent = "Ulitin ang Pagsasanay";
  retakeBtn.addEventListener("click", resetCurrentQuiz);
  summaryEl.appendChild(retakeBtn);
}

function finishQuiz() {
  const gradeObj = modulesData[currentGrade];
  const quizSections = (gradeObj && Array.isArray(gradeObj.quizSections)) ? gradeObj.quizSections : [];
  if (quizSections.length === 0) return;

  stopQuizFeedbackVoice();
  hideQuizFeedbackToast();
  openStudentInfoModal();
}

function loadExercises() {
  const gradeObj = modulesData[currentGrade];
  const quizSections = (gradeObj && Array.isArray(gradeObj.quizSections)) ? gradeObj.quizSections : [];
  const container = document.getElementById("quizContainer");
  const badge = document.getElementById("quizCountBadge");
  const scoreLabel = document.getElementById("quizScoreLabel");
  const scoreDisplay = document.getElementById("quizScoreDisplay");
  const titleHeading = document.getElementById("quizTitleHeading");
  const subtitleText = document.getElementById("quizSubtitleText");
  const summaryEl = document.getElementById("quizResultSummary");
  const finishBar = document.getElementById("quizFinishBar");
  const answeredCounterEl = document.getElementById("quizAnsweredCounter");
  const finishHintEl = document.getElementById("quizFinishHint");
  const finishBtn = document.getElementById("finishQuizBtn");
  const scrollScoreBtn = document.getElementById("scrollToScoreBtn");

  if (!container) return;
  container.innerHTML = "";

  const allExercises = [];
  quizSections.forEach(sec => {
    (sec.exercises || []).forEach(q => allExercises.push(q));
  });

  if (titleHeading) {
    titleHeading.textContent = `Sanayan sa Kaalaman (${formatGradeLabel(currentGrade)})`;
  }
  if (badge) badge.textContent = allExercises.length;

  if (allExercises.length === 0) {
    if (scoreDisplay) scoreDisplay.textContent = "0 / 0";
    if (summaryEl) summaryEl.classList.add("hidden");
    if (finishBar) finishBar.classList.add("hidden");
    container.innerHTML = "<p>Wala pang pagsasanay na nakalagay para sa baitang na ito.</p>";
    return;
  }

  if (finishBar) finishBar.classList.remove("hidden");

  const state = getGradeQuizState(currentGrade);
  const selections = state.selections || {};
  const isFinished = Boolean(state.finished);
  const letters = ["A", "B", "C", "D", "E", "F"];

  const countAnswered = () => Object.keys(selections).length;
  const results = isFinished ? computeQuizResults(quizSections, selections) : null;

  const updateLiveQuizCounters = () => {
    const answered = countAnswered();
    const liveResults = computeQuizResults(quizSections, selections);
    if (scoreLabel) {
      scoreLabel.textContent = isFinished ? "Kabuuang Iskor" : "Kasalukuyang Iskor";
    }
    if (scoreDisplay) {
      scoreDisplay.textContent = `${liveResults.totalCorrect} / ${allExercises.length}`;
    }
    if (answeredCounterEl) {
      if (isFinished) {
        answeredCounterEl.textContent = `Tapos na • Kabuuang Iskor: ${liveResults.totalCorrect} / ${allExercises.length} (${liveResults.pct}%)`;
      } else {
        const readyTag = answered === allExercises.length ? " • Handa nang tapusin!" : "";
        answeredCounterEl.textContent = `Nasagutan: ${answered} / ${allExercises.length} • Iskor: ${liveResults.totalCorrect}${readyTag}`;
      }
    }
  };

  if (subtitleText) {
    subtitleText.textContent = isFinished
      ? "Nai-marka na ang iyong mga sagot. Tingnan ang kabuuang iskor sa itaas o pindutin ang Ulitin upang magsimula muli."
      : "Piliin ang titik ng iyong sagot sa bawat bilang upang makita agad ang puna. Pindutin ang Tapusin ang Pagsasanay sa ibaba upang makita ang kabuuang resulta.";
  }

  if (finishBtn) finishBtn.classList.toggle("hidden", isFinished);
  if (scrollScoreBtn) scrollScoreBtn.classList.toggle("hidden", !isFinished);
  if (finishHintEl) {
    finishHintEl.textContent = isFinished
      ? "Nai-marka na ang lahat ng aytem. Pindutin ang Ulitin sa itaas kung nais magsimula muli."
      : "Pindutin ang Tapusin ang Pagsasanay upang makita ang iyong kabuuang iskor.";
  }

  if (isFinished && results) {
    renderQuizResultSummary(results, state.resultRecord || null);
  } else if (summaryEl) {
    summaryEl.classList.add("hidden");
    summaryEl.innerHTML = "";
  }

  updateLiveQuizCounters();

  resetQuizFeedbackState();

  quizSections.forEach(sec => {
    const secHeader = document.createElement("div");
    secHeader.className = "quiz-roman-section-header";

    const romanBadge = document.createElement("span");
    romanBadge.className = "quiz-roman-badge";
    romanBadge.textContent = sec.roman || "I.";

    const panutoDiv = document.createElement("div");
    panutoDiv.className = "quiz-roman-panuto";
    appendFormattedQuestionText(panutoDiv, sec.panuto || "");

    secHeader.appendChild(romanBadge);
    secHeader.appendChild(panutoDiv);
    container.appendChild(secHeader);

    (sec.exercises || []).forEach(q => {
      const qKey = String(q.num);
      const chosenIdx = (typeof selections[qKey] === "number") ? selections[qKey] : null;

      const card = document.createElement("div");
      card.className = "question-card";

      const itemTag = document.createElement("span");
      itemTag.className = "question-item-tag";
      itemTag.textContent = `BILANG ${q.num}`;
      card.appendChild(itemTag);

      const title = document.createElement("strong");
      title.appendChild(document.createTextNode(`${q.num}. `));
      appendFormattedQuestionText(title, q.question);
      card.appendChild(title);

      const optGrid = document.createElement("div");
      optGrid.className = "options-grid";

      const optButtons = [];

      const applyQuestionResult = (selectedOptIdx, triggerToast = false) => {
        card.classList.add("answered", "quiz-locked");
        card.classList.toggle("card-correct", selectedOptIdx === q.answerIndex);
        card.classList.toggle("card-wrong", selectedOptIdx !== q.answerIndex);

        optButtons.forEach((b, bIdx) => {
          b.disabled = true;
          b.classList.remove("selected");
          if (selectedOptIdx === bIdx && bIdx === q.answerIndex) {
            b.classList.add("correct");
          } else if (selectedOptIdx === bIdx && bIdx !== q.answerIndex) {
            b.classList.add("wrong");
          } else if (bIdx === q.answerIndex) {
            b.classList.add("correct-reveal");
          }
        });

        if (selectedOptIdx === q.answerIndex) {
          if (triggerToast) {
            const fb = getQuizFeedbackResult(true);
            showQuizFeedbackToast(fb.text, fb.tone, fb.streak);
            playQuizFeedbackVoice(fb.audioSrc);
          } else {
            quizFeedbackState.correctStreak += 1;
          }
        } else if (selectedOptIdx !== null) {
          if (triggerToast) {
            const fb = getQuizFeedbackResult(false);
            showQuizFeedbackToast(fb.text, fb.tone, fb.streak);
            playQuizFeedbackVoice(fb.audioSrc);
          } else {
            quizFeedbackState.correctStreak = 0;
          }
        } else {
          quizFeedbackState.correctStreak = 0;
        }
      };

      (q.options || []).forEach((optText, optIndex) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";

        const letterSpan = document.createElement("span");
        letterSpan.className = "opt-letter";
        letterSpan.textContent = letters[optIndex] || (optIndex + 1);

        const textSpan = document.createElement("span");
        textSpan.textContent = optText;

        btn.appendChild(letterSpan);
        btn.appendChild(textSpan);

        if (!isFinished && chosenIdx === null) {
          btn.addEventListener("click", () => {
            if (typeof selections[qKey] === "number" || isFinished) return;
            selections[qKey] = optIndex;
            applyQuestionResult(optIndex, true);
            saveGradeQuizState(currentGrade, { selections, finished: false });
            updateLiveQuizCounters();
          });
        }

        optButtons.push(btn);
        optGrid.appendChild(btn);
      });

      if (chosenIdx !== null) {
        applyQuestionResult(chosenIdx, false);
      } else if (isFinished) {
        applyQuestionResult(null, false);
      }

      card.appendChild(optGrid);
      container.appendChild(card);
    });
  });
}

// ============================================================================
// 6-CHARACTER ANIMATED PIXEL-ART SPRITE PORTRAIT & NAME CARD
// Sprite sheet layout: assets/characters_sprite.png (9 cols x 6 rows)
//   Row 0: NHEL (Grade 7 All Units)
//   Row 1: JASMIN (Grade 8 All Units)
//   Row 2: LYKA (Grade 9 Section VI "Mga halimbawa:" onward through Unit VIII)
//   Row 3: ANGELICA (Grade 9 Units I through Section VI "Langkapan")
//   Row 4: KHARYLLE (Grade 10 Units I–IV)
//   Row 5: HANNAH (Grade 10 Units V–VIII)
// Frames per row (0..8):
//   0: Neutral idle | 1: Eyes closed blink | 2: Warm greeting/transition
//   3: Soft look/hand rise | 4..7: Animated speaking/explaining | 8: Calm rest smile
// ============================================================================
const SPRITE_SHEET_SRC = "assets/characters_sprite.png";
const SPRITE_COLS = 9;
const SPRITE_ROWS = 6;

const CHARACTER_PROFILES = [
  { name: "NHEL", row: 0 },
  { name: "JASMIN", row: 1 },
  { name: "LYKA", row: 2 },
  { name: "ANGELICA", row: 3 },
  { name: "KHARYLLE", row: 4 },
  { name: "HANNAH", row: 5 }
];

const SPRITE_TALK_SEQ = [4, 5, 6, 7, 5, 4, 3, 6];

const instructorAvatarState = {
  characterRow: 0,
  characterName: "NHEL",
  currentFrame: 0,
  isTalking: false,
  voiceActive: false,
  talkStep: 0,
  idleRestAlt: false,
  talkTimer: null,
  blinkTimer: null,
  transitionTimer: null
};

function romanTokenToNumber(romanStr) {
  const s = String(romanStr || "").toUpperCase().replace(/[^IVXLCDM]/g, "");
  if (!s) return 0;
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const val = map[s[i]] || 0;
    const next = map[s[i + 1]] || 0;
    total += val < next ? -val : val;
  }
  return total;
}

function getRomanUnitNumber(secIndex) {
  const sec = (currentLectureSections && currentLectureSections[secIndex]) ? currentLectureSections[secIndex] : null;
  if (sec && sec.text) {
    const m = String(sec.text).trim().match(/^([IVXLCDM]+)\./i);
    if (m) {
      const n = romanTokenToNumber(m[1]);
      if (n > 0) return n;
    }
  }
  return Math.max(1, (Number(secIndex) || 0) + 1);
}

function getAssignedCharacter(gradeName, secIndex, context = null) {
  const unitNum = getRomanUnitNumber(secIndex);
  if (gradeName === "Grade 7") return CHARACTER_PROFILES[0]; // NHEL
  if (gradeName === "Grade 8") return CHARACTER_PROFILES[1]; // JASMIN
  if (gradeName === "Grade 9") {
    if (context && typeof context.blockIdx === "number" && !isNaN(context.blockIdx)) {
      return context.blockIdx >= grade9LykaStartBlockIdx ? CHARACTER_PROFILES[2] : CHARACTER_PROFILES[3];
    }
    if (context && typeof context.clipIdx === "number" && !isNaN(context.clipIdx)) {
      return context.clipIdx >= grade9LykaStartClipIdx ? CHARACTER_PROFILES[2] : CHARACTER_PROFILES[3];
    }
    if (context && typeof context.pageIdx === "number" && !isNaN(context.pageIdx) && grade9LykaStartPageIdx >= 0) {
      return context.pageIdx >= grade9LykaStartPageIdx ? CHARACTER_PROFILES[2] : CHARACTER_PROFILES[3];
    }
    return unitNum >= 7 ? CHARACTER_PROFILES[2] : CHARACTER_PROFILES[3];
  }
  if (gradeName === "Grade 10") {
    return unitNum >= 5 ? CHARACTER_PROFILES[5] : CHARACTER_PROFILES[4]; // V-VIII: HANNAH, I-IV: KHARYLLE
  }
  return CHARACTER_PROFILES[0];
}

function setInstructorFrame(frameCol) {
  const col = Math.max(0, Math.min(SPRITE_COLS - 1, Number(frameCol) || 0));
  const row = Math.max(0, Math.min(SPRITE_ROWS - 1, instructorAvatarState.characterRow || 0));
  instructorAvatarState.currentFrame = col;

  const spriteEl = document.getElementById("instructorSprite");
  if (!spriteEl) return;

  const xPct = (col / (SPRITE_COLS - 1)) * 100;
  const yPct = (row / (SPRITE_ROWS - 1)) * 100;
  spriteEl.style.backgroundPosition = `${xPct.toFixed(4)}% ${yPct.toFixed(4)}%`;
}

function updateSpeakerCharacter(gradeName, secIndex, context = null) {
  const assigned = getAssignedCharacter(gradeName, secIndex, context);
  if (
    instructorAvatarState.characterRow === assigned.row &&
    instructorAvatarState.characterName === assigned.name
  ) {
    return;
  }
  instructorAvatarState.characterRow = assigned.row;
  instructorAvatarState.characterName = assigned.name;

  const nameEl = document.getElementById("speakerNameText");
  if (nameEl && nameEl.textContent !== assigned.name) {
    nameEl.textContent = assigned.name;
  }
  const spriteEl = document.getElementById("instructorSprite");
  if (spriteEl) {
    spriteEl.setAttribute("aria-label", `Tagapagsalita: ${assigned.name}`);
  }
  setInstructorFrame(instructorAvatarState.currentFrame);
}

function clearTransitionTimer() {
  if (instructorAvatarState.transitionTimer) {
    clearTimeout(instructorAvatarState.transitionTimer);
    instructorAvatarState.transitionTimer = null;
  }
}

function playIdleRestingFrame() {
  const idleCol = instructorAvatarState.idleRestAlt ? 8 : 0;
  setInstructorFrame(idleCol);
}

function setInstructorVoiceActive(active) {
  const next = Boolean(active);
  if (instructorAvatarState.voiceActive === next) return;
  instructorAvatarState.voiceActive = next;
  clearTransitionTimer();

  if (next) {
    // Transition briefly through greeting/look-up frames [2 -> 3] into active talking
    setInstructorFrame(2);
    instructorAvatarState.transitionTimer = setTimeout(() => {
      if (instructorAvatarState.isTalking && instructorAvatarState.voiceActive) {
        setInstructorFrame(3);
      }
    }, 95);
  } else {
    // Smooth transition down into calm idle/reading during silence pauses or breath gaps
    setInstructorFrame(3);
    instructorAvatarState.transitionTimer = setTimeout(() => {
      if (!instructorAvatarState.voiceActive || !instructorAvatarState.isTalking) {
        setInstructorFrame(2);
        instructorAvatarState.transitionTimer = setTimeout(() => {
          if (!instructorAvatarState.voiceActive || !instructorAvatarState.isTalking) {
            playIdleRestingFrame();
          }
        }, 95);
      }
    }, 95);
  }
}

function initInstructorAvatar() {
  const preload = new Image();
  preload.src = SPRITE_SHEET_SRC;

  updateSpeakerCharacter(currentGrade, activeLectureSecIndex);
  setInstructorFrame(0);

  if (instructorAvatarState.blinkTimer) {
    clearInterval(instructorAvatarState.blinkTimer);
  }
  instructorAvatarState.blinkTimer = setInterval(() => {
    if (instructorAvatarState.isTalking && instructorAvatarState.voiceActive) return;
    setInstructorFrame(1); // Eyes closed blink
    setTimeout(() => {
      if (!instructorAvatarState.isTalking || !instructorAvatarState.voiceActive) {
        instructorAvatarState.idleRestAlt = !instructorAvatarState.idleRestAlt;
        playIdleRestingFrame();
      }
    }, 160);
  }, 3200);
}

function setInstructorTalking(isTalking) {
  const talking = Boolean(isTalking);
  instructorAvatarState.isTalking = talking;
  clearTransitionTimer();

  const panel = document.getElementById("speakerStagePanel");
  const badge = document.getElementById("speakerStatusBadge");

  if (panel) panel.classList.toggle("is-talking", talking);
  if (badge) badge.textContent = talking ? "NAGSASALITA" : "HANDA";

  if (instructorAvatarState.talkTimer) {
    clearInterval(instructorAvatarState.talkTimer);
    instructorAvatarState.talkTimer = null;
  }

  if (talking) {
    instructorAvatarState.talkStep = 0;
    if (instructorAvatarState.voiceActive) {
      setInstructorFrame(2);
    } else {
      playIdleRestingFrame();
    }
    instructorAvatarState.talkTimer = setInterval(() => {
      if (!instructorAvatarState.isTalking) return;
      if (!instructorAvatarState.voiceActive) {
        return;
      }
      const frameCol = SPRITE_TALK_SEQ[instructorAvatarState.talkStep % SPRITE_TALK_SEQ.length];
      setInstructorFrame(frameCol);
      instructorAvatarState.talkStep++;
    }, 140);
  } else {
    instructorAvatarState.voiceActive = false;
    setInstructorFrame(3);
    instructorAvatarState.transitionTimer = setTimeout(() => {
      if (!instructorAvatarState.isTalking) {
        setInstructorFrame(0);
      }
    }, 110);
  }
}

// ============================================================================
// STUDENT SCORE QR RECORDING & PIN-LOCKED TEACHER MODE
// ============================================================================
const STUDENT_PROFILE_STORAGE_KEY = "sintaklat_student_profile";
const SCORES_STORAGE_KEY = "sintaklat_scores";
const TEACHER_PIN_STORAGE_KEY = "sintaklat_teacher_pin";
const DEFAULT_TEACHER_PIN = "2026";

let qrScannerStream = null;
let qrScannerRafId = null;
let qrBarcodeDetector = null;
let lastScannedQrText = "";
let lastScannedQrAt = 0;

function loadStudentProfile() {
  try {
    const raw = localStorage.getItem(STUDENT_PROFILE_STORAGE_KEY);
    if (!raw) return { name: "", section: "" };
    const parsed = JSON.parse(raw);
    return {
      name: String(parsed.name || "").trim(),
      section: String(parsed.section || "").trim()
    };
  } catch (e) {
    return { name: "", section: "" };
  }
}

function saveStudentProfile(name, section) {
  try {
    localStorage.setItem(
      STUDENT_PROFILE_STORAGE_KEY,
      JSON.stringify({ name: String(name || "").trim(), section: String(section || "").trim() })
    );
  } catch (e) {}
}

function loadAllScoreRecords() {
  try {
    const raw = localStorage.getItem(SCORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveAllScoreRecords(records) {
  try {
    localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(records));
  } catch (e) {}
}

function makeScoreRecordId(name, section, grade, score, total, timestamp) {
  const raw = `${String(name).toLowerCase()}|${String(section).toLowerCase()}|${grade}|${score}/${total}|${timestamp}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sk_${(h >>> 0).toString(36)}_${Number(timestamp).toString(36)}`;
}

function addScoreRecordIfUnique(record) {
  const list = loadAllScoreRecords();
  const normName = String(record.name || "").trim().toLowerCase();
  const normSection = String(record.section || "").trim().toLowerCase();
  const tsNum = Number(record.timestamp) || Date.now();
  const id = record.id || makeScoreRecordId(record.name, record.section, record.grade, record.score, record.total, tsNum);

  const duplicate = list.some(item => {
    if (item.id && item.id === id) return true;
    return (
      String(item.name || "").trim().toLowerCase() === normName &&
      String(item.section || "").trim().toLowerCase() === normSection &&
      String(item.grade || "") === String(record.grade || "") &&
      Number(item.score) === Number(record.score) &&
      Number(item.total) === Number(record.total) &&
      Math.abs((Number(item.timestamp) || 0) - tsNum) < 2000
    );
  });

  if (duplicate) {
    return { added: false, duplicate: true, record };
  }

  const normalized = {
    id,
    name: String(record.name || "").trim(),
    section: String(record.section || "").trim(),
    grade: String(record.grade || "").trim(),
    score: Number(record.score) || 0,
    total: Number(record.total) || 0,
    percentage: typeof record.percentage === "number"
      ? record.percentage
      : (Number(record.total) > 0 ? Math.round((Number(record.score) / Number(record.total)) * 100) : 0),
    timestamp: tsNum
  };
  list.push(normalized);
  saveAllScoreRecords(list);
  return { added: true, duplicate: false, record: normalized };
}

function getTeacherPin() {
  try {
    const saved = localStorage.getItem(TEACHER_PIN_STORAGE_KEY);
    if (saved && saved.trim().length >= 4) return saved.trim();
  } catch (e) {}
  return DEFAULT_TEACHER_PIN;
}

function setTeacherPin(newPin) {
  try {
    localStorage.setItem(TEACHER_PIN_STORAGE_KEY, String(newPin || "").trim());
  } catch (e) {}
}

function buildStudentQrPayload(record) {
  return JSON.stringify({
    n: String(record.name || "").trim(),
    s: String(record.section || "").trim(),
    g: String(record.grade || "").trim(),
    sc: Number(record.score) || 0,
    t: Number(record.total) || 0,
    ts: Number(record.timestamp) || Date.now()
  });
}

function renderQrCodeToCanvas(canvasEl, payloadString) {
  if (!canvasEl || typeof window === "undefined" || typeof window.qrcode !== "function") return;
  try {
    const utf8Binary = unescape(encodeURIComponent(String(payloadString || "")));
    const qr = window.qrcode(0, "M");
    qr.addData(utf8Binary, "Byte");
    qr.make();

    const moduleCount = qr.getModuleCount();
    const quietModules = 3;
    const sizePx = 176;
    canvasEl.width = sizePx;
    canvasEl.height = sizePx;

    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sizePx, sizePx);

    const totalModules = moduleCount + quietModules * 2;
    const cell = sizePx / totalModules;
    ctx.fillStyle = "#1e293b";
    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        if (qr.isDark(r, c)) {
          const x = Math.floor((c + quietModules) * cell);
          const y = Math.floor((r + quietModules) * cell);
          const w = Math.ceil((c + quietModules + 1) * cell) - x;
          const h = Math.ceil((r + quietModules + 1) * cell) - y;
          ctx.fillRect(x, y, w, h);
        }
      }
    }
  } catch (e) {}
}

function openStudentInfoModal() {
  const modal = document.getElementById("studentInfoModal");
  const nameInput = document.getElementById("studentNameInput");
  const secInput = document.getElementById("studentSectionInput");
  const errEl = document.getElementById("studentInfoError");
  if (!modal) return;

  const profile = loadStudentProfile();
  if (nameInput) nameInput.value = profile.name || "";
  if (secInput) secInput.value = profile.section || "";
  if (errEl) errEl.textContent = "";

  modal.classList.remove("hidden");
  if (nameInput && !nameInput.value) {
    nameInput.focus();
  } else if (secInput && !secInput.value) {
    secInput.focus();
  } else if (nameInput) {
    nameInput.focus();
  }
}

function closeStudentInfoModal() {
  const modal = document.getElementById("studentInfoModal");
  if (modal) modal.classList.add("hidden");
}

function submitStudentQuizInfo(event) {
  if (event) event.preventDefault();
  const nameInput = document.getElementById("studentNameInput");
  const secInput = document.getElementById("studentSectionInput");
  const errEl = document.getElementById("studentInfoError");

  const name = nameInput ? nameInput.value.trim() : "";
  const section = secInput ? secInput.value.trim() : "";

  if (!name || !section) {
    if (errEl) errEl.textContent = "Pakilagay ang iyong Buong Pangalan at Seksyon bago magpatuloy.";
    return;
  }

  const gradeObj = modulesData[currentGrade];
  const quizSections = (gradeObj && Array.isArray(gradeObj.quizSections)) ? gradeObj.quizSections : [];
  if (quizSections.length === 0) {
    closeStudentInfoModal();
    return;
  }

  saveStudentProfile(name, section);

  const state = getGradeQuizState(currentGrade);
  const results = computeQuizResults(quizSections, state.selections);
  const ts = Date.now();
  const gradeLabel = formatGradeLabel(currentGrade);
  const record = {
    id: makeScoreRecordId(name, section, gradeLabel, results.totalCorrect, results.totalItems, ts),
    name,
    section,
    grade: gradeLabel,
    score: results.totalCorrect,
    total: results.totalItems,
    percentage: results.pct,
    timestamp: ts
  };

  addScoreRecordIfUnique(record);
  state.finished = true;
  state.resultRecord = record;
  saveGradeQuizState(currentGrade, state);

  closeStudentInfoModal();
  loadExercises();
  playQuizFeedbackChime(results.pct >= 75);
  scrollToQuizSummary();
}

function openTeacherPinModal() {
  const modal = document.getElementById("teacherPinModal");
  const pinInput = document.getElementById("teacherPinInput");
  const errEl = document.getElementById("teacherPinError");
  if (!modal) return;
  if (pinInput) pinInput.value = "";
  if (errEl) errEl.textContent = "";
  modal.classList.remove("hidden");
  if (pinInput) pinInput.focus();
}

function closeTeacherPinModal() {
  const modal = document.getElementById("teacherPinModal");
  if (modal) modal.classList.add("hidden");
}

function submitTeacherPin(event) {
  if (event) event.preventDefault();
  const pinInput = document.getElementById("teacherPinInput");
  const errEl = document.getElementById("teacherPinError");
  const entered = pinInput ? pinInput.value.trim() : "";
  if (entered !== getTeacherPin()) {
    if (errEl) errEl.textContent = "Maling PIN. Pakisubukan muli.";
    if (pinInput) {
      pinInput.focus();
      pinInput.select();
    }
    return;
  }
  closeTeacherPinModal();
  openTeacherView();
}

function openTeacherView() {
  pauseVoice();
  stopQuizFeedbackVoice();
  hideQuizFeedbackToast();
  closeQrScannerModal();

  const dash = document.getElementById("dashboardView");
  const mod = document.getElementById("moduleView");
  const aboutView = document.getElementById("aboutView");
  const teacherView = document.getElementById("teacherView");
  if (dash) dash.classList.add("hidden");
  if (mod) mod.classList.add("hidden");
  if (aboutView) aboutView.classList.add("hidden");
  if (teacherView) teacherView.classList.remove("hidden");

  const navAboutBtn = document.getElementById("navAboutBtn");
  if (navAboutBtn) {
    navAboutBtn.classList.remove("is-active");
    navAboutBtn.removeAttribute("aria-current");
  }
  const teacherBtn = document.getElementById("teacherModeBtn");
  if (teacherBtn) teacherBtn.classList.add("is-active");

  toggleChangePinPanel(false);
  populateTeacherSectionFilter();
  renderTeacherDashboard();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function formatScoreTimestamp(ts) {
  try {
    return new Date(Number(ts) || Date.now()).toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (e) {
    return new Date(Number(ts) || Date.now()).toISOString();
  }
}

function populateTeacherSectionFilter() {
  const secSelect = document.getElementById("teacherSectionFilter");
  if (!secSelect) return;
  const previous = secSelect.value || "ALL";
  const gradeSelect = document.getElementById("teacherGradeFilter");
  const gradeFilter = gradeSelect ? gradeSelect.value : "ALL";
  const records = loadAllScoreRecords();

  const sectionsMap = new Map();
  records.forEach(r => {
    if (gradeFilter !== "ALL" && r.grade !== gradeFilter) return;
    const raw = String(r.section || "").trim();
    if (!raw) return;
    const key = raw.toLowerCase();
    if (!sectionsMap.has(key)) sectionsMap.set(key, raw);
  });

  secSelect.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "ALL";
  allOpt.textContent = "Lahat ng Seksyon";
  secSelect.appendChild(allOpt);

  Array.from(sectionsMap.values())
    .sort((a, b) => a.localeCompare(b))
    .forEach(secName => {
      const opt = document.createElement("option");
      opt.value = secName;
      opt.textContent = secName;
      secSelect.appendChild(opt);
    });

  if (Array.from(secSelect.options).some(o => o.value === previous)) {
    secSelect.value = previous;
  } else {
    secSelect.value = "ALL";
  }
}

function getFilteredTeacherScores() {
  const gradeEl = document.getElementById("teacherGradeFilter");
  const secEl = document.getElementById("teacherSectionFilter");
  const searchEl = document.getElementById("teacherSearchInput");

  const gradeFilter = gradeEl ? gradeEl.value : "ALL";
  const secFilter = secEl ? secEl.value : "ALL";
  const query = searchEl ? searchEl.value.trim().toLowerCase() : "";

  return loadAllScoreRecords()
    .filter(r => {
      if (gradeFilter !== "ALL" && r.grade !== gradeFilter) return false;
      if (secFilter !== "ALL" && String(r.section || "").trim().toLowerCase() !== secFilter.toLowerCase()) return false;
      if (query) {
        const hay = `${r.name || ""} ${r.section || ""} ${r.grade || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
}

function renderTeacherDashboard() {
  const rows = getFilteredTeacherScores();
  const tbody = document.getElementById("teacherScoreTableBody");
  const emptyEl = document.getElementById("teacherEmptyState");
  const statTotal = document.getElementById("teacherStatTotal");
  const statAvg = document.getElementById("teacherStatAvg");
  const statHigh = document.getElementById("teacherStatHigh");

  if (statTotal) statTotal.textContent = String(rows.length);
  if (statAvg) {
    const avg = rows.length > 0
      ? Math.round(rows.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0) / rows.length)
      : 0;
    statAvg.textContent = `${avg}%`;
  }
  if (statHigh) {
    if (rows.length > 0) {
      let best = rows[0];
      rows.forEach(r => {
        if ((Number(r.percentage) || 0) > (Number(best.percentage) || 0)) best = r;
      });
      statHigh.textContent = `${best.score} / ${best.total}`;
    } else {
      statHigh.textContent = "0 / 0";
    }
  }

  if (!tbody) return;
  tbody.innerHTML = "";

  if (rows.length === 0) {
    if (emptyEl) emptyEl.classList.remove("hidden");
    return;
  }
  if (emptyEl) emptyEl.classList.add("hidden");

  rows.forEach((r, idx) => {
    const tr = document.createElement("tr");

    const tdNum = document.createElement("td");
    tdNum.textContent = String(idx + 1);

    const tdName = document.createElement("td");
    tdName.textContent = r.name || "-";

    const tdSec = document.createElement("td");
    tdSec.textContent = r.section || "-";

    const tdGrade = document.createElement("td");
    const gradeBadge = document.createElement("span");
    gradeBadge.className = "teacher-grade-badge";
    gradeBadge.textContent = r.grade || "-";
    tdGrade.appendChild(gradeBadge);

    const tdScore = document.createElement("td");
    tdScore.textContent = `${r.score} / ${r.total}`;

    const tdPct = document.createElement("td");
    const pctBadge = document.createElement("span");
    pctBadge.className = `teacher-pct-badge ${(Number(r.percentage) || 0) >= 75 ? "is-pass" : "is-retry"}`;
    pctBadge.textContent = `${r.percentage}%`;
    tdPct.appendChild(pctBadge);

    const tdDate = document.createElement("td");
    tdDate.textContent = formatScoreTimestamp(r.timestamp);

    tr.appendChild(tdNum);
    tr.appendChild(tdName);
    tr.appendChild(tdSec);
    tr.appendChild(tdGrade);
    tr.appendChild(tdScore);
    tr.appendChild(tdPct);
    tr.appendChild(tdDate);
    tbody.appendChild(tr);
  });
}

function escapeCsvCell(val) {
  const s = String(val === undefined || val === null ? "" : val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildTeacherCsvString(records, gradeFilter = "ALL") {
  const header = ["Buong Pangalan", "Seksyon", "Baitang", "Iskor", "Kabuuan", "Porsiyento", "Petsa at Oras"];
  const lines = [header.map(escapeCsvCell).join(",")];
  records.forEach(r => {
    lines.push([
      r.name,
      r.section,
      r.grade,
      r.score,
      r.total,
      `${r.percentage}%`,
      formatScoreTimestamp(r.timestamp)
    ].map(escapeCsvCell).join(","));
  });
  const suffix = gradeFilter === "ALL" ? "Lahat" : gradeFilter.replace(/\s+/g, "");
  return {
    filename: `SintAklat_Scores_${suffix}.csv`,
    content: "\uFEFF" + lines.join("\r\n")
  };
}

function exportTeacherScoresCsv() {
  const rows = getFilteredTeacherScores();
  if (rows.length === 0) {
    showQuizFeedbackToast("Walang talang ma-eexport sa napiling salaan.", "incorrect", 0);
    return;
  }
  const gradeEl = document.getElementById("teacherGradeFilter");
  const gradeFilter = gradeEl ? gradeEl.value : "ALL";
  const csv = buildTeacherCsvString(rows, gradeFilter);

  const blob = new Blob([csv.content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = csv.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showQuizFeedbackToast(`Na-export ang ${rows.length} tala sa ${csv.filename}`, "correct", 0);
}

function toggleChangePinPanel(forceShow = null) {
  const panel = document.getElementById("changePinPanel");
  if (!panel) return;
  const shouldShow = forceShow === null ? panel.classList.contains("hidden") : Boolean(forceShow);
  panel.classList.toggle("hidden", !shouldShow);
  const msgEl = document.getElementById("changePinMsg");
  if (msgEl) {
    msgEl.textContent = "";
    msgEl.classList.remove("is-error", "is-success");
  }
  if (shouldShow) {
    ["currentPinInput", "newPinInput", "confirmPinInput"].forEach(id => {
      const inp = document.getElementById(id);
      if (inp) inp.value = "";
    });
    const curInp = document.getElementById("currentPinInput");
    if (curInp) curInp.focus();
  }
}

function submitChangeTeacherPin(event) {
  if (event) event.preventDefault();
  const curVal = (document.getElementById("currentPinInput")?.value || "").trim();
  const newVal = (document.getElementById("newPinInput")?.value || "").trim();
  const confVal = (document.getElementById("confirmPinInput")?.value || "").trim();
  const msgEl = document.getElementById("changePinMsg");

  const setMsg = (txt, ok) => {
    if (!msgEl) return;
    msgEl.textContent = txt;
    msgEl.classList.toggle("is-success", Boolean(ok));
    msgEl.classList.toggle("is-error", !ok);
  };

  if (curVal !== getTeacherPin()) {
    setMsg("Mali ang kasalukuyang PIN.", false);
    return;
  }
  if (newVal.length < 4 || newVal.length > 8) {
    setMsg("Ang bagong PIN ay dapat may 4 hanggang 8 karakter.", false);
    return;
  }
  if (newVal !== confVal) {
    setMsg("Hindi tugma ang inulit na bagong PIN.", false);
    return;
  }

  setTeacherPin(newVal);
  setMsg("Matagumpay na napalitan ang PIN!", true);
  showQuizFeedbackToast("Napalitan na ang Teacher PIN.", "correct", 0);
  setTimeout(() => toggleChangePinPanel(false), 900);
}

function openClearScoresModal() {
  const modal = document.getElementById("clearScoresModal");
  const promptEl = document.getElementById("clearScoresPrompt");
  const step1 = document.getElementById("clearStep1Btn");
  const step2 = document.getElementById("clearStep2Btn");
  if (!modal) return;
  if (promptEl) promptEl.textContent = "Sigurado ka bang nais mong burahin ang lahat ng nakatalang iskor?";
  if (step1) step1.classList.remove("hidden");
  if (step2) step2.classList.add("hidden");
  modal.classList.remove("hidden");
}

function advanceClearScoresConfirm() {
  const promptEl = document.getElementById("clearScoresPrompt");
  const step1 = document.getElementById("clearStep1Btn");
  const step2 = document.getElementById("clearStep2Btn");
  if (promptEl) promptEl.textContent = "Huling Kumpirmasyon: Mabubura nang permanente ang lahat ng iskor sa device na ito.";
  if (step1) step1.classList.add("hidden");
  if (step2) step2.classList.remove("hidden");
}

function closeClearScoresModal() {
  const modal = document.getElementById("clearScoresModal");
  if (modal) modal.classList.add("hidden");
}

function confirmClearAllScores() {
  saveAllScoreRecords([]);
  closeClearScoresModal();
  populateTeacherSectionFilter();
  renderTeacherDashboard();
  showQuizFeedbackToast("Nabura na ang lahat ng tala.", "correct", 0);
}

function parseScannedStudentQr(rawText) {
  try {
    const obj = JSON.parse(String(rawText || "").trim());
    if (!obj || typeof obj !== "object") return null;
    const name = String(obj.n || obj.name || "").trim();
    const section = String(obj.s || obj.section || "").trim();
    const grade = String(obj.g || obj.grade || "").trim();
    const score = Number(obj.sc !== undefined ? obj.sc : obj.score);
    const total = Number(obj.t !== undefined ? obj.t : obj.total);
    const ts = Number(obj.ts !== undefined ? obj.ts : obj.timestamp) || Date.now();
    if (!name || !section || !grade || isNaN(score) || isNaN(total) || total <= 0) {
      return null;
    }
    return {
      id: makeScoreRecordId(name, section, grade, score, total, ts),
      name,
      section,
      grade,
      score,
      total,
      percentage: Math.round((score / total) * 100),
      timestamp: ts
    };
  } catch (e) {
    return null;
  }
}

function handleDecodedQrPayload(rawText) {
  const now = Date.now();
  if (rawText === lastScannedQrText && now - lastScannedQrAt < 1800) {
    return false;
  }
  const parsed = parseScannedStudentQr(rawText);
  if (!parsed) return false;

  lastScannedQrText = rawText;
  lastScannedQrAt = now;

  const statusEl = document.getElementById("qrScannerStatus");
  const outcome = addScoreRecordIfUnique(parsed);
  if (outcome.added) {
    populateTeacherSectionFilter();
    renderTeacherDashboard();
    if (statusEl) statusEl.textContent = `Naitala: ${parsed.name} (${parsed.score}/${parsed.total})`;
    showQuizFeedbackToast(`Naitala ang iskor ni ${parsed.name} (${parsed.score}/${parsed.total})`, "correct", 0);
  } else {
    if (statusEl) statusEl.textContent = `Naitala na dati ang QR ni ${parsed.name}.`;
    showQuizFeedbackToast(`Naitala na ang QR ni ${parsed.name} dati.`, "streak", 0);
  }
  return true;
}

async function openQrScannerModal() {
  const modal = document.getElementById("teacherQrScannerModal");
  const videoEl = document.getElementById("qrScannerVideo");
  const statusEl = document.getElementById("qrScannerStatus");
  if (!modal || !videoEl) return;

  modal.classList.remove("hidden");
  lastScannedQrText = "";
  lastScannedQrAt = 0;

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    if (statusEl) statusEl.textContent = "Hindi sinusuportahan ang kamera sa browser o device na ito.";
    return;
  }

  if (statusEl) statusEl.textContent = "Binubuksan ang kamera...";

  try {
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
    } catch (primaryErr) {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    qrScannerStream = stream;
    videoEl.srcObject = stream;
    await videoEl.play();
    if (statusEl) statusEl.textContent = "Itutok ang kamera sa QR code ng mag-aaral...";

    if (!qrBarcodeDetector && typeof window.BarcodeDetector === "function") {
      try {
        qrBarcodeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch (e) {
        qrBarcodeDetector = null;
      }
    }

    const canvasEl = document.getElementById("qrScannerCanvas");
    const canvasCtx = canvasEl ? canvasEl.getContext("2d", { willReadFrequently: true }) : null;

    const scanFrame = async () => {
      if (!qrScannerStream) return;
      if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
        try {
          if (qrBarcodeDetector) {
            const barcodes = await qrBarcodeDetector.detect(videoEl);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              handleDecodedQrPayload(barcodes[0].rawValue);
            }
          } else if (canvasEl && canvasCtx && typeof window.jsQR === "function") {
            const targetW = Math.min(640, videoEl.videoWidth);
            const scale = targetW / videoEl.videoWidth;
            const targetH = Math.max(1, Math.round(videoEl.videoHeight * scale));
            canvasEl.width = targetW;
            canvasEl.height = targetH;
            canvasCtx.drawImage(videoEl, 0, 0, targetW, targetH);
            const imgData = canvasCtx.getImageData(0, 0, targetW, targetH);
            const decoded = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" });
            if (decoded && decoded.data) {
              handleDecodedQrPayload(decoded.data);
            }
          }
        } catch (e) {}
      }
      if (qrScannerStream && typeof requestAnimationFrame === "function") {
        qrScannerRafId = requestAnimationFrame(scanFrame);
      }
    };

    if (typeof requestAnimationFrame === "function") {
      qrScannerRafId = requestAnimationFrame(scanFrame);
    }
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = "Hindi mabuksan ang kamera. Pakisuri ang pahintulot sa kamera ng device.";
    }
  }
}

function closeQrScannerModal() {
  if (qrScannerRafId !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(qrScannerRafId);
    qrScannerRafId = null;
  }
  if (qrScannerStream) {
    try {
      qrScannerStream.getTracks().forEach(track => track.stop());
    } catch (e) {}
    qrScannerStream = null;
  }
  const videoEl = document.getElementById("qrScannerVideo");
  if (videoEl) {
    try {
      videoEl.pause();
      videoEl.srcObject = null;
    } catch (e) {}
  }
  const modal = document.getElementById("teacherQrScannerModal");
  if (modal) modal.classList.add("hidden");
}

function initTeacherModeControls() {
  const gradeEl = document.getElementById("teacherGradeFilter");
  const secEl = document.getElementById("teacherSectionFilter");
  const searchEl = document.getElementById("teacherSearchInput");

  if (gradeEl) {
    gradeEl.addEventListener("change", () => {
      populateTeacherSectionFilter();
      renderTeacherDashboard();
    });
  }
  if (secEl) {
    secEl.addEventListener("change", () => renderTeacherDashboard());
  }
  if (searchEl) {
    searchEl.addEventListener("input", () => renderTeacherDashboard());
  }

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    closeStudentInfoModal();
    closeTeacherPinModal();
    closeQrScannerModal();
    closeClearScoresModal();
  });
}
