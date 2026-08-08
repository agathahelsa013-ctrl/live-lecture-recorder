# Live Lecture Recorder — MVP

Rekam dari mic browser → transkrip live (Deepgram, berbayar kecil) → resume yang terus ter-update (Gemini, gratis).

Ini versi paling dasar: baru jalan dari mic laptop/komputer (belum menangkap audio tab Zoom, itu langkah berikutnya).

## Cara jalankan

1. Pastikan Node.js sudah terinstall (versi 18 ke atas).
2. Buka folder ini di terminal, lalu install dependency:
   ```
   npm install
   ```
3. Salin `.env.example` jadi `.env`:
   ```
   cp .env.example .env
   ```
4. Isi `.env` dengan API key kamu:
   - `DEEPGRAM_API_KEY` — dari https://console.deepgram.com (kamu sudah punya akun & kredit gratis $200 dari percobaan sebelumnya, pakai itu dulu)
   - `GEMINI_API_KEY` — gratis, dari https://aistudio.google.com/apikey (tanpa kartu kredit)
5. Jalankan server:
   ```
   npm start
   ```
6. Buka `http://localhost:3000` di browser, klik "Mulai rekam", izinkan akses mic.

## Cara kerja singkat

- Browser rekam audio mic tiap 250ms, kirim ke server lewat WebSocket.
- Server teruskan audio itu ke Deepgram (streaming), hasil teksnya langsung dikirim balik ke browser → muncul di panel "Transkrip live".
- Tiap 45 detik, server kirim transkrip terbaru + resume yang sudah ada ke Gemini API (gratis), minta di-update jadi resume yang terus berkembang (dengan tabel & "Info Penting") → muncul di panel "Resume berjalan".

## Update: rekam dari tab/video (YouTube, Zoom, dll) — tanpa perlu mic

Sekarang ada pilihan sumber audio di halaman:

- **Mikrofon** — cara lama, rekam suara sekitar (kuliah tatap muka).
- **Tab/aplikasi lain** — pakai fitur "share tab/window dengan audio" bawaan browser. Cocok untuk: tab YouTube yang lagi muter video kuliah, jendela Zoom, atau aplikasi lain yang mengeluarkan suara — dan **tidak butuh mikrofon fisik sama sekali**, karena audionya diambil langsung dari sistem/tab, bukan dari mic.

Cara pakainya: pilih opsi "Tab/aplikasi lain" lalu klik "Mulai rekam" — browser akan menampilkan dialog pilih tab/window/screen. **Wajib centang opsi "Share tab audio" / "Bagikan audio tab"** di dialog itu, kalau tidak dicentang, tidak ada suara yang ke-capture.

### Batasan penting fitur ini

- **Hanya jalan di browser desktop** (Chrome paling stabil). Fitur share-tab-audio ini **tidak tersedia di browser HP** — jadi untuk merekam YouTube/Zoom dari HP, opsi yang ada baru lewat mic (taruh HP dekat speaker).
- Kalau share **window aplikasi** (bukan tab browser) seperti aplikasi Zoom desktop, dukungan audio tergantung OS — di Windows umumnya bisa share audio window/screen, di macOS kadang perlu share seluruh layar (screen) baru audio ikut ter-capture, tergantung versi macOS.
- Ini beda dari merekam audio orang lain di video call tanpa sepengetahuan mereka — kalau dipakai untuk rapat, pastikan sesuai etika/aturan tempat kerja atau kampusmu soal rekam rapat.

## Yang perlu disesuaikan / langkah lanjut

- **Interval resume** (`RESUME_UPDATE_INTERVAL_MS` di `server.js`) — 45 detik itu contoh awal, bisa dipercepat/diperlambat sesuai kebutuhan dan biaya API.
- **Bahasa** — `language: "id"` di `server.js` sudah diset Bahasa Indonesia. Kalau kuliahnya campur Inggris, bisa dicoba `"multi"`.
- **Format audio** — kode ini pakai `audio/webm;codecs=opus` dari browser. Deepgram pada praktiknya bisa butuh penyesuaian parameter `encoding`/`container` tergantung versi SDK yang terpasang saat kamu install — kalau transkrip tidak muncul, ini titik pertama yang perlu dicek (biasanya ada di dokumentasi Deepgram terbaru).
- **Penyimpanan** — saat ini transkrip & resume cuma ada di memori browser selama sesi. Belum ada export ke PDF/Google Docs atau simpan riwayat sesi lama.
- **Multi-user / deploy** — ini masih untuk dipakai sendiri secara lokal. Untuk dipakai beneran tiap hari (apalagi dari HP), perlu di-deploy ke server (misal Railway/Render) supaya bisa diakses dari mana saja, bukan cuma `localhost`.
- **HP tanpa mic / tanpa tab-share** — kalau target utamanya HP (bukan cuma laptop/komputer), opsi "tanpa mikrofon" perlu pendekatan lain, misal upload file audio/video yang sudah ada (bukan live) — beri tahu saya kalau ini prioritasnya, supaya bisa saya tambahkan alurnya.

## Catatan biaya

Cuma **Deepgram** yang berbayar (Gemini gratis). Perkiraan sekitar $0.0043/menit audio (model streaming Nova) — untuk kuliah 1-2 jam x 3/minggu (≈ 12-24 jam/bulan), sekitar **$3-6/bulan**. Kamu sudah punya kredit gratis $200 di akun Deepgram dari percobaan sebelumnya, jadi bisa dipakai dulu sebelum benar-benar kena biaya. Cek harga terbaru di https://deepgram.com/pricing karena bisa berubah.

## Kenapa server (bukan langsung dari browser seperti versi Web Speech API)

Deepgram streaming butuh koneksi WebSocket dari backend (tidak bisa langsung dari browser statis seperti Gemini di versi gratis kemarin). Untuk dipakai dari HP kapan saja (bukan cuma saat laptop nyala), server ini perlu di-deploy ke hosting gratis seperti **Railway** atau **Render** — beri tahu saya kalau mau dibantu sampai tahap itu.
