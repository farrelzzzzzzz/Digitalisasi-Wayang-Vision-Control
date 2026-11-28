/* 
  Digital Wayang Fighting Arena - Core Controller Script
  Dual-Hand Control, 2-Wayang Fighting System, HP, Attack Cooldown, & Camera Sensor Canvas
*/

import { HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

console.log("[THEATER] Script loaded");

let handLandmarker = null;
let webcamRunning = false;
let video = null;
let sensorCanvas = null;
let sensorCtx = null;
let animationId = null;

// Stage Elements
let kelirScreen = null;
let fighter1Container = null;
let fighter2Container = null;
let startBtn = null;
let retryBtn = null;
let restartBtn = null;
let stopBtn = null;
let camStatusBadge = null;
let matchStatus = null;
let leftHandInfo = null;
let rightHandInfo = null;

// Fighters State
let p1Char = "arjuna";
let p2Char = "bima";
let p1Hp = 100;
let p2Hp = 100;
let gameOver = false;
let aiReady = false;

// Attack Animation States
let p1IsAttacking = false;
let p1AttackFrame = 0;
let p1AttackTimer = 0;

let p2IsAttacking = false;
let p2AttackFrame = 0;
let p2AttackTimer = 0;

// Positions & Animation Lerp
let p1X = 120;
let p1TargetX = 120;

let p2X = 120;
let p2TargetX = 120;

const lerpFactor = 0.25;

// Attack Cooldown (ms)
let p1LastAttackTime = 0;
let p2LastAttackTime = 0;
const attackCooldown = 800;

// Load Character Idle & Attack Sprite into Container
async function loadFighter(playerNum, charName) {
    console.log(`[loadFighter] Mengambil karakter P${playerNum}: ${charName}`);
    if (playerNum === 1) p1Char = charName;
    else p2Char = charName;

    const container = playerNum === 1 ? fighter1Container : fighter2Container;
    if (!container) {
        console.error(`[loadFighter] Container untuk P${playerNum} tidak ditemukan!`);
        return;
    }

    // Set container content with sprite div and initial idle background
    container.innerHTML = `<div id="fighter-${playerNum}-sprite" class="fighter-sprite" style="background-image: url('assets/wayang/${charName}/idle.png'); background-size: contain; background-position: center bottom;"></div>`;
    
    // Update name in HUD
    const nameEl = document.getElementById(`p${playerNum}-name`);
    if (nameEl) {
        nameEl.textContent = charName.charAt(0).toUpperCase() + charName.slice(1);
    }
    console.log(`[loadFighter] Berhasil memuat ${charName} untuk Player ${playerNum}`);
}

// Trigger Attack Animation for Player
function triggerAttack(playerNum) {
    if (playerNum === 1) {
        if (!p1IsAttacking) {
            p1IsAttacking = true;
            p1AttackFrame = 0;
            p1AttackTimer = 0;
        }
    } else if (playerNum === 2) {
        if (!p2IsAttacking) {
            p2IsAttacking = true;
            p2AttackFrame = 0;
            p2AttackTimer = 0;
        }
    }
}

// Update Fighter Sprite (Idle or Attack Animation Frames)
function updateFighterVisuals() {
    // Player 1 Visual
    const p1Sprite = document.getElementById("fighter-1-sprite");
    if (p1Sprite) {
        if (p1IsAttacking) {
            // Attack sprite sheet: 4 cols x 2 rows = 8 frames
            // Sheet dimensions: 2752 x 1536. Each frame is 688 x 768.
            // To maintain aspect ratio and scale matching idle.png (409x610),
            // background-size is set proportionally: width 400% (4 cols), height 200% (2 rows).
            const col = p1AttackFrame % 4;
            const row = Math.floor(p1AttackFrame / 4);
            const posX = col * (100 / 3);
            const posY = row * 100;
            
            p1Sprite.style.backgroundImage = `url('assets/wayang/${p1Char}/attack.png')`;
            p1Sprite.style.backgroundSize = `400% 200%`;
            p1Sprite.style.backgroundPosition = `${posX}% ${posY}%`;

            p1AttackTimer++;
            if (p1AttackTimer % 5 === 0) { // Frame speed
                p1AttackFrame++;
                if (p1AttackFrame >= 8) {
                    p1IsAttacking = false;
                    p1AttackFrame = 0;
                    p1Sprite.style.backgroundImage = `url('assets/wayang/${p1Char}/idle.png')`;
                    p1Sprite.style.backgroundSize = `contain`;
                    p1Sprite.style.backgroundPosition = `center bottom`;
                }
            }
        }
    }

    // Player 2 Visual
    const p2Sprite = document.getElementById("fighter-2-sprite");
    if (p2Sprite) {
        if (p2IsAttacking) {
            const col = p2AttackFrame % 4;
            const row = Math.floor(p2AttackFrame / 4);
            const posX = col * (100 / 3);
            const posY = row * 100;

            p2Sprite.style.backgroundImage = `url('assets/wayang/${p2Char}/attack.png')`;
            p2Sprite.style.backgroundSize = `400% 200%`;
            p2Sprite.style.backgroundPosition = `${posX}% ${posY}%`;

            p2AttackTimer++;
            if (p2AttackTimer % 5 === 0) {
                p2AttackFrame++;
                if (p2AttackFrame >= 8) {
                    p2IsAttacking = false;
                    p2AttackFrame = 0;
                    p2Sprite.style.backgroundImage = `url('assets/wayang/${p2Char}/idle.png')`;
                    p2Sprite.style.backgroundSize = `contain`;
                    p2Sprite.style.backgroundPosition = `center bottom`;
                }
            }
        }
    }
}

// Inisialisasi MediaPipe Hand Landmarker
async function initMediaPipe() {
    if (aiReady && handLandmarker) {
        console.log("Model AI sudah dimuat sebelumnya, melewati inisialisasi ulang.");
        if (matchStatus) matchStatus.textContent = "Model AI Siap! Klik 'Mulai Pertarungan'";
        if (startBtn) {
            startBtn.disabled = false;
            startBtn.textContent = "Mulai Pertarungan";
        }
        return;
    }

    if (startBtn) {
        startBtn.disabled = true;
        startBtn.textContent = "Memuat Library AI...";
    }
    if (matchStatus) matchStatus.textContent = "Tahap 1/2: Memuat MediaPipe WASM...";

    const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Timeout memuat MediaPipe (Lebih dari 15 detik)")), 15000)
    );

    try {
        const loadTaskPromise = (async () => {
            const vision = await FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
            );
            
            if (matchStatus) matchStatus.textContent = "Tahap 2/2: Mengunduh Model AI 2-Tangan...";
            if (startBtn) startBtn.textContent = "Mengunduh Model...";

            try {
                return await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2
                });
            } catch (gpuErr) {
                console.warn("GPU delegate gagal, beralih ke CPU delegate...", gpuErr);
                return await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "CPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2
                });
            }
        })();

        handLandmarker = await Promise.race([loadTaskPromise, timeoutPromise]);
        aiReady = true;
        if (matchStatus) matchStatus.textContent = "Model AI Siap! Klik 'Mulai Pertarungan'";
        if (startBtn) {
            startBtn.disabled = false;
            startBtn.textContent = "Mulai Pertarungan";
        }
        if (retryBtn) retryBtn.style.display = "none";
    } catch (err) {
        console.error("Gagal inisialisasi MediaPipe:", err);
        aiReady = false;
        if (matchStatus) matchStatus.textContent = "Gagal/Timeout memuat AI. Periksa koneksi.";
        if (startBtn) startBtn.textContent = "Gagal Dimuat";
        if (retryBtn) retryBtn.style.display = "inline-block";
    }
}

