"use strict";

/* Christmas gift spin-wheel demo (Module 02) — 3-step scam funnel:
 *   1) hero hook (full screen)  2) register form (full screen)
 *   3) spinner wheel (full screen) — SPIN triggers the camera prompt.
 *
 * Transparency by design: every captured frame is announced by the red
 * REC banner, counted, and shown as a thumbnail in the page. Frames are
 * compressed client-side (320px JPEG) and POSTed to this lab's server,
 * where they live only in container memory (/tmp) for the admin
 * dashboard -- never on persistent disk, wiped on restart/clear.
 * The registration form likewise posts fake demo details to that same
 * memory-only store. The "recent winners" feed is invented demo data.
 */

const MAX_PHOTOS = 20;
const CAPTURE_INTERVAL_MS = 2000;

// Order must match the wheel labels in gift.html (clockwise from top).
const PRIZES = [
  "WIN iPhone 18 Pro Max",
  "Better Luck Next Time",
  "Smart Watch",
  "Better Luck Next Time",
  "Wireless Headphones",
  "Better Luck Next Time",
  "Extra Spin",
  "Better Luck Next Time",
  "5G Smartphone",
  "Better Luck Next Time",
  "Action Camera",
  "Better Luck Next Time",
  "Backpack",
  "Better Luck Next Time",
  "Sports Shoes",
  "Better Luck Next Time",
];

const DEMO_PEOPLE = [
  ["Priya Sharma", "Delhi"], ["Rahul Verma", "Mumbai"], ["Ananya Iyer", "Chennai"],
  ["Arjun Mehta", "Bangalore"], ["Sneha Patil", "Pune"], ["Vikram Singh", "Jaipur"],
  ["Kavya Reddy", "Hyderabad"], ["Rohit Kumar", "Lucknow"], ["Meera Nair", "Kochi"],
  ["Aditya Rao", "Indore"], ["Divya Gupta", "Kolkata"], ["Kabir Khan", "Ahmedabad"],
];
const DEMO_PRIZES = [
  "📱 iPhone 18 Pro Max", "💸 ₹10,000 Cash", "⌚ Smart Watch", "🎧 Headphones",
  "🎁 Gift Hamper", "🎟 ₹1,000 Voucher", "👟 Sports Shoes", "📱 5G Smartphone",
];

const countdownH = document.getElementById("cd-h");
const countdownM = document.getElementById("cd-m");
const countdownS = document.getElementById("cd-s");
const feed = document.getElementById("gift-feed");
const giftForm = document.getElementById("gift-form");
const formStatus = document.getElementById("gift-form-status");
const spinTriggers = document.querySelectorAll(".spin-trigger");
const spinBtn = document.getElementById("spin-btn");
const spinStatus = document.getElementById("spin-status");
const spinResult = document.getElementById("spin-result");
const wheel = document.getElementById("gift-wheel");
const video = document.getElementById("gift-video");
const recBanner = document.getElementById("rec-banner");
const recCount = document.getElementById("rec-count");
const stopBtn = document.getElementById("stop-capture");
const captureSection = document.getElementById("capture-section");
const captureStrip = document.getElementById("capture-strip");
const clearBtn = document.getElementById("clear-photos");
const debrief = document.getElementById("gift-debrief");
const canvas = document.createElement("canvas");

function setSpinEnabled(enabled) {
  spinTriggers.forEach((el) => { el.disabled = !enabled; });
}

/* ---------- funnel steps (hero -> register -> wheel) ---------- */
function showStep(id) {
  document.querySelectorAll(".funnel-step").forEach((s) => {
    s.classList.toggle("hidden", s.id !== id);
  });
  window.scrollTo({ top: 0 });
  if (id === "step-register") {
    setTimeout(() => document.getElementById("gift-name").focus(), 60);
  }
}
document.getElementById("to-register").addEventListener("click", () => showStep("step-register"));
document.querySelectorAll("[data-goto]").forEach((el) => {
  el.addEventListener("click", () => showStep(el.dataset.goto));
});

/* ---------- countdown timer (to midnight) ---------- */
function pad2(n) { return String(n).padStart(2, "0"); }
function tickCountdown() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  let diff = Math.max(0, Math.floor((midnight - now) / 1000));
  countdownH.textContent = pad2(Math.floor(diff / 3600));
  countdownM.textContent = pad2(Math.floor((diff % 3600) / 60));
  countdownS.textContent = pad2(diff % 60);
}
tickCountdown();
setInterval(tickCountdown, 1000);

