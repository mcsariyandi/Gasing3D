/* Bahasa: 14 bahasa (sama seperti Biliar 3D). Teks Indonesia = acuan; bahasa lain di ./locales/*.json
   (bila sebuah teks belum diterjemahkan, dipakai versi Inggris).
   `{nama}` di dalam teks diganti parameter. Nama lawan komputer ikut bahasa yang dipilih. */
import en from "./locales/en.json";
import es from "./locales/es.json";
import pt from "./locales/pt.json";
import fr from "./locales/fr.json";
import de from "./locales/de.json";
import it from "./locales/it.json";
import ru from "./locales/ru.json";
import tr from "./locales/tr.json";
import vi from "./locales/vi.json";
import th from "./locales/th.json";
import zh from "./locales/zh.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";

export type Lang = "id" | "en" | "es" | "pt" | "fr" | "de" | "it" | "ru" | "tr" | "vi" | "th" | "zh" | "ja" | "ko";

export const LANGS: { code: Lang; label: string; en: string }[] = [
  { code: "id", label: "Bahasa Indonesia", en: "Indonesian" },
  { code: "en", label: "English", en: "English" },
  { code: "es", label: "Español", en: "Spanish" },
  { code: "pt", label: "Português (BR)", en: "Portuguese" },
  { code: "fr", label: "Français", en: "French" },
  { code: "de", label: "Deutsch", en: "German" },
  { code: "it", label: "Italiano", en: "Italian" },
  { code: "ru", label: "Русский", en: "Russian" },
  { code: "tr", label: "Türkçe", en: "Turkish" },
  { code: "vi", label: "Tiếng Việt", en: "Vietnamese" },
  { code: "th", label: "ไทย", en: "Thai" },
  { code: "zh", label: "简体中文", en: "Chinese" },
  { code: "ja", label: "日本語", en: "Japanese" },
  { code: "ko", label: "한국어", en: "Korean" },
];

