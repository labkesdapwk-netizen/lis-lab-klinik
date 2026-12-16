---
name: design-review
description: Review or audit a design/UI across 6 weighted dimensions with Nielsen's 10 heuristics and a prioritized findings table. Use when the user wants a design critique, quality score, heuristic evaluation, or audit of an existing screen, page, or product before/after build.
---

# Skill: Design Review

> Sumber: `design-review` dari ux-ui-agent-skills v3.1.1 (MIT, © 2026 Thientan Soparat,
> github.com/plugin87/ux-ui-agent-skills). Di repo ini hanya dipasang berkas yang dipakai
> skill ini, di folder `kit/` (lisensi di `kit/LICENSE`). Token desain dan skrip gate lain
> dari kit lengkap TIDAK dipasang.

## Konteks proyek ini

- Aplikasi LIS laboratorium klinik (React 19 + Tailwind 3.4, komponen gaya shadcn di
  `src/components/`). Pengguna: petugas pendaftaran, kasir, analis, dokter. Bahasa UI: Indonesia.
- "Token" proyek = kelas Tailwind dan variabel warna di `tailwind.config.js` / `src/index.css`,
  bukan `tokens/*.json` kit. Rujuk kelas itu saat memberi perbaikan.
- Jangan pakai data pasien asli di tangkapan layar atau contoh (UU PDP).
- Tulis laporan dalam Bahasa Indonesia.

## Langkah

1. Baca `${CLAUDE_SKILL_DIR}/kit/workflows/design-review.md` (rubrik, panduan skor, heuristik Nielsen, proses).
2. Kumpulkan konteks: layar/alur, pengguna, perangkat (umumnya PC loket/kasir), batasan.
3. Skor 6 dimensi (Visual Hierarchy 20%, Consistency 20%, Accessibility 20%, Usability 20%,
   Responsiveness 10%, Performance 10%); hitung skor total berbobot.
4. Lensa aksesibilitas dengan `${CLAUDE_SKILL_DIR}/kit/accessibility/wcag-checklist.md`. Untuk
   pasangan warna yang meragukan, ukur dengan
   `python3 -I ${CLAUDE_SKILL_DIR}/kit/scripts/contrast.py <fg> <bg>`. Hanya sebut rasio kontras
   yang benar-benar diukur; selain itu tulis "belum diverifikasi".
5. Cek tanda "anti-slop" di `${CLAUDE_SKILL_DIR}/kit/taste/design-taste.md` (tabel Banned Defaults).
   Abaikan aturan yang merujuk `tokens/` atau skrip yang tidak ada di sini.
6. Terapkan 10 heuristik Nielsen; tandai pelanggaran dengan nomornya.
7. Bila aplikasi bisa dijalankan, ambil tangkapan layar (Playwright) untuk dasar penilaian.

## Keluaran

- Tabel skor 6 dimensi + skor total.
- Tabel temuan berprioritas: # · Tingkat (Critical → Major → Minor → Enhancement) · Temuan · Rekomendasi.
- Perbaikan konkret yang menyebut berkas dan kelas Tailwind.
