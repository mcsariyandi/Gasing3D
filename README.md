# Adu Gasing 3D

Game adu gasing 3D yang realistis untuk HP & desktop, mode portrait.
Web (Vercel) + APK Android (GitHub Actions), struktur sama seperti Biliar 3D dan Menara Balok 3D.

## Fitur
- **Model gasing asli**: dari file 3MF milik muku (6 bagian: cincin serang bergerigi, cakram beralur, poros, cincin putar, dudukan & ujung, pengunci atas), dirakit dan diringankan jadi GLB ±57 rb segitiga (`public/models/gasing.glb`).
- **Fisika gasing v2** (`src/game/engine.ts`): sumbu gasing bisa miring dan ber-presesi (giroskop), ujung menggelinding saat miring sehingga gasing bergerak sendiri (pola bunga), gesekan ujung, efek "tidur" saat putaran tinggi, tidak stabil lalu cincin menggesek lantai dan jatuh saat putaran rendah. Tabrakan dihitung di posisi cincin (tidak ada gasing yang saling tembus), pukulan dari samping memiringkan gasing secara giroskopik, gasing yang jatuh tetap jadi penghalang.
- **4 tipe ujung**: Serang ⚔️ (karet lebar), Bertahan 🛡️ (bola), Tahan Lama 🌀 (runcing), Seimbang ⚖️ (semi-datar). Serang > Tahan Lama > Bertahan > Serang. Jurus: Serang, Benteng, Napas Kedua, Pusaran.
- **7 model badan**: Lebah Perak (model asli dari 3MF), Bintang, Mahkota, Taring, Perisai, Piringan, Sayap — masing-masing beda ukuran, berat, sebaran berat, gerigi, dan pantulan.
- **Peluncuran**: pilih posisi & gaya (Lurus/Miring/Lembut), tekan & tahan peluncur sampai MAX, lepas saat LUNCUR!.
- **Poin**: Keluar Arena 2, Putaran Habis 1, Keputusan Juri 1. Yang pertama 3 poin menang.
- **28 skin + Cat Kustom** dalam 5 tier:
  - Biasa (400–900), Langka (2.000–3.200; Cat Kustom 3.500), Epik (6.000–9.000, + jejak cahaya),
  - Legendaris (15.000–20.000, + aura partikel), Mitos (35.000–50.000, + pola bergerak, ledakan luncur, pilar kemenangan)
- **Ekonomi ketat**: menang Karier ±14–60 koin (×2 menang pertama), kalah 3; online menang 22+8/lawan; hadiah login 20–100.
- **9 tema arena** (Klasik, Kayu, Batu, Kaca, Baja, Es, Neon, Lahar, Emas) dan **5 bentuk arena** di Karier yang makin sulit: dalam 2 celah → standar → punggung tornado → dangkal 4 celah → ekstrem.
- **Mode**: Karier 30 level di 5 tempat (lawan 1v1 dan 3–4 gasing sekaligus, arena dangkal/dalam, lantai licin, angin), Online 2–4 pemain (main cepat ber-rating, room kode, ajak teman, chat terenkripsi, emote), Main Bareng 2 orang di 1 HP, Tantangan Harian (serbuan penantang, papan skor), Uji Putar (rekor detik).
- Toko & Garasi memakai render 3D asli + pratinjau berputar lengkap dengan efeknya.
- Profil, teman, pencapaian, hadiah login 7 hari, XP & level, musik latar, 14 bahasa (teks baru: Indonesia & Inggris; bahasa lain memakai Inggris untuk teks yang belum diterjemahkan).