/* ---------- fake recent winners feed (cards) ---------- */
function avatarClass(name) {
  let h = 0;
  for (const ch of name) h = (h + ch.charCodeAt(0)) % 997;
  return "av-" + (h % 6);
}
function initials(name) {
  return name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
}
function makeWinnerCard({ name, city, prize, when }) {
  const li = document.createElement("li");
  li.className = "winner-card";
  const av = document.createElement("span");
  av.className = "winner-avatar " + avatarClass(name);
  av.textContent = initials(name);
  const main = document.createElement("span");
  main.className = "winner-main";
  const nm = document.createElement("span");
  nm.className = "winner-name";
  nm.textContent = name + " ";
  const badge = document.createElement("span");
  badge.className = "verified-badge";
  badge.textContent = "✔ verified";
  const meta = document.createElement("span");
  meta.className = "winner-meta";
  meta.textContent = `${city} • ${when} • ★★★★★`;
  main.append(nm, badge, document.createElement("br"), meta);
  const pill = document.createElement("span");
  pill.className = "winner-prize";
  pill.textContent = prize;
  li.append(av, main, pill);
  return li;
}
function randomWinner() {
  const [name, city] = DEMO_PEOPLE[Math.floor(Math.random() * DEMO_PEOPLE.length)];
  const mins = 1 + Math.floor(Math.random() * 58);
  return {
    name, city,
    prize: DEMO_PRIZES[Math.floor(Math.random() * DEMO_PRIZES.length)],
    when: mins === 1 ? "1 min ago" : `${mins} min ago`,
  };
}
for (let i = 0; i < 5; i++) feed.prepend(makeWinnerCard(randomWinner()));
setInterval(() => {
  feed.prepend(makeWinnerCard(randomWinner()));
  while (feed.children.length > 6) feed.lastElementChild.remove();
}, 4500);

/* ---------- demo registration form -> lab server (memory-only) -> wheel ---------- */
let giftEntryId = "";
try { giftEntryId = sessionStorage.getItem("giftEntryId") || ""; } catch (e) {}
giftForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("gift-name").value.trim();
  const mobile = document.getElementById("gift-mobile").value.trim();
  const city = document.getElementById("gift-city").value.trim();
  if (!name || !mobile) {
    formStatus.textContent = "Enter a demo name and mobile first (fake details only, please).";
    return;
  }
  formStatus.textContent = "Sending demo registration to the lab server (admin panel only, memory-only)…";
  try {
    const r = await fetch("/camera/gift/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, mobile, city }),
    });
    if (!r.ok) throw new Error("register failed");
    const d = await r.json();
    giftEntryId = d.id;
    try { sessionStorage.setItem("giftEntryId", d.id); } catch (e) {}
  } catch (e) {
    giftEntryId = "";
    formStatus.textContent = "Could not reach the lab server to register — the wheel will still work locally, but photos won’t appear on the admin panel.";
  }
  if (giftEntryId) {
    formStatus.textContent = `Registered (demo): "${name}"${city ? " from " + city : ""}. Details + your spin photos will show on the admin dashboard — that's how easily a scam form earns your details. Taking you to the wheel…`;
  }
  feed.prepend(makeWinnerCard({
    name, city: city || "Somewhere", prize: "🎡 In the draw", when: "just now (demo you)",
  }));
  while (feed.children.length > 6) feed.lastElementChild.remove();
  setTimeout(() => showStep("step-wheel"), 700);
});

/* ---------- camera capture (visible, browser-only) ---------- */
let stream = null;
let captureTimer = null;
let snapCount = 0;
let spinning = false;
let currentRotation = 0;