const idDict = {
  home: "Beranda", friends: "Teman", shop: "Toko", garage: "Garasi", profile: "Profil", settings: "Pengaturan",
  dailyReward: "Hadiah Harian", dayN: "H{n}", claimCoins: "Ambil {n} koin", plusCoins: "+{n} koin",
  joiningRoom: "Masuk ke room {c}…", finishGameFirst: "Beresin dulu pertandingan ini ya", inviteSentTo: "Ajakan udah dikirim ke {n}",
  isPlaying: "{n} lagi main", declined: "{n} nolak ajakanmu",
  wcTitle: "Main Adu Gasing 3D", wcApp: "Pasang aplikasi Android", wcAppDesc: "Layar penuh, lebih lancar, ada getar, dan dikabari kalau ada update.",
  wcAppOnly: "File APK cuma buat HP Android. Di perangkat ini main lewat web aja ya.", wcApk: "Download APK",
  wcApkHint: "Kalau download-nya udah selesai, buka file APK-nya buat pasang. Kalau diminta, izinkan \"instal aplikasi tidak dikenal\".",
  wcWeb: "Main lewat web", wcWebDesc: "Langsung main di browser, nggak perlu pasang apa-apa. Progres kamu disimpan di browser ini.", wcPlay: "Main sekarang",
  wcInstall: "Pasang ke layar utama", wcIos: "Di iPhone: ketuk Bagikan → \"Tambah ke Layar Utama\".", wcRemember: "Jangan tanya lagi di perangkat ini",
  invTitle: "{n} ngajak kamu main", roomCode: "Room {c}", decline: "Nanti dulu", play: "Main",
  tagline: "Luncurin gasingmu, tabrak lawan, dan jadi yang terakhir masih muter.", pickNick: "Pilih nickname", nickPh: "misal: muku",
  min3: "Minimal 3 huruf ya", nickTaken: "Yah, nickname ini udah dipakai orang lain", checking: "Ngecek dulu…", start: "Mulai",
  nickNote: "Nickname dipakai buat main online & daftar teman. Nanti bisa diganti di Profil kok.",
  installBanner: "Pasang ke layar utama biar layarnya penuh.", install: "Pasang", newVer: "Ada versi baru {v}.", tapUpdate: "Ketuk buat download APK terbaru.",
  homeTitle: "ADU GASING", homeSub: "3D · Arena Tarung", vsAI: "Lawan Komputer", vsAIsub: "Karier 30 level · {s}/90 ⭐ · Selanjutnya {id} {opp}",
  online: "Online", onlineSub: "Main cepat · Room kode · Ajak teman · {tier} {r}", local: "Main Bareng", localSub: "1 HP, berdua",
  daily: "Harian", dailySub: "Tahan serbuan", practice: "Uji Putar", recordSecShort: "Rekor {n} dtk", howTo: "Cara main:",
  howToText: "pilih posisi & gaya luncur, terus tekan & tahan peluncur waktu hitung mundur sampai meternya MAX, lalu lepas pas muncul \"LUNCUR!\". Makin pas waktunya, makin kencang gasingmu muter. Waktu tarung, tunggu meter jurus penuh lalu pakai jurusmu di saat yang pas.",
  rulesText: "Keluar Arena dapat 2 poin, Putaran Habis 1 poin, Keputusan Juri (waktu habis, yang muternya paling kencang) 1 poin. Siapa duluan dapat {n} poin, dia yang menang.",
  career: "Karier", oppSkill: "Kejagoan lawan", starsRule: "⭐ Menang · ⭐ Bikin lawan Keluar Arena · ⭐ Nggak kalah satu ronde pun",
  reward: "Hadiah", firstWin: "×2 menang pertama", levelX: "Level {id} · {w}", lvl: "Level {n}",
  localDesc: "Berdua pakai satu HP. Pemain 1 di bawah layar, pemain 2 di atas (taruh HP-nya di meja). Masing-masing tarik tali di sisinya sendiri.",
  playerN: "Pemain {n}", bottomSide: "Bawah", topSide: "Atas",
  dailyTitle: "Tantangan Harian", dailyNo: "Serbuan #{n}", dailyDesc: "Cuma sekali luncur. Penantang datang satu-satu dan makin lama makin kuat. Kalahin sebanyak mungkin sebelum gasingmu berhenti. Hari ini semua pemain dapat urutan penantang yang sama.",
  dailyBest: "KO terbaikmu hari ini:", dailyBoard: "Papan Skor Hari Ini", loading: "Sebentar ya…", lostConn: "Koneksi {n} putus… ditunggu dulu", noServer: "Nggak bisa nyambung ke server.",
  noScores: "Belum ada skor. Yuk jadi yang pertama!",
  connected: "nyambung", offline: "offline", tabPlay: "Main", tabRank: "Peringkat", playersCount: "Jumlah pemain",
  searchingN: "Nyari {n} pemain… ({c}/{n}) · Batal", quickN: "⚡ Main Cepat {n} pemain", connectingServer: "Lagi nyambung ke server…",
  withFriends: "Main bareng teman", createRoom: "➕ Bikin room (dapat kode)", codePh: "KODE", join: "Masuk",
  roomNote: "Room buat 2–4 pemain, semuanya tarung bareng di satu arena. Tuan rumah bisa pilih bentuk arenanya. Tamu tekan Siap, tuan rumah tekan Mulai. Main di room teman nggak ngaruh ke rating.",
  season: "Musim {s} · direset tiap bulan", noRank: "Musim ini belum ada pemain.", foundN: "Ketemu {n} pemain!", foundOpp: "Lawan ketemu: {n}",
  code4: "Kode room-nya 4 karakter", copied: "Kode udah disalin", shareMsg: "Adu gasing bareng aku di Adu Gasing 3D yuk! Kode room: {c}", ratingWL: "Rating {r} · {w}M {l}K",
  roomFull: "Room {c} udah penuh atau permainannya udah mulai.", back: "Kembali", hostClosed: "Tuan rumah nutup room-nya.",
  quickMatch: "Main Cepat", roomLbl: "Room", nOfMax: "{n}/{m} pemain", copy: "Salin", share: "Bagikan", youTag: " (kamu)", lostTag: " · putus",
  host: "👑 Tuan rumah", ready: "✓ Siap", notReady: "Belum siap", connecting: "Lagi nyambung…", waitingPlayer: "Nunggu pemain…",
  allReady: "Semua pemain harus siap dulu", waitOthers: "Nunggu pemain lain…", waitReady: "Nunggu {n} siap…", startN: "▶ Mulai ({n} pemain)",
  inviteFriends: "✉️ Ajak teman", connectingRoom: "Lagi masuk ke room…", readyWaiting: "✓ Siap, nunggu tuan rumah mulai (ketuk buat batal)",
  readyBtn: "Siap", leaveRoom: "Keluar dari room", inviteTitle: "Ajak teman", noFriendsOnline: "Belum ada teman yang online. Bagikan aja kode room {c}.", invite: "Ajak",
  searchPh: "Cari nickname…", search: "Cari", notFound: "Nggak ketemu.", friendTag: "Teman", sent: "Terkirim", add: "+ Tambah",
  reqSent: "Permintaan pertemanan udah dikirim", incoming: "Permintaan masuk", accept: "Terima", nowFriend: "{n} sekarang temanmu", friendsN: "Teman ({n})",
  noFriends: "Belum punya teman di sini. Cari nickname di atas buat nambah.", playing: "Lagi main", offlineCap: "Offline", onlineCap: "Online",
  loadingProfile: "Buka profil…", st_pw: "Menang online", st_g: "Main", st_stars: "Bintang", st_wins: "Menang", st_rate: "% Menang", st_online: "Online",
  st_outs: "Keluar Arena", st_perfect: "Luncur sempurna", st_spin: "Rekor muter", st_ko: "Rekor KO",
  noProfile: "Profilnya belum ada.", invitePlay: "Ajak main", remove: "Hapus", removed: "Teman dihapus", addFriend: "+ Tambah teman",
  reqSent2: "Permintaan terkirim", block: "Blokir", blocked: "Pemain diblokir",
  equipped: "{n} dipakai", noCoins: "Koinnya belum cukup", bought: "{n} udah dibeli & langsung dipakai", buy: "Beli", needMore: "Kurang {n} koin lagi",
  tabSkins: "Gasing", tabArenas: "Arena", all: "Semua",
  shopNote: "Gambarnya dibuat dari model 3D gasing yang sama, jadi yang kamu lihat di sini persis sama kayak waktu tarung. Ketuk buat lihat gasingnya muter lengkap sama efeknya.",
  shopArenaNote: "Arena cuma ganti tampilan. Bentuk & aturannya tetap sama, jadi nggak ada yang diuntungkan.",
  inUse: "Dipakai", use: "Pakai", shopOnlineNote: "Skin cuma ganti tampilan & efek, kekuatannya nggak berubah. Di online, tiap pemain tampil pakai skin masing-masing; arenanya ikut punya tuan rumah.",
  arenaSame: "Kalau kamu pilih selain Klasik, level Karier juga pakai arena ini.",
  dragRotate: "Geser buat muter", fxNote: "Efeknya keluar penuh waktu tarung. Di grafis Hemat, sebagian efek dikurangi.",
  tier_common: "Biasa", tier_rare: "Langka", tier_epic: "Epik", tier_legend: "Legendaris", tier_myth: "Mitos",
  fx_trail: "Jejak cahaya", fx_aura_spark: "Aura percikan emas", fx_aura_ember: "Aura bara api", fx_aura_frost: "Aura kristal es", fx_aura_petal: "Aura kelopak sakura",
  fx_aura_shadow: "Aura asap bayangan", fx_aura_star: "Aura bintang", fx_aura_bolt: "Petir nyambar", fx_aura_flame: "Lidah api naga", fx_aura_prism: "Aura pelangi",
  fx_anim: "Pola bergerak", fx_glow: "Cahaya bawah", fx_burst: "Ledakan pas meluncur", fx_win: "Pilar cahaya pas menang",
  change: "Ganti", chooseType: "Tipe gasing", mySkins: "Koleksiku ({n})", paintShop: "Cat Kustom",
  paintDesc: "Warnai sendiri cincin serang, cakram, dudukan, sama pengunci atasnya. Pilih juga hasil akhirnya: kilap, doff, logam, atau bening.",
  unlockPaint: "Buka Cat Kustom", useCustom: "Pakai gasing cat kustom", finish: "Hasil akhir",
  part_ring: "Cincin serang", part_disk: "Cakram beralur", part_base: "Dudukan & ujung", part_cap: "Pengunci atas",
  fin_glossy: "Kilap", fin_matte: "Doff", fin_metal: "Logam", fin_clear: "Bening",
  type_attack: "Serang", type_defense: "Bertahan", type_stamina: "Tahan Lama", type_balance: "Seimbang",
  typed_attack: "Ujung karet lebar. Pas miring, ujungnya menggelinding jadi gasing lari muter-muter dan ngejar lawan. Pukulannya keras, tapi putarannya cepat habis.",
  typed_defense: "Ujung bola yang berat. Betah di tengah dan kuat nahan pukulan, tapi kalah awet dari Tahan Lama.",
  typed_stamina: "Ujung runcing dan licin. Hampir diam di tempat dan muternya paling lama, tapi gampang dijatuhin tipe Serang.",
  typed_balance: "Ujung semi-datar. Bisa gerak, lumayan awet, lumayan kuat.",
  typeTip_attack: "Lawannya tipe Serang: pakai Bertahan, atau jauh-jauh dari celah dinding.", typeTip_defense: "Lawannya tipe Bertahan: pakai Tahan Lama, tungguin aja putarannya habis.",
  typeTip_stamina: "Lawannya tipe Tahan Lama: pakai Serang, pukul dia ke arah celah.", typeTip_balance: "Lawannya tipe Seimbang: yang luncurannya sempurna biasanya menang.",
  rps: "Serang > Tahan Lama > Bertahan > Serang. Seimbang di tengah-tengah.",
  st_power: "Pukulan", st_def: "Pertahanan", st_stam: "Daya tahan", st_weight: "Berat", st_move: "Lincah",
  sp_attack: "Serang", sp_defense: "Benteng", sp_stamina: "Napas Kedua", sp_balance: "Pusaran",
  spd_attack: "melesat nabrak lawan terdekat, pukulannya ×1,5.", spd_defense: "jadi 2× lebih berat selama 3 dtk dan nggak bisa terlempar keluar.",
  spd_stamina: "putarannya pulih +150 dan nggak goyang lagi.", spd_balance: "ketarik ke tengah, putaran +70, pukulannya ×1,5 sebentar.",
  sp_used: "{n}: {s}!",
  editProfile: "✏️ Ubah profil", achTitle: "Pencapaian ({a}/{b})",
  nickMin: "Nickname minimal 3 huruf ya", nickTaken2: "Nickname-nya udah dipakai", saved: "Profil udah disimpan", editTitle: "Ubah profil",
  nick: "Nickname", bio: "Bio", country: "Negara", checkingNick: "Ngecek nickname…", save: "Simpan",
  music: "Musik", noSongs: "Belum ada lagu", off: "Mati", on: "Nyala", m_chill: "Lo-fi", m_lounge: "Jazz", m_acoustic: "Akustik", m_mine: "Laguku",
  mShuffle: "Acak", mRepeatAll: "Ulang semua", mRepeatOne: "Ulang lagu ini", mRepeatOff: "Nggak diulang", mPrev: "Sebelumnya", mNext: "Berikutnya", mPlay: "Putar", mPause: "Jeda",
  songsN: "{n} lagu", tapToPlay: "ketuk judulnya buat putar",
  saving: "Nyimpan…", addSong: "+ Tambah lagu", nextSong: "⏭ Berikutnya", t_chill: "Lo-fi Santai", t_lounge: "Lounge Jazz", t_acoustic: "Akustik",
  language: "Bahasa", quality: "Kualitas grafis", nextGame: "Berlaku mulai permainan berikutnya", q_low: "Hemat", q_med: "Sedang", q_high: "Tinggi",
  qualityNote: "Tinggi: ada bayangan gasing & resolusi penuh. Hemat: tanpa kaca bening & efek dikurangi, cocok buat HP lama atau hemat baterai.", sfxVol: "Volume efek suara",
  vibrate: "Getar", vibrateSub: "Getar pas meluncur, tabrakan keras & keluar arena", camAssist: "Kamera bantu", camAssistSub: "Kamera balik sendiri ke sisimu tiap ronde",
  hints: "Petunjuk", hintsSub: "Tampilin petunjuk di bawah layar",
  you: "Kamu", load3dFail: "Gagal muat 3D: {e}", r_resign: "Menyerah", r_left: "Lawan keluar",
  dayRecord: "Rekor harianmu! Skornya udah dikirim ke papan harian.", tryAgainScore: "Coba lagi biar skornya lebih tinggi",
  newRecord: "Rekor baru!", youWin: "Kamu Menang!", youLose: "Kamu Kalah", draw: "Seri",
  othersLeft: "Pemain lain udah keluar", oppLeft: "Lawan keluar dari pertandingan", resigned: "{n} menyerah", opponent: "Lawan",
  loadingArena: "Nyiapin arena…", resetCam: "Balikin kamera", pause: "Jeda", resume: "Lanjut main",
  controlsHelp: "Waktu bidik: geser jari di arena buat pindahin posisi luncur. Waktu tarung: geser layar buat muter kamera, cubit buat zoom.",
  sound: "Suara: {s}", resign: "Menyerah", endGame: "Udahan", exitMenu: "Keluar ke menu", rating: "rating", ratingTier: "Rating {r} · {t}",
  levelUp: "Naik ke Level {n}! +100 🪙", achGot: "🏅 Pencapaian: {a}", nextLevel: "Level berikutnya →", backLobby: "Balik ke lobi",
  tryAgain: "Coba lagi", playAgain: "Main lagi", mainMenu: "Menu utama", playerLeft: "{n} keluar dari permainan", player: "Pemain",
  rulesTitle: "Aturan", tabGame: "Permainan", onlineNoPause: "Permainan online tetap jalan walau menu ini dibuka.",
  chatBtn: "Chat", chatPh: "Tulis pesan…", chatSend: "Kirim", chatE2e: "terenkripsi", chatWait: "Kunci chat lagi disiapin, coba lagi sebentar",
  chatEmpty: "Belum ada pesan. Sapa yang lain yuk!", chatMute: "Bisukan chat", chatUnmute: "Nyalain chat", chatMuted: "Chat dari pemain lain dibisukan",
  chatQ1: "Halo! 👋", chatQ2: "Semoga beruntung!", chatQ3: "Dikit lagi! 😱", chatQ4: "Pukulan mantap!", chatQ5: "Ayo terus muter! 🌀", chatQ6: "GG! Main lagi?",
  roundN: "Ronde {n}", aimHint: "Pilih posisi & gaya luncur", go: "LUNCUR!", aimTitle: "Bidik luncuran",
  aimDrag: "Geser jari di arena buat pindah posisi.", readyBtn2: "Siap meluncur", readyWait: "✓ Siap, nunggu lawan (ketuk buat ganti)",
  st_straight: "Lurus", st_bank: "Miring", st_soft: "Lembut",
  styled_0: "Lurus: mendarat lalu jalan ke tengah. Seimbang.", styled_1: "Miring: meluncur ke samping & muterin arena. Cocok buat nyerang.", styled_2: "Lembut: mendarat dekat tengah, dapat bonus putaran sedikit. Cocok buat tahan lama.",
  getReady: "Tekan & tahan di sini", pullNow: "TEKAN & LEPAS!", pulled: "Meluncur!", pullHelp: "Tahan sampai meternya MAX, terus lepas pas muncul LUNCUR!. Kalau dilepas sebelum LUNCUR!, itu pelanggaran dan putarannya dikurangi.",
  charging: "Ngisi tenaga…", holdFull: "MAX! Tahan dulu…", releaseNow: "LEPAS!", foul: "Kecepetan! Putarannya dikurangi", foulShort: "Pelanggaran: kecepetan",
  perfect: "Luncuran sempurna! Dapat bonus putaran", perfectN: "SEMPURNA · {n}%", powerN: "Tarikan {n}%",
  hAim: "Geser di arena buat posisi, pilih gaya, lalu tekan Siap", hAimLocal: "Pilih gaya masing-masing, lalu tekan Siap", hWait: "Nunggu pemain lain…",
  hPull: "Tekan & tahan peluncur, lepas pas LUNCUR!", hPullNow: "Lepas sekarang!", hSpecial: "Meter jurus penuh! Tekan tombol jurusnya",
  fin_out: "KELUAR ARENA!", fin_spin: "PUTARAN HABIS!", fin_judge: "KEPUTUSAN JURI", fin_draw: "SERI!", ptsTo: "+{p} poin buat {n}", noPoints: "Nggak ada yang dapat poin",
  outBy: "{n} terlempar keluar!", winsN: "{n} menang!", rivalN: "Penantang {n}", challenger: "Penantang", waveN: "Penantang #{n}",
  st_outShort: "keluar", st_downShort: "jatuh", seconds: "detik", notLaunched: "belum meluncur",
  spinSec: "{n} detik", recordSec: "Rekor: {n} dtk", koN: "{n} KO",
  n_extra: "{n} gasing sekaligus", n_shallow: "Arena dangkal", n_deep: "Arena dalam", n_nopocket: "Dindingnya nggak ada celah", n_wide: "Celahnya lebar",
  n_slick: "Lantai licin", n_grip: "Lantai kesat", n_wind: "Ada angin kipas", n_target: "Target {n} poin", n_std: "Aturan biasa",
  w0: "Teras Rumah", wd0: "Belajar adu gasing bareng anak-anak tetangga.", w1: "Taman Kota", wd1: "Ada arena dangkal, arena dalam, sama celah lebar.",
  w2: "Pusat Game", wd2: "Tarung 3 gasing sekaligus, lantai licin, arena tanpa celah.", w3: "Klub Gasing", wd3: "Anak klub yang jago, angin kipas, dan arena kayu.",
  w4: "Turnamen Nasional", wd4: "Lawan paling jago, gasingnya langka, jurusnya selalu pas waktunya.",
  tier0: "Perunggu", tier1: "Perak", tier2: "Emas", tier3: "Platinum", tier4: "Berlian",
  ach_first_launch: "Luncuran Pertama", achd_first_launch: "Luncurin gasing pertamamu", ach_first_win: "Menang Pertama", achd_first_win: "Menang satu pertandingan",
  ach_perfect10: "Tangan Kilat", achd_perfect10: "10 kali luncur sempurna", ach_outs10: "Tukang Lempar", achd_outs10: "10 kali bikin lawan Keluar Arena",
  ach_outs100: "Perusak Arena", achd_outs100: "100 kali bikin lawan Keluar Arena", ach_hits500: "Benturan Logam", achd_hits500: "500 kali tabrakan",
  ach_spin40: "Nggak Ada Matinya", achd_spin40: "Muter 40 detik di Uji Putar", ach_ko5: "Tembok Baja", achd_ko5: "5 KO di Tantangan Harian",
  ach_pvp1: "Duel Pertama", achd_pvp1: "Menang lawan pemain online", ach_pvp10: "Penantang", achd_pvp10: "10 kali menang online",
  ach_world2: "Jagoan Teras", achd_world2: "Buka tempat ke-2 di Karier", ach_world5: "Juara Nasional", achd_world5: "Tamatin semua level Karier",
  ach_stars60: "Bintang Arena", achd_stars60: "Kumpulin 60 bintang", ach_gold: "Kelas Emas", achd_gold: "Capai rating Emas",
  ach_collector: "Kolektor", achd_collector: "Punya 8 skin gasing", ach_legend: "Barang Langka", achd_legend: "Punya skin Legendaris atau Mitos",
  sk_standar: "Perak Standar", skd_standar: "Gasing bawaan: cincin perak, pengunci emas.",
  sk_merah: "Merah Api", skd_merah: "Merah nyala, cakramnya logam.", sk_biru: "Biru Laut", skd_biru: "Biru tua, dudukannya putih.",
  sk_hijau: "Hijau Daun", skd_hijau: "Hijau segar, penguncinya putih.", sk_kuning: "Kuning Petir", skd_kuning: "Kuning terang dipadu hitam.",
  sk_hitam: "Hitam Pekat", skd_hitam: "Hitam mengilap, ada aksen merahnya.", sk_putih: "Salju Putih", skd_putih: "Putih bersih, aksen biru muda.",
  sk_ungu: "Ungu Senja", skd_ungu: "Ungu cerah, penguncinya merah muda.",
  sk_bening: "Kristal Bening", skd_bening: "Plastik bening beneran: cahayanya tembus dan membias.", sk_neon: "Neon Hijau", skd_neon: "Plastik neon yang nyala di arena gelap.",
  sk_loreng: "Loreng", skd_loreng: "Corak loreng doff ala tentara.", sk_tembaga: "Tembaga", skd_tembaga: "Cincin logam tembaga yang hangat.",
  sk_marmer: "Marmer", skd_marmer: "Pola marmer berurat, aksennya emas.", sk_balap: "Balap", skd_balap: "Putih mengilap, garis balapnya merah-hitam.",
  sk_krom: "Krom Cermin", skd_krom: "Semua bagiannya krom, sampai arena kepantul.", sk_karbon: "Serat Karbon", skd_karbon: "Anyaman karbon dilapis pernis, aksennya merah.",
  sk_mutiara: "Mutiara", skd_mutiara: "Lapisan mutiara yang warnanya berubah pas muter.", sk_safir: "Safir", skd_safir: "Biru tembus pandang kayak batu safir.",
  sk_toksik: "Toksik", skd_toksik: "Pola sarang lebah yang berdenyut hijau.",
  sk_emas: "Emas Murni", skd_emas: "Emas berkilau, ditemani percikan emas di sekelilingnya.", sk_lahar: "Lahar", skd_lahar: "Batu gunung api dengan retakan lahar yang mengalir dan bara api.",
  sk_es: "Es Abadi", skd_es: "Kristal es bening yang berkilau, nebar serpihan salju.", sk_sakura: "Badai Sakura", skd_sakura: "Bunga sakura berguguran ngikutin putarannya.",
  sk_bayangan: "Bayangan", skd_bayangan: "Hitam pekat, dikelilingi asap ungu yang menari.",
  sk_galaksi: "Galaksi", skd_galaksi: "Ada nebula yang muter di dalam gasingnya, bintang berkelip, jejaknya kayak di luar angkasa.", sk_petir: "Plasma Petir", skd_petir: "Urat plasma yang dialiri listrik, petirnya nyambar-nyambar.",
  sk_naga: "Naga Api", skd_naga: "Sisik api yang nyala, dikelilingi lidah api naga.", sk_prisma: "Prisma Hologram", skd_prisma: "Hologram pelangi yang warnanya berubah dari tiap sudut.",
  sk_custom: "Cat Kustom", skd_custom: "Gasing yang kamu warnai sendiri di Garasi.",
  ar_klasik: "Arena Klasik", ard_klasik: "Mangkuk plastik abu-abu kayak di turnamen.", ar_bening: "Arena Kaca", ard_bening: "Mangkuknya bening, lantai di bawahnya kelihatan.",
  ar_kayu: "Arena Kayu", ard_kayu: "Mangkuk kayu bubut yang dipernis.", ar_baja: "Arena Baja", ard_baja: "Mangkuk baja, bunyi tabrakannya makin mantap.",
  ar_neon: "Arena Neon", ard_neon: "Lantai sarang lebah yang nyala, plus cincin neon.",
  tabModels: "Model",
  shopModelNote: "Model mengubah bentuk & sifat fisik gasing: ukuran, berat, sebaran berat, gerigi, dan pantulan. Skin apa pun bisa dipakai di semua model.",
  modelSpec: "Diameter {r} cm · berat ±{m} g",
  chooseModel: "Model gasing",
  moreModels: "Model lain",
  md_lebah: "Lebah Perak",
  mdd_lebah: "Model asli dari cetakanmu. Seimbang di semua hal.",
  md_bintang: "Bintang",
  mdd_bintang: "Lima sudut tajam, pukulannya lumayan keras.",
  md_mahkota: "Mahkota",
  mdd_mahkota: "Delapan gigi kecil dan agak berat. Awet dan stabil.",
  md_taring: "Taring",
  mdd_taring: "Tiga taring melengkung yang menggigit. Paling kuat buat nyerang, tapi gampang mental.",
  md_perisai: "Perisai",
  mdd_perisai: "Bulat tebal dan berat. Pukulan lawan kayak ditelan, jarang mental.",
  md_piringan: "Piringan",
  mdd_piringan: "Lebar dan tipis, beratnya di pinggir. Muternya paling awet.",
  md_sayap: "Sayap",
  mdd_sayap: "Dua sayap panjang. Jangkauan luas, pukulan keras, tetap awet.",
  lay_aman: "Arena dalam, 2 celah sempit",
  lay_standar: "Arena standar, 3 celah",
  lay_tornado: "Ada punggung tornado",
  lay_dangkal: "Arena dangkal, 4 celah",
  lay_ekstrem: "Arena ekstrem: dangkal, 4 celah lebar",
  ar_batu: "Arena Batu",
  ard_batu: "Mangkuk batu kasar kayak di taman.",
  ar_es: "Arena Es",
  ard_es: "Es bening yang berkilau.",
  ar_lahar: "Arena Lahar",
  ard_lahar: "Batu gunung api dengan lahar yang mengalir.",
  ar_emas: "Arena Emas",
  ard_emas: "Arena juara, berlapis emas.",
  ach_models4: "Montir",
  achd_models4: "Punya 4 model gasing",
  roomArena: "Bentuk arena", hostPicks: "dipilih tuan rumah", arenaTheme: "Tema: {n} (punya tuan rumah, ganti di Toko → Arena)", layn_aman: "Aman", layn_standar: "Standar", layn_tornado: "Tornado", layn_dangkal: "Dangkal", layn_ekstrem: "Ekstrem",
  changeTop: "Ketuk buat ganti model & tipe",
};
export type Key = keyof typeof idDict;

