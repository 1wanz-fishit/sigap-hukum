# Sigap Hukum PKBH UINSSC

Aplikasi Pusat Konsultasi dan Bantuan Hukum (PKBH) Universitas Islam Negeri Siber Syekh Nurjati Cirebon (UINSSC).
Repositori monorepo terpadu yang menggabungkan **Backend API (Laravel 11)** dan **Frontend Mobile App (Expo / React Native)**.

---

## ?? Struktur Repositori

`
sigap-hukum/
+-- app/                  # Laravel Backend: Controllers, Models, Services, Middleware
+-- bootstrap/            # Laravel App bootstrap & config
+-- config/               # Konfigurasi Laravel (CORS, Sanctum, Kampus, DB)
+-- database/             # Migrasi DB, Seeder (Akun Resmi, Struktur PKBH), Factories
+-- public/               # Entrypoint web server & aset publik
+-- routes/               # Rute API (v1 & umum)
+-- storage/              # Berkas unggahan (KTP, SKTM, Berkas Perkara, Dokumentasi)
+-- tests/                # Automated Tests (Feature tests anti-bot, form, alur, dll)
¦
+-- frontend/             # Mobile Application (Expo / React Native)
¦   +-- assets/           # Logo resmi PKBH & UINSSC, ikon, ilustrasi alur
¦   +-- poster/           # Berkas poster publikasi & infografis aplikasi
¦   +-- src/
¦   ¦   +-- api/          # Integrasi Axios client, auth, pengajuan, laporan, dll
¦   ¦   +-- components/   # Komponen UI: DynamicForm, CaptchaCheckbox, DatePicker, dll
¦   ¦   +-- context/      # AuthContext & NotifContext
¦   ¦   +-- navigation/   # RootNavigator, PelaporTabs, AdminTabs, SuperAdminTabs
¦   ¦   +-- screens/      # Layar Pelapor, Admin Relawan/Pengurus, Super Admin
¦   ¦   +-- theme.js      # Sistem desain warna & tipografi resmi PKBH
¦   ¦   +-- utils/        # PDF Generator (Bundel & Formulir), image/file picker
¦   +-- App.js            # Entrypoint frontend
¦   +-- app.json          # Konfigurasi Expo SDK
¦   +-- package.json      # Dependensi frontend React Native
¦
+-- .gitignore            # Konfigurasi ignore gabungan
+-- README.md             # Panduan proyek
`

---

## ?? Panduan Menjalankan Sistem

### 1. Menjalankan Backend (Laravel 11)

**Prasyarat:**
- PHP >= 8.2
- Composer
- MySQL (XAMPP / Laragon)

**Langkah:**
1. Nyalakan service MySQL di XAMPP/Laragon.
2. Konfigurasi file .env:
   `env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=sigap_hukum
   DB_USERNAME=root
   DB_PASSWORD=
   `
3. Pasang dependensi PHP (jika baru di-clone):
   `ash
   composer install
   `
4. Jalankan migrasi dan seeder awal:
   `ash
   php artisan migrate --seed
   `
5. Buat tautan storage berkas:
   `ash
   php artisan storage:link
   `
6. Jalankan server lokal:
   `ash
   php artisan serve --host=0.0.0.0 --port=8000
   `

---

### 2. Menjalankan Frontend (Expo Mobile App)

**Prasyarat:**
- Node.js >= 18
- Aplikasi Expo Go pada smartphone Android / iOS

**Langkah:**
1. Masuk ke folder frontend:
   `ash
   cd frontend
   `
2. Pasang dependensi Node.js:
   `ash
   npm install
   `
3. Sesuaikan alamat IP laptop Anda di rontend/src/config.js (IP_WIFI atau via Server Config modal pada aplikasi).
4. Jalankan Expo dev server:
   `ash
   npx expo start -c
   `
5. Pindai QR Code menggunakan aplikasi **Expo Go** di smartphone Anda (pastikan berada dalam jaringan Wi-Fi yang sama).

---

## ?? Akun Bawaan (Default Seeder)

| Peran (Role) | Email | Password |
|---|---|---|
| **Super Admin** | superadmin@sigaphukum.test | password |
| **Admin Pengurus** | pengurus@sigaphukum.test | password |
| **Admin Relawan 1** | elawan1@sigaphukum.test | password |
| **Admin Relawan 2** | elawan2@sigaphukum.test | password |

---

## ?? Lisensi & Hak Cipta
Hak Cipta © 2026 Pusat Konsultasi dan Bantuan Hukum (PKBH) Universitas Islam Negeri Siber Syekh Nurjati Cirebon (UINSSC).