// Mulai Webcam & Pertarungan
async function startMatch() {
    if (!aiReady || !handLandmarker) {
        alert("Model AI belum siap!");
        return;
    }

    try {
        matchStatus.textContent = "Mengaktifkan kamera...";
        const constraints = { video: { width: 640, height: 480 } };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;
        await video.play();

        webcamRunning = true;
        if (kelirScreen) kelirScreen.classList.add("in-arena");
        startBtn.style.display = "none";
        retryBtn.style.display = "none";
        restartBtn.style.display = "inline-block";
        stopBtn.style.display = "inline-block";
        camStatusBadge.textContent = "Kamera Aktif";
        camStatusBadge.className = "badge-status active";
        matchStatus.textContent = "Pertarungan Berlangsung! Gunakan 2 Tangan";

        p1Hp = 100;
        p2Hp = 100;
        gameOver = false;
        updateHpDisplay();

        predictWebcam();
    } catch (err) {
        console.error("Gagal akses kamera:", err);
        matchStatus.textContent = "Gagal mengakses kamera. Izinkan akses browser.";
    }
}

// Matikan Webcam
function stopMatch() {
    if (video && video.srcObject) {
        const tracks = video.srcObject.getTracks();
        tracks.forEach(track => track.stop());
        video.srcObject = null;
    }
    webcamRunning = false;
    if (animationId) cancelAnimationFrame(animationId);

    if (kelirScreen) kelirScreen.classList.remove("in-arena");
    if (stopBtn) stopBtn.style.display = "none";
    if (restartBtn) restartBtn.style.display = "none";
    if (startBtn) startBtn.style.display = "inline-block";
    if (startBtn) startBtn.disabled = false;
    if (camStatusBadge) {
        camStatusBadge.textContent = "Kamera Mati";
        camStatusBadge.className = "badge-status inactive";
    }
    if (matchStatus) matchStatus.textContent = "Pertarungan Dihentikan.";
    if (leftHandInfo) leftHandInfo.innerHTML = "Tangan Kiri: <span class='val'>Tidak Ada</span>";
    if (rightHandInfo) rightHandInfo.innerHTML = "Tangan Kanan: <span class='val'>Tidak Ada</span>";
}