/** nama lawan komputer per bahasa (30 level) + cadangan bila sama dengan nama pemain */
const idOpp = {
  opp: ["Adik Raka", "Dimas", "Putri", "Bang Ucok", "Mbak Lia", "Om Joko", "Fajar", "Rini", "Mas Bayu", "Kevin", "Teh Euis", "Koh Andi",
    "Nadia", "Penjaga Arcade", "Si Kipas", "Ratu Neon", "Jagoan Mal", "Bos Arcade", "Pak Ketua Klub", "Sinta", "Opa Han", "Kapten Angin", "Tangan Besi", "Si Kembar",
    "Si Kilat", "Badai Timur", "Raja Pusaran", "Ratu Es", "Juara Bertahan", "Legenda Nasional"],
  oppAlt: ["Pak Budi", "Bu Wati", "Mas Tono", "Mbak Ayu", "Bang Jali", "Kak Rara"],
};

type Dict = Record<string, unknown>;
const DICTS: Record<Lang, Dict> = { id: { ...idDict, ...idOpp }, en, es, pt, fr, de, it, ru, tr, vi, th, zh, ja, ko } as any;

let cur: Lang = "id";
let playerName = "";
export const getLang = () => cur;
export function setLang(l: Lang) { if (DICTS[l]) { cur = l; try { document.documentElement.lang = l; } catch { /* abaikan */ } } }
export function setPlayerName(n: string) { playerName = (n || "").trim().toLowerCase(); }

