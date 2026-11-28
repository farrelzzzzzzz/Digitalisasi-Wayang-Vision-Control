# Project Status: Digital Wayang Fighting Arena

## Upgrade ke Mode Pertarungan Dua Wayang (Selesai)
1. **Dua Wayang Berhadapan di Panggung**:
   - Panggung menampilkan dua karakter secara bersamaan di sisi kiri (Player 1) dan kanan (Player 2) saling berhadapan.
   - Sediakan panel pemilihan karakter terpisah untuk P1 dan P2 dengan 5 koleksi tokoh (`arjuna`, `bima`, `gatotkaca`, `semar`, `hanoman`).
2. **Kontrol Dua Tangan & Handedness**:
   - MediaPipe Hand Landmarker dikonfigurasi mendeteksi maksimal 2 tangan (`numHands: 2`).
   - Tangan kiri pengguna mengontrol Petarung 1, dan tangan kanan pengguna mengontrol Petarung 2 berdasarkan kategori `handedness` MediaPipe.
3. **Sistem Pertarungan & Health Bar**:
   - Masing-masing karakter memiliki HP 100 dengan *health bar* di bagian atas panggung.
   - Deteksi serangan (*gesture pinch*) dilengkapi *cooldown* (800ms) untuk mengurangi HP secara adil.
   - Indikator pemenang muncul saat HP mencapai 0, lengkap dengan tombol pertandingan ulang.
4. **Panel Sensor Kamera Real-time**:
   - Panel kamera sudut kanan atas menampilkan *live video feed* dan titik-titik *landmark* tangan MediaPipe secara real-time beserta status deteksi tangan kiri dan kanan.
5. **Verifikasi Server & HTTP 200**:
   - Server lokal pada `http://127.0.0.1:8081/` memverifikasi seluruh file dengan status HTTP 200 OK.