// Pertandingan Ulang
function restartMatch() {
    p1Hp = 100;
    p2Hp = 100;
    gameOver = false;
    p1IsAttacking = false;
    p2IsAttacking = false;
    updateHpDisplay();
    if (matchStatus) matchStatus.textContent = "Pertandingan Ulang Dimulai!";
}

function updateHpDisplay() {
    const p1HpEl = document.getElementById("p1-hp");
    const p1HpTextEl = document.getElementById("p1-hp-text");
    const p2HpEl = document.getElementById("p2-hp");
    const p2HpTextEl = document.getElementById("p2-hp-text");

    if (p1HpEl) p1HpEl.style.width = `${Math.max(0, p1Hp)}%`;
    if (p1HpTextEl) p1HpTextEl.textContent = `${Math.max(0, p1Hp)} / 100`;

    if (p2HpEl) p2HpEl.style.width = `${Math.max(0, p2Hp)}%`;
    if (p2HpTextEl) p2HpTextEl.textContent = `${Math.max(0, p2Hp)} / 100`;
}

// Loop Utama & Deteksi Dua Tangan
let lastVideoTime = -1;
async function predictWebcam() {
    if (!webcamRunning) return;

    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const startTimeMs = performance.now();

        if (handLandmarker) {
            try {
                const results = handLandmarker.detectForVideo(video, startTimeMs);
                processDualHands(results);
                drawSensorCanvas(results);
            } catch (err) {
                console.error("Error deteksi video:", err);
            }
        }
    }

    // Smooth Lerp Animasi Posisi Wayang
    p1X += (p1TargetX - p1X) * lerpFactor;
    p2X += (p2TargetX - p2X) * lerpFactor;

    // Terapkan transform ke elemen wayang (posisi relatif terhadap batas aman arena)
    if (fighter1Container) {
        fighter1Container.style.transform = `translateX(${p1X}px)`;
    }

    if (fighter2Container) {
        fighter2Container.style.transform = `translateX(${p2X}px)`;
    }

    // Perbarui Visual Wayang (Idle / Attack Frame)
    updateFighterVisuals();

    animationId = requestAnimationFrame(predictWebcam);
}