export function t(k: Key | string, p?: Record<string, string | number>): string {
  let s = (DICTS[cur] as any)[k];
  if (typeof s !== "string") s = (DICTS.en as any)[k];
  if (typeof s !== "string") s = (idDict as any)[k];
  if (typeof s !== "string") return k;
  if (p) s = s.replace(/\{(\w+)\}/g, (m: string, x: string) => (p[x] != null ? String(p[x]) : m));
  return s;
}

/** nama lawan komputer level ke-i (bahasa aktif). Kalau sama dengan nama pemain, pakai nama cadangan
    (nama komputer tidak pernah "memakai" nickname: pemain tetap bebas memakai nama apa pun). */
export function aiName(i: number): string {
  const d = DICTS[cur] as any;
  const list: string[] = Array.isArray(d.opp) && d.opp.length >= 30 ? d.opp : idOpp.opp;
  const alt: string[] = Array.isArray(d.oppAlt) && d.oppAlt.length ? d.oppAlt : idOpp.oppAlt;
  const name = list[i] || list[0];
  if (!playerName || name.toLowerCase() !== playerName) return name;
  return alt.find((a) => a.toLowerCase() !== playerName) || name + " (AI)";
}

/** tebak bahasa dari perangkat */
export function detectLang(): Lang {
  try {
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).map((l) => (l || "").toLowerCase());
    for (const l of list) {
      const b = l.split("-")[0];
      if (b === "ms") return "id";
      if (b === "zh") return "zh";
      if (LANGS.some((x) => x.code === b)) return b as Lang;
    }
  } catch { /* abaikan */ }
  return "en";
}
export const isLang = (v: unknown): v is Lang => typeof v === "string" && LANGS.some((l) => l.code === v);

/** daftar kunci (untuk pemeriksaan kelengkapan terjemahan) */
export const KEYS = Object.keys(idDict);
