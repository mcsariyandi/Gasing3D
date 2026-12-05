# Adu Gasing 3D

Game adu gasing 3D yang realistis untuk HP & desktop, mode portrait.
Web (Vercel) + APK Android (GitHub Actions), struktur sama seperti Biliar 3D dan Menara Balok 3D.

## Fitur
- **Model gasing asli**: dari file 3MF milik muku (6 bagian: cincin serang bergerigi, cakram beralur, poros, cincin putar, dudukan & ujung, pengunci atas), dirakit dan diringankan jadi GLB ±57 rb segitiga (`public/models/gasing.glb`).
- **Fisika gasing** (`src/game/engine.ts`): arena mangkuk, putaran yang berkurang, goyang/presesi lalu jatuh, tabrakan dengan tendangan dari putaran, 3 celah dinding untuk Keluar Arena.
- **4 tipe**: Serang ⚔️, Bertahan 🛡️, Tahan Lama 🌀, Seimbang ⚖️ (Serang > Tahan Lama > Bertahan > Serang), masing-masing dengan jurus khusus (Serbuan, Benteng, Napas Kedua, Pusaran).
- **Peluncuran**: pilih posisi & gaya (Lurus/Miring/Lembut), hitung mundur 3-2-1, lalu usap tali peluncur ke bawah. Makin cepat usapan, makin kencang putaran. Menarik terlalu cepat = pelanggaran.
- **Poin**: Keluar Arena 2, Putaran Habis 1, Keputusan Juri 1. Yang pertama 3 poin menang.
- **29 skin + Cat Kustom** dalam 5 tier dengan harga bertingkat:
  - Biasa (150–400): plastik warna
  - Langka (700–1.200): plastik bening, neon, loreng, tembaga, marmer, garis balap; Cat Kustom (800)
  - Epik (2.000–3.000): krom, serat karbon, mutiara, safir, toksik + **jejak cahaya**
  - Legendaris (5.000–7.000): emas, lahar, es, sakura, bayangan + jejak + **aura partikel**
  - Mitos (10.000–15.000): galaksi, plasma petir, naga api, prisma hologram + **pola bergerak, ledakan saat meluncur, pilar cahaya kemenangan**
- **5 arena** (Klasik, Kaca, Kayu, Baja, Neon), hanya tampilan.
- **Mode**: Karier 30 level di 5 tempat (lawan 1v1 dan 3–4 gasing sekaligus, arena dangkal/dalam, lantai licin, angin), Online 2–4 pemain (main cepat ber-rating, room kode, ajak teman, chat terenkripsi, emote), Main Bareng 2 orang di 1 HP, Tantangan Harian (serbuan penantang, papan skor), Uji Putar (rekor detik).
- Toko & Garasi memakai render 3D asli + pratinjau berputar lengkap dengan efeknya.
- Profil, teman, pencapaian, hadiah login 7 hari, XP & level, musik latar, 14 bahasa (teks baru: Indonesia & Inggris; bahasa lain memakai Inggris untuk teks yang belum diterjemahkan).

## Jalankan lokal
```
npm install
npm run dev
```

## Upload ke GitHub → APK otomatis
1. Repo: `mcsariyandi/Gasing3D` (kalau pindah repo, ganti `REPO` di `src/App.tsx`).
2. Upload semua isi folder ini (termasuk `.github/` dan `android/`).
3. Setiap push ke `main`, GitHub Actions membangun APK dan menaruhnya di **Releases** (`AduGasing3D.apk`). Link tetap: `https://github.com/<user>/<repo>/releases/latest/download/AduGasing3D.apk`.
4. APK ditandatangani kunci tetap (`android/app/adugasing.keystore`), jadi update cukup dipasang di atasnya. ID aplikasi `com.muku.adugasing`, jadi bisa terpasang berdampingan dengan Menara Balok.

## Vercel
Import repo di Vercel. Setelan sudah ada di `vercel.json` (Vite, output `dist`).

## Struktur
- `src/game/engine.ts` — fisika gasing, tipe, jurus, ringkasan keadaan untuk online
- `src/game/model.ts` — pemuat model GLB, normal halus bertepi tajam
- `src/game/skins.ts` — skin per bagian, tier & harga, pola shader prosedural, arena
- `src/game/fx.ts` — jejak, aura, percikan, petir, gelombang kejut, pilar
- `src/game/render.ts` — arena, kamera, lampu, sinkron tampilan
- `src/game/preview.ts` — gambar toko & pratinjau 3D hidup
- `src/game/match.ts` — ronde, peluncuran, AI, online, input
- `src/game/levels.ts` — 30 level karier
- `src/game/net.ts`, `online.ts`, `social.ts` — online lewat broker MQTT publik
- `src/App.tsx`, `src/Game.tsx` — layar menu & HUD
- `android/` — pembungkus WebView portrait
