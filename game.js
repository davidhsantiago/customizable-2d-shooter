"use strict";
const $ = (id) => document.getElementById(id);
const canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const presets = {
  easy: {
    radius: 39,
    speed: 45,
    count: 3,
    life: 5,
    desc: "Large, slow-moving targets · relaxed pace.",
  },
  standard: {
    radius: 30,
    speed: 105,
    count: 4,
    life: 3.8,
    desc: "Moving targets · balanced speed and size.",
  },
  hard: {
    radius: 23,
    speed: 175,
    count: 5,
    life: 2.7,
    desc: "Small, quick targets · high-speed challenge.",
  },
};
let difficulty = "standard",
  duration = 30,
  phase = "idle",
  remaining = 30;
let score = 0,
  shots = 0,
  hits = 0,
  streak = 0,
  bestStreak = 0,
  targets = [],
  particles = [],
  popups = [];
let W = 800,
  H = 460,
  dpr = 1,
  last = performance.now(),
  aim = null,
  lastShot = null;
const assetKeys = ["target", "background", "crosshair", "shot", "hit"];
const assets = {},
  assetUrls = {},
  assetTokens = {};
const fileDefaults = {
  target: "Default arcade target",
  background: "Default grid arena",
  crosshair: "Default crosshair",
  shot: "Silent",
  hit: "Silent",
};
const bundleConfigCandidates = [
  "config.json",
  "assets/config.json",
  "config.js",
  "assets/config.js",
];
function bestKey() {
  return "target-circuit-best-" + difficulty + "-" + duration;
}
function getBest() {
  try {
    return Math.max(0, Number(localStorage.getItem(bestKey())) || 0);
  } catch {
    return 0;
  }
}
function saveBest() {
  try {
    localStorage.setItem(bestKey(), String(Math.max(score, getBest())));
  } catch {}
}
function fmt(n) {
  return String(n).padStart(4, "0");
}
function accuracy() {
  return shots ? Math.round((hits / shots) * 100) + "%" : "—";
}
function updateHUD() {
  $("score").textContent = fmt(score);
  $("time").innerHTML = remaining.toFixed(1) + "<span>s</span>";
  $("accuracy").textContent = accuracy();
  $("streak").innerHTML = streak + "<span>×</span>";
  $("hits").textContent = hits;
  $("shots").textContent = shots;
  $("misses").textContent = shots - hits;
  $("bestStreak").textContent = bestStreak;
  $("best").textContent = fmt(getBest());
  $("bestMode").textContent =
    difficulty[0].toUpperCase() +
    difficulty.slice(1) +
    " · " +
    duration +
    " seconds";
  $("modeTag").textContent = difficulty.toUpperCase();
}
function updateButtons() {
  const active = phase === "playing" || phase === "paused";
  document
    .querySelectorAll(".options button")
    .forEach((b) => (b.disabled = active));
  $("pauseBtn").disabled = !active;
  $("pauseBtn").textContent = phase === "paused" ? "Resume" : "Pause";
  $("restartBtn").disabled = phase === "idle";
  const label = {
    idle: "STANDBY",
    playing: "IN PROGRESS",
    paused: "PAUSED",
    finished: "ROUND COMPLETE",
  }[phase];
  $("status").innerHTML =
    '<span class="dot ' +
    (phase === "playing" ? "" : "idle") +
    '"></span> ' +
    label;
}
function overlay(kicker, title, text, button, showResults = false) {
  $("overlay").hidden = false;
  $("overlayKicker").textContent = kicker;
  $("overlayTitle").textContent = title;
  $("overlayText").textContent = text;
  $("mainBtn").textContent = button + " ↵";
  $("results").hidden = !showResults;
}
function start() {
  score = shots = hits = streak = bestStreak = 0;
  remaining = duration;
  targets = [];
  particles = [];
  popups = [];
  lastShot = null;
  phase = "playing";
  last = performance.now();
  for (let i = 0; i < presets[difficulty].count; i++) spawn();
  $("overlay").hidden = true;
  updateButtons();
  updateHUD();
  canvas.focus({ preventScroll: true });
}
function finish() {
  phase = "finished";
  saveBest();
  updateHUD();
  updateButtons();
  $("resultHits").textContent = hits;
  $("resultAccuracy").textContent = shots ? accuracy() : "0%";
  $("resultStreak").textContent = bestStreak;
  overlay(
    "ROUND COMPLETE",
    fmt(score) + " pts",
    "Your round is complete. Try again to beat your best score.",
    "Play again",
    true,
  );
}
function pause() {
  if (phase === "playing") {
    phase = "paused";
    overlay(
      "ROUND PAUSED",
      "Take a breath.",
      "Your score and remaining time are saved until you resume.",
      "Resume round",
    );
  } else if (phase === "paused") {
    phase = "playing";
    last = performance.now();
    $("overlay").hidden = true;
    canvas.focus({ preventScroll: true });
  }
  updateButtons();
}
$("mainBtn").onclick = () => (phase === "paused" ? pause() : start());
$("pauseBtn").onclick = pause;
$("restartBtn").onclick = start;
for (const [id, setter] of [
  ["difficulty", (v) => (difficulty = v)],
  ["duration", (v) => (duration = Number(v))],
]) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || phase === "playing" || phase === "paused") return;
    setter(b.dataset.value);
    $(id)
      .querySelectorAll("button")
      .forEach((el) => el.classList.toggle("selected", el === b));
    $("difficultyDesc").textContent = presets[difficulty].desc;
    phase = "idle";
    score = shots = hits = streak = bestStreak = 0;
    remaining = duration;
    targets = [];
    particles = [];
    popups = [];
    updateHUD();
    updateButtons();
    overlay(
      "READY TO PLAY",
      "Lock on.",
      "Hit as many targets as you can before the clock runs out. Aim for the center to earn bonus points.",
      "Start round",
    );
  });
}
window.addEventListener("keydown", (e) => {
  if ($("assetDialog").open || e.repeat) return;
  if (e.key === "Escape" && (phase === "playing" || phase === "paused")) {
    e.preventDefault();
    pause();
  } else if (
    e.key === "Enter" &&
    !e.target.closest("button,a,input") &&
    phase !== "playing"
  ) {
    e.preventDefault();
    phase === "paused" ? pause() : start();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "playing") pause();
});
function resize() {
  const box = canvas.getBoundingClientRect();
  const oldW = W,
    oldH = H;
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const t of targets) {
    t.x = (t.x / oldW) * W;
    t.y = (t.y / oldH) * H;
    clampTarget(t);
  }
}
new ResizeObserver(resize).observe(canvas);
resize();
function rand(a, b) {
  return a + Math.random() * (b - a);
}
function bounds(r) {
  return {
    l: r + 12,
    r: Math.max(r + 12, W - r - 12),
    t: r + 46,
    b: Math.max(r + 46, H - r - 38),
  };
}
function clampTarget(t) {
  const b = bounds(t.r);
  t.x = Math.max(b.l, Math.min(b.r, t.x));
  t.y = Math.max(b.t, Math.min(b.b, t.y));
}
function spawn() {
  const p = presets[difficulty],
    r = Math.min(p.radius, W / 8, H / 8) * rand(0.91, 1.08),
    b = bounds(r);
  let x, y;
  for (let i = 0; i < 35; i++) {
    x = rand(b.l, b.r);
    y = rand(b.t, b.b);
    if (targets.every((t) => Math.hypot(t.x - x, t.y - y) > t.r + r + 9)) break;
  }
  const a = rand(0, Math.PI * 2),
    speed = p.speed * rand(0.75, 1.2);
  targets.push({
    x,
    y,
    r,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    age: 0,
    life: p.life * rand(0.9, 1.25),
  });
}
function move(dt) {
  remaining = Math.max(0, remaining - dt);
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    t.age += dt;
    if (t.age >= t.life) {
      targets.splice(i, 1);
      spawn();
      continue;
    }
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    const b = bounds(t.r);
    if (t.x < b.l || t.x > b.r) t.vx = -t.vx;
    if (t.y < b.t || t.y > b.b) t.vy = -t.vy;
    clampTarget(t);
  }
  for (let i = 0; i < targets.length; i++)
    for (let j = i + 1; j < targets.length; j++) {
      const a = targets[i],
        b = targets[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy),
        min = a.r + b.r + 4;
      if (d > 0 && d < min) {
        const nx = dx / d,
          ny = dy / d,
          overlap = (min - d) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          a.vx -= rel * nx;
          a.vy -= rel * ny;
          b.vx += rel * nx;
          b.vy += rel * ny;
        }
        clampTarget(a);
        clampTarget(b);
      }
    }
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const p of popups) {
    p.y -= 40 * dt;
    p.life -= dt;
  }
  popups = popups.filter((p) => p.life > 0);
  if (lastShot) {
    lastShot.life -= dt;
    if (lastShot.life <= 0) lastShot = null;
  }
  if (remaining <= 0) {
    finish();
  } else updateHUD();
}
function playSound(key) {
  const a = assets[key];
  if (a instanceof HTMLAudioElement) {
    const clone = a.cloneNode();
    clone.volume = 0.45;
    clone.play().catch(() => {});
  }
}
function shoot(x, y) {
  if (phase !== "playing") return;
  shots++;
  playSound("shot");
  lastShot = { x, y, life: 0.17, hit: false };
  let index = -1;
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    if (Math.hypot(t.x - x, t.y - y) <= t.r) {
      index = i;
      break;
    }
  }
  if (index < 0) {
    streak = 0;
    popups.push({ x, y, text: "MISS", color: "#ff8d8d", life: 0.55 });
    updateHUD();
    return;
  }
  const t = targets[index],
    bull = Math.hypot(t.x - x, t.y - y) <= t.r * 0.3;
  hits++;
  streak++;
  bestStreak = Math.max(streak, bestStreak);
  const points =
    (bull ? 150 : 100) + Math.min(5, Math.floor((streak - 1) / 3)) * 20;
  score += points;
  lastShot.hit = true;
  playSound("hit");
  const color = bull ? "#ffbd75" : "#b9fa79";
  for (let i = 0; i < 14; i++) {
    const angle = rand(0, Math.PI * 2),
      v = rand(45, 180);
    particles.push({
      x: t.x,
      y: t.y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: rand(0.16, 0.45),
      color,
    });
  }
  popups.push({
    x: t.x,
    y: t.y - t.r * 0.4,
    text: "+" + points,
    color,
    life: 0.65,
  });
  targets.splice(index, 1);
  spawn();
  updateHUD();
}
function pointer(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
canvas.addEventListener("pointermove", (e) => {
  aim = pointer(e);
});
canvas.addEventListener("pointerleave", () => {
  aim = null;
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  const p = pointer(e);
  aim = p;
  shoot(p.x, p.y);
  if (e.pointerType === "touch") aim = null;
});
function circle(x, y, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function cover(img) {
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  ctx.drawImage(
    img,
    (W - img.naturalWidth * s) / 2,
    (H - img.naturalHeight * s) / 2,
    img.naturalWidth * s,
    img.naturalHeight * s,
  );
}
function background() {
  ctx.fillStyle = "#101b1c";
  ctx.fillRect(0, 0, W, H);
  const bg = assets.background;
  if (bg instanceof HTMLImageElement && bg.complete && bg.naturalWidth) {
    cover(bg);
    ctx.fillStyle = "#09120e28";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const g = ctx.createRadialGradient(
    W * 0.5,
    H * 0.45,
    0,
    W * 0.5,
    H * 0.45,
    Math.max(W, H) * 0.65,
  );
  g.addColorStop(0, "#263d34");
  g.addColorStop(1, "#0b1518");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#65877b15";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = (W % 34) / 2; x < W; x += 34) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = (H % 34) / 2; y < H; y += 34) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "#66897840";
  ctx.setLineDash([6, 8]);
  ctx.strokeRect(17, 17, W - 34, H - 34);
  ctx.setLineDash([]);
  for (const [x, y, sx, sy] of [
    [17, 17, 1, 1],
    [W - 17, 17, -1, 1],
    [17, H - 17, 1, -1],
    [W - 17, H - 17, -1, -1],
  ]) {
    ctx.strokeStyle = "#9dcc8b90";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + sy * 18);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * 18, y);
    ctx.stroke();
  }
}
function drawTarget(t, decorative = false) {
  const { x, y, r } = t;
  ctx.save();
  ctx.globalAlpha = decorative ? 0.34 : Math.min(1, 0.4 + t.age * 8);
  const img = assets.target;
  if (img instanceof HTMLImageElement && img.complete && img.naturalWidth) {
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  } else {
    ctx.shadowColor = "#b9fa794f";
    ctx.shadowBlur = 15;
    circle(x, y, r, "#182c24", "#a8e78a", 2);
    ctx.shadowBlur = 0;
    circle(x, y, r * 0.79, null, "#6f9f68", 1);
    circle(x, y, r * 0.58, "#263d28", "#a8e78a", 1.5);
    circle(x, y, r * 0.3, "#ffbd75", "#ffe0a6", 1.3);
    circle(x, y, r * 0.09, "#fff0c8");
    ctx.strokeStyle = "#b9fa79";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      let a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
      ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
      ctx.stroke();
    }
  }
  if (!decorative) {
    ctx.beginPath();
    ctx.arc(
      x,
      y,
      r + 11,
      -Math.PI / 2,
      -Math.PI / 2 + 2 * Math.PI * Math.max(0, 1 - t.age / t.life),
    );
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#b9fa79a0";
    ctx.stroke();
  }
  ctx.restore();
}
function draw() {
  background();
  if (phase === "idle") {
    for (const [x, y, r] of [
      [0.18, 0.27, 34],
      [0.78, 0.23, 28],
      [0.15, 0.77, 24],
      [0.85, 0.73, 40],
      [0.55, 0.8, 23],
    ])
      drawTarget({ x: x * W, y: y * H, r }, true);
  } else for (const t of targets) drawTarget(t);
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 5);
    circle(p.x, p.y, 2.1, p.color);
  }
  ctx.globalAlpha = 1;
  for (const p of popups) {
    ctx.globalAlpha = Math.min(1, p.life * 4);
    ctx.fillStyle = p.color;
    ctx.font = "bold 17px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(p.text, Math.max(36, Math.min(W - 36, p.x)), p.y);
  }
  ctx.globalAlpha = 1;
  if (lastShot) {
    ctx.globalAlpha = lastShot.life / 0.17;
    circle(
      lastShot.x,
      lastShot.y,
      10 + (1 - lastShot.life / 0.17) * 16,
      null,
      lastShot.hit ? "#b9fa79" : "#ff8d8d",
      2,
    );
    ctx.globalAlpha = 1;
  }
  if (aim && phase === "playing") {
    const { x, y } = aim,
      img = assets.crosshair;
    if (img instanceof HTMLImageElement && img.complete && img.naturalWidth)
      ctx.drawImage(img, x - 20, y - 20, 40, 40);
    else {
      circle(x, y, 11, null, "#e4ffca", 1.2);
      circle(x, y, 2, "#e4ffca");
      ctx.strokeStyle = "#e4ffca";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 17, y);
      ctx.lineTo(x - 7, y);
      ctx.moveTo(x + 7, y);
      ctx.lineTo(x + 17, y);
      ctx.moveTo(x, y - 17);
      ctx.lineTo(x, y - 7);
      ctx.moveTo(x, y + 7);
      ctx.lineTo(x, y + 17);
      ctx.stroke();
    }
  }
}
function frame(now) {
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  if (phase === "playing") {
    // Clock uses real elapsed time; physics caps catch-up after a brief stall.
    if (dt > 0.1) {
      remaining = Math.max(0, remaining - (dt - 0.1));
    }
    move(Math.min(0.1, dt));
  }
  draw();
  requestAnimationFrame(frame);
}
async function loadAsset(key, path, name, options = {}) {
  const suppressError = options.suppressError === true;
  const token = (assetTokens[key] || 0) + 1;
  assetTokens[key] = token;
  const old = assetUrls[key];
  assetUrls[key] = null;
  if (old) URL.revokeObjectURL(old);
  if (!path) {
    delete assets[key];
    $(key + "Name").textContent = fileDefaults[key];
    return true;
  }
  try {
    let item;
    if (key === "shot" || key === "hit") {
      item = new Audio();
      item.preload = "auto";
      await new Promise((ok, no) => {
        item.addEventListener("canplay", ok, { once: true });
        item.addEventListener("error", no, { once: true });
        item.src = path;
        item.load();
      });
    } else {
      item = new Image();
      await new Promise((ok, no) => {
        item.onload = ok;
        item.onerror = no;
        item.src = path;
      });
    }
    if (assetTokens[key] !== token) {
      if (path.startsWith("blob:")) URL.revokeObjectURL(path);
      return false;
    }
    assets[key] = item;
    if (path.startsWith("blob:")) assetUrls[key] = path;
    $(key + "Name").textContent = name;
    return true;
  } catch {
    if (path.startsWith("blob:")) URL.revokeObjectURL(path);
    if (assetTokens[key] === token) {
      if (!suppressError) {
        $("assetError").textContent =
          "Could not load " + key + ". Please try a supported file.";
      }
      delete assets[key];
      $(key + "Name").textContent = fileDefaults[key];
    }
    return false;
  }
}
function setBundleStatus(text) {
  $("bundleStatus").textContent = text;
}
function zipPathVariants(path) {
  const clean = String(path || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^(\.\/)+/, "")
    .replace(/^\/+/, "");
  if (!clean) return [];
  return [clean, clean.toLowerCase(), "assets/" + clean, ("assets/" + clean).toLowerCase()];
}
function findZipEntry(zip, path) {
  const files = Object.values(zip.files).filter((entry) => !entry.dir);
  const byName = new Map(
    files.map((entry) => [entry.name.replace(/\\/g, "/").toLowerCase(), entry]),
  );
  for (const candidate of zipPathVariants(path)) {
    const entry = byName.get(candidate.toLowerCase());
    if (entry) return entry;
  }
  return null;
}
function resolveZipPath(baseDir, relativePath) {
  const segments = [];
  const raw = (baseDir ? baseDir + "/" : "") + String(relativePath || "");
  for (const part of raw.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      segments.pop();
      continue;
    }
    segments.push(part);
  }
  return segments.join("/");
}
function pickAssetConfig(parsed) {
  if (parsed && typeof parsed.GAME_ASSETS === "object") return parsed.GAME_ASSETS;
  if (parsed && typeof parsed.assets === "object") return parsed.assets;
  return parsed;
}
async function parseConfigEntry(entry) {
  const text = await entry.async("text");
  if (entry.name.toLowerCase().endsWith(".json")) {
    const parsed = pickAssetConfig(JSON.parse(text));
    if (!parsed || typeof parsed !== "object") {
      throw new Error("config.json must contain an object.");
    }
    return parsed;
  }
  const assetConfig = {};
  for (const key of assetKeys) {
    const match = text.match(
      new RegExp(
        "(?:[\"'])?" +
          key +
          "(?:[\"'])?\\s*:\\s*([\"'])(.*?)\\1",
        "i",
      ),
    );
    if (match) assetConfig[key] = match[2];
  }
  return assetConfig;
}
async function parseBundleConfig(zip) {
  const files = Object.values(zip.files).filter((entry) => !entry.dir);
  for (const candidate of bundleConfigCandidates) {
    const entry = findZipEntry(zip, candidate);
    if (!entry) continue;
    return {
      config: await parseConfigEntry(entry),
      baseDir: entry.name.replace(/\\/g, "/").split("/").slice(0, -1).join("/"),
    };
  }
  for (const entry of files) {
    const name = entry.name.replace(/\\/g, "/").toLowerCase();
    if (!name.endsWith("/config.json") && !name.endsWith("/config.js")) continue;
    try {
      return {
        config: await parseConfigEntry(entry),
        baseDir: entry.name.replace(/\\/g, "/").split("/").slice(0, -1).join("/"),
      };
    } catch {
      // Try other matching config files before failing the whole import.
    }
  }
  throw new Error(
    "Could not find a valid config.json or config.js file in the ZIP bundle.",
  );
}
async function importBundle(zipData, label) {
  $("assetError").textContent = "";
  setBundleStatus("Importing " + label + "...");
  if (!window.JSZip) {
    throw new Error("ZIP support could not load. Check your internet connection and try again.");
  }
  const zip = await window.JSZip.loadAsync(zipData);
  const parsed = await parseBundleConfig(zip);
  const config = parsed.config;
  for (const key of assetKeys) {
    const rawPath = String(config[key] || "").trim();
    if (!rawPath) {
      await loadAsset(key, "", fileDefaults[key], { suppressError: true });
      continue;
    }
    const entry =
      findZipEntry(zip, resolveZipPath(parsed.baseDir, rawPath)) ||
      findZipEntry(zip, rawPath);
    if (!entry) {
      throw new Error("Missing file for " + key + ": " + rawPath);
    }
    const blob = await entry.async("blob");
    const ok = await loadAsset(
      key,
      URL.createObjectURL(blob),
      entry.name.split("/").pop() || entry.name,
      { suppressError: true },
    );
    if (!ok) {
      throw new Error("Could not load " + key + " from " + entry.name);
    }
  }
  setBundleStatus("Loaded config bundle: " + label);
}
async function importBundleFromFile(file) {
  try {
    await importBundle(await file.arrayBuffer(), file.name);
  } catch (error) {
    $("assetError").textContent = error.message || "Could not import ZIP bundle.";
    setBundleStatus("Failed to load bundle");
  }
}
async function importBundleFromUrl(url) {
  try {
    const trimmed = String(url || "").trim();
    if (!trimmed) throw new Error("Enter a ZIP URL first.");
    setBundleStatus("Downloading ZIP bundle...");
    const response = await fetch(trimmed);
    if (!response.ok) {
      throw new Error("Could not download ZIP bundle (" + response.status + ").");
    }
    await importBundle(await response.arrayBuffer(), trimmed);
  } catch (error) {
    $("assetError").textContent =
      error.message || "Could not import ZIP bundle from URL.";
    setBundleStatus("Failed to load bundle");
  }
}
function resetAssets() {
  $("assetError").textContent = "";
  setBundleStatus("No config bundle loaded");
  $("bundleUrl").value = "";
  $("bundleFile").value = "";
  for (const key of assetKeys) {
    $(key + "File").value = "";
    const path = window.GAME_ASSETS?.[key] || "";
    loadAsset(key, path, path || fileDefaults[key]);
  }
}
for (const key of assetKeys) {
  $(key + "File").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $("assetError").textContent = "";
    setBundleStatus("Custom files loaded manually");
    loadAsset(key, URL.createObjectURL(file), file.name);
  });
}
$("bundleFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  importBundleFromFile(file);
});
$("loadBundleUrl").addEventListener("click", () => {
  importBundleFromUrl($("bundleUrl").value);
});
$("assetsBtn").onclick = () => {
  if (phase === "playing") pause();
  $("assetDialog").showModal();
};
$("resetAssets").onclick = resetAssets;
$("doneAssets").onclick = () => $("assetDialog").close();
resetAssets();
updateHUD();
updateButtons();
requestAnimationFrame(frame);