// Proses 2 Tangan MediaPipe (Handedness Left & Right)
function processDualHands(results) {
    if (gameOver) return;

    let leftHandDetected = false;
    let rightHandDetected = false;

    if (results.landmarks && results.landmarks.length > 0) {
        for (let i = 0; i < results.landmarks.length; i++) {
            const landmarks = results.landmarks[i];
            const handedness = results.handednesses[i][0].categoryName; // "Left" atau "Right"

            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];
            const distance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
            const isPinching = distance < 0.05;

            if (handedness === "Right") {
                leftHandDetected = true;
                // Batas gerak P1: Berada di sisi kiri arena (padding-left 120px, lebar wrapper 340px)
                // Posisi dasar Flexbox menempatkan P1 di kiri.
                // minX = 0 (tidak boleh melewati padding kiri ke luar arena)
                // maxX = (window.innerWidth / 2) - 120 (padding) - 340 (lebar wrapper) atau batasan tengah arena
                const arenaWidth = window.innerWidth;
                const arenaHalf = arenaWidth / 2;
                const minX = 0;
                const maxX = Math.max(0, arenaHalf - 120 - 340);
                const screenX = indexTip.x * arenaHalf;
                p1TargetX = Math.max(minX, Math.min(maxX, screenX));

                if (isPinching) {
                    triggerAttack(1);
                    checkAttack(1);
                }

                if (leftHandInfo) leftHandInfo.innerHTML = `Tangan Kiri (P1): <span class='val'>${isPinching ? 'MENYERANG' : 'Aktif'}</span>`;
            } else if (handedness === "Left") {
                rightHandDetected = true;
                // Batas gerak P2: Berada di sisi kanan arena (padding-right 120px, lebar wrapper 340px)
                // Posisi dasar Flexbox menempatkan P2 di kanan.
                // Karena P2 di sisi kanan, translateX positif menggerakkan ke kiri (mendekati tengah), 
                // dan translateX negatif menggerakkan ke kanan (mendekati dinding luar).
                // Batasan X: tidak boleh melewati batas tengah arena dan tidak boleh keluar ke padding kanan.
                const arenaWidth = window.innerWidth;
                const arenaHalf = arenaWidth / 2;
                const minX = -(arenaHalf - 120 - 340); // Batas maksimum ke kanan (keluar arena)
                const maxX = 0; // Batas maksimum ke kiri (tengah arena)
                const screenX = (1 - indexTip.x) * arenaHalf;
                p2TargetX = Math.max(minX, Math.min(maxX, -screenX));

                if (isPinching) {
                    triggerAttack(2);
                    checkAttack(2);
                }

                if (rightHandInfo) rightHandInfo.innerHTML = `Tangan Kanan (P2): <span class='val'>${isPinching ? 'MENYERANG' : 'Aktif'}</span>`;
            }
        }
    }

    if (!leftHandDetected && leftHandInfo) {
        leftHandInfo.innerHTML = "Tangan Kiri (P1): <span class='val' style='color:#ff6666;'>Tidak Ada</span>";
    }
    if (!rightHandDetected && rightHandInfo) {
        rightHandInfo.innerHTML = "Tangan Kanan (P2): <span class='val' style='color:#ff6666;'>Tidak Ada</span>";
    }
}

// Sistem Serangan & Cooldown HP
function checkAttack(attacker) {
    const now = performance.now();
    if (attacker === 1) {
        if (now - p1LastAttackTime > attackCooldown) {
            p1LastAttackTime = now;
            p2Hp -= 10;
            updateHpDisplay();
            checkGameOver();
        }
    } else if (attacker === 2) {
        if (now - p2LastAttackTime > attackCooldown) {
            p2LastAttackTime = now;
            p1Hp -= 10;
            updateHpDisplay();
            checkGameOver();
        }
    }
}

function checkGameOver() {
    if (p1Hp <= 0 || p2Hp <= 0) {
        gameOver = true;
        const winner = p1Hp <= 0 ? p2Char.toUpperCase() : p1Char.toUpperCase();
        if (matchStatus) matchStatus.textContent = `PERTARUNGAN SELESAI! PEMENANG: ${winner}`;
    }
}