function stopTracks() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
}
function stopCapture(message) {
  if (captureTimer) { clearInterval(captureTimer); captureTimer = null; }
  stopTracks();
  recBanner.classList.add("hidden");
  setSpinEnabled(true);
  spinBtn.textContent = "🎡 SPIN AGAIN";
  spinning = false;
  captureSection.classList.remove("hidden");
  debrief.classList.remove("hidden");
  spinStatus.textContent = message;
}
function snapPhoto() {
  if (!stream || !video.videoWidth) return;
  // Compress before display/upload: max 320px wide JPEG (no full quality).
  const scale = Math.min(1, 320 / video.videoWidth);
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.55);
  const img = document.createElement("img");
  img.src = dataUrl;
  img.alt = `Demo captured frame ${snapCount + 1} of ${MAX_PHOTOS}`;
  img.className = "capture-thumb";
  captureStrip.appendChild(img);
  if (giftEntryId) {
    fetch("/camera/gift/photo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: giftEntryId, photo: dataUrl }),
    }).catch(() => { /* local thumbnail still shown if upload fails */ });
  }
  snapCount += 1;
  recCount.textContent = `photo ${snapCount}/${MAX_PHOTOS} captured`;
  if (snapCount >= MAX_PHOTOS) {
    stopCapture(`Demo finished: ${MAX_PHOTOS} compressed photos were captured (every 2 seconds) while the wheel spun and sent to the lab server's memory-only admin panel. Scroll down to see them, then clear them.`);
  }
}
stopBtn.addEventListener("click", () => {
  stopCapture(`Demo capture stopped by you after ${snapCount} photo(s). Camera tracks are stopped; compressed copies stay on the lab admin panel (memory-only) until the admin clears them or the container restarts.`);
});
clearBtn.addEventListener("click", () => {
  captureStrip.innerHTML = "";
  snapCount = 0;
  captureSection.classList.add("hidden");
  debrief.classList.add("hidden");
  spinStatus.textContent = "Local thumbnails cleared. (Server copies live on the admin dashboard until cleared there.) Press SPIN to run the demo again.";
});
window.addEventListener("pagehide", stopTracks);

/* ---------- spin wheel ---------- */
function spinWheel() {
  const prizeIndex = Math.floor(Math.random() * PRIZES.length);
  const segment = 360 / PRIZES.length;
  const desiredMod = 360 - (prizeIndex * segment + segment / 2);
  const delta = ((desiredMod - (currentRotation % 360)) + 360) % 360;
  currentRotation += 5 * 360 + delta;
  wheel.style.transition = "transform 5s cubic-bezier(0.12, 0.8, 0.08, 1)";
  wheel.style.transform = `rotate(${currentRotation}deg)`;
  const prize = PRIZES[prizeIndex];
  setTimeout(() => {
    if (prize === "Better Luck Next Time") {
      spinResult.textContent = "🍀 Better luck next time… (demo — the house always wins)";
    } else if (prize === "Extra Spin") {
      spinResult.textContent = "⭐ You won an EXTRA SPIN (demo — hook ’em to spin again!)";
    } else {
      spinResult.textContent = `🎉 You “won”: ${prize} (demo — no real prize, of course)`;
    }
  }, 5100);
}

async function startSpin() {
  if (spinning) return;
  spinResult.textContent = "";

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    spinStatus.textContent = "Camera is unavailable in this browser/context. On a real scam page this is where you'd be stuck — or tricked into another app. Use a modern browser over HTTPS/localhost for the demo.";
    return;
  }

  setSpinEnabled(false);
  spinStatus.textContent = "Your browser is about to ask for camera permission — this is the exact moment a scam page exploits. Watch what happens if you Allow…";

  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  } catch (error) {
    setSpinEnabled(true);
    if (error && error.name === "NotAllowedError") {
      spinStatus.textContent = "Permission denied — the wheel will not spin. Exactly right: the browser (and you) just refused a “prize” page access it never needed. That block is the protection working.";
    } else if (error && error.name === "NotFoundError") {
      spinStatus.textContent = "No camera was found on this device, so the demo cannot continue.";
    } else {
      spinStatus.textContent = "The browser could not start the camera (it may be in use elsewhere). Try again.";
    }
    stopTracks();
    return;
  }

  // Permission granted: attach the (hidden) preview, show the loud red
  // banner, start spinning, and begin the visible every-2s captures.
  video.srcObject = stream;
  try { await video.play(); } catch (e) { /* frames are drawn when ready */ }
  snapCount = 0;
  captureStrip.innerHTML = "";
  captureSection.classList.remove("hidden");
  recBanner.classList.remove("hidden");
  recCount.textContent = `photo 0/${MAX_PHOTOS} captured`;
  spinning = true;
  spinStatus.textContent = "Camera allowed — wheel is spinning and the demo is capturing a compressed photo every 2 seconds (see the red banner + thumbnails). Frames go to the lab demo server’s admin panel only (memory-only).";
  spinWheel();
  captureTimer = setInterval(snapPhoto, CAPTURE_INTERVAL_MS);
}
spinTriggers.forEach((el) => el.addEventListener("click", startSpin));
