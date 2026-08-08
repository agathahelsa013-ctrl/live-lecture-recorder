require("dotenv").config();
const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const { createClient, LiveTranscriptionEvents } = require("@deepgram/sdk");

const PORT = process.env.PORT || 3000;

if (!process.env.DEEPGRAM_API_KEY || !process.env.GEMINI_API_KEY) {
  console.error("Isi dulu DEEPGRAM_API_KEY dan GEMINI_API_KEY di file .env");
  process.exit(1);
}

const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

// Panggil Gemini API (gratis) untuk update resume berjalan
async function askGeminiForResume(existingResume, newTranscriptChunk) {
  const prompt =
    "Kamu membuat resume kuliah/rapat yang terus berkembang secara real-time, dalam Bahasa Indonesia. " +
    "Kamu akan menerima resume yang sudah ada (bisa kosong di awal) dan potongan transkrip baru. " +
    "Update resume itu: gabungkan poin baru ke struktur yang sudah ada, tambah sub-topik baru kalau relevan, " +
    "jangan mengulang isi yang sama. Kalau ada bagian yang cocok dijadikan tabel (perbandingan/daftar/istilah), " +
    "buat dalam format tabel markdown. Di akhir, selalu ada bagian 'Info Penting' berisi poin yang perlu " +
    "digarisbawahi (rumus, deadline, penekanan pengajar). Balas HANYA dengan resume yang sudah diupdate, tanpa basa-basi.\n\n" +
    `Resume sejauh ini:\n${existingResume || "(belum ada)"}\n\nTranskrip baru:\n${newTranscriptChunk}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    }
  );
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || existingResume;
}

const app = express();
app.use(express.static("public"));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Setiap berapa detik transkrip baru dikumpulkan sebelum diringkas ulang
const RESUME_UPDATE_INTERVAL_MS = 45 * 1000;

wss.on("connection", (browserSocket) => {
  console.log("Browser terhubung, membuka koneksi live ke Deepgram...");

  let fullTranscript = "";
  let transcriptSinceLastResume = "";
  let runningResume = "";

  const dgConnection = deepgram.listen.live({
    model: "nova-2",
    language: "id", // Bahasa Indonesia. Ganti "multi" atau "en" kalau kuliahnya bilingual/bahasa Inggris
    smart_format: true,
    interim_results: false,
    encoding: "opus",
    sample_rate: 48000,
  });

  dgConnection.on(LiveTranscriptionEvents.Open, () => {
    console.log("Koneksi Deepgram terbuka");
  });

  dgConnection.on(LiveTranscriptionEvents.Transcript, (data) => {
    const text = data.channel?.alternatives?.[0]?.transcript;
    if (!text) return;

    fullTranscript += " " + text;
    transcriptSinceLastResume += " " + text;

    browserSocket.send(
      JSON.stringify({ type: "transcript", text, fullLength: fullTranscript.length })
    );
  });

  dgConnection.on(LiveTranscriptionEvents.Error, (err) => {
    console.error("Error Deepgram:", err);
  });

  dgConnection.on(LiveTranscriptionEvents.Close, () => {
    console.log("Koneksi Deepgram ditutup");
  });

  // Teruskan audio dari browser ke Deepgram
  browserSocket.on("message", (audioChunk) => {
    if (dgConnection.getReadyState() === 1) {
      dgConnection.send(audioChunk);
    }
  });

  // Timer: tiap interval, kirim transkrip terbaru ke Gemini (gratis) untuk update resume
  const resumeTimer = setInterval(async () => {
    if (!transcriptSinceLastResume.trim()) return;

    const newChunk = transcriptSinceLastResume;
    transcriptSinceLastResume = "";

    try {
      runningResume = await askGeminiForResume(runningResume, newChunk);
      browserSocket.send(JSON.stringify({ type: "resume", text: runningResume }));
    } catch (err) {
      console.error("Error update resume:", err);
    }
  }, RESUME_UPDATE_INTERVAL_MS);

  browserSocket.on("close", () => {
    console.log("Browser terputus, menutup koneksi Deepgram");
    clearInterval(resumeTimer);
    dgConnection.finish();
  });
});

server.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});