// Render Video & Landmark di Sensor Canvas
function drawSensorCanvas(results) {
    if (!sensorCtx || !video) return;

    sensorCtx.clearRect(0, 0, sensorCanvas.width, sensorCanvas.height);
    sensorCtx.drawImage(video, 0, 0, sensorCanvas.width, sensorCanvas.height);

    if (results.landmarks && results.landmarks.length > 0) {
        const HAND_CONNECTIONS = [
            [0, 1], [1, 2], [2, 3], [3, 4],       // Ibu jari
            [0, 5], [5, 6], [6, 7], [7, 8],       // Telunjuk
            [5, 9], [9, 10], [10, 11], [11, 12],  // Jari tengah
            [9, 13], [13, 14], [14, 15], [15, 16],// Jari manis
            [13, 17], [17, 18], [18, 19], [19, 20], // Kelingking
            [0, 17]                              // Telapak tangan bawah
        ];

        for (const landmarks of results.landmarks) {
            sensorCtx.strokeStyle = "#00ffcc";
            sensorCtx.lineWidth = 2;
            for (const [i, j] of HAND_CONNECTIONS) {
                const p1 = landmarks[i];
                const p2 = landmarks[j];
                sensorCtx.beginPath();
                sensorCtx.moveTo(p1.x * sensorCanvas.width, p1.y * sensorCanvas.height);
                sensorCtx.lineTo(p2.x * sensorCanvas.width, p2.y * sensorCanvas.height);
                sensorCtx.stroke();
            }

            sensorCtx.fillStyle = "#ffd700";
            for (const lm of landmarks) {
                const x = lm.x * sensorCanvas.width;
                const y = lm.y * sensorCanvas.height;
                sensorCtx.beginPath();
                sensorCtx.arc(x, y, 3, 0, 2 * Math.PI);
                sensorCtx.fill();
            }
        }
    }
}

// Flag untuk mencegah init dijalankan dua kali
let isInitialized = false;

// Fungsi init yang aman
function init() {
    if (isInitialized) {
        console.log("[THEATER] Init already executed, skipping.");
        return;
    }
    isInitialized = true;
    console.log("[THEATER] Init started");

    kelirScreen = document.querySelector(".kelir-screen");
    fighter1Container = document.getElementById("fighter-1-container");
    fighter2Container = document.getElementById("fighter-2-container");
    startBtn = document.getElementById("start-btn");
    retryBtn = document.getElementById("retry-btn");
    restartBtn = document.getElementById("restart-btn");
    stopBtn = document.getElementById("stop-btn");
    camStatusBadge = document.getElementById("cam-status-badge");
    matchStatus = document.getElementById("match-status");
    leftHandInfo = document.getElementById("left-hand-info");
    rightHandInfo = document.getElementById("right-hand-info");
    video = document.getElementById("webcam");
    sensorCanvas = document.getElementById("sensor-canvas");
    if (sensorCanvas) {
        sensorCtx = sensorCanvas.getContext("2d");
    }

    if (!fighter1Container || !fighter2Container) {
        console.error("[THEATER] Container P1 atau P2 belum siap pada saat init!");
    }

    // Muat karakter awal (P1: Arjuna, P2: Bima)
    loadFighter(1, p1Char);
    loadFighter(2, p2Char);

    // Event delegation untuk pemilihan karakter
    document.addEventListener("click", (e) => {
        const card = e.target.closest(".char-card");
        if (!card) return;

        e.preventDefault();
        const playerNumStr = card.getAttribute("data-p");
        const charName = card.getAttribute("data-char");

        if (!playerNumStr || !charName) return;

        const playerNum = parseInt(playerNumStr);

        const group = document.getElementById(`p${playerNum}-selector`);
        if (group) {
            group.querySelectorAll(".char-card").forEach(b => b.classList.remove("active"));
        }
        card.classList.add("active");

        loadFighter(playerNum, charName);
    });

    if (startBtn) startBtn.addEventListener("click", startMatch);
    if (retryBtn) retryBtn.addEventListener("click", initMediaPipe);
    if (restartBtn) restartBtn.addEventListener("click", restartMatch);
    if (stopBtn) stopBtn.addEventListener("click", stopMatch);

    // Inisialisasi AI di latar belakang
    initMediaPipe();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
