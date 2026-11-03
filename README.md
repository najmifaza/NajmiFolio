# Najmi Folio

![Status](https://img.shields.io/badge/Status-Active-brightgreen?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-16.0.10-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19.2.0-61DAFB?style=for-the-badge&logo=react)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma)

Portofolio pribadi **Adridinan Najmi Faza** (Web Developer, mahasiswa Informatika Universitas Jenderal Soedirman) sekaligus **CMS admin** untuk mengelola seluruh isinya. Semua konten (profil, pengalaman, studi, skill, sertifikat, proyek) dibaca dari PostgreSQL melalui Prisma dan dapat diedit dari dashboard `/admin` tanpa deploy ulang.

---

## Fitur

### Situs publik

- **Home** — hero, sosial link, proyek unggulan, GitHub contribution calendar, form kontak (web3forms).
- **About** — profil, pengalaman kerja, riwayat studi, skill group, dengan tabel isi otomatis.
- **Projects** — daftar proyek + halaman detail (`/project/[slug]`) dengan konten MDX, galeri gambar, link demo & GitHub.
- **Licenses** — galeri sertifikat.
- **Pesan anonim** — room publik di `/{slug}` yang bisa dibuka/ditutup dengan jadwal (`openAt`/`closeAt`), lengkap dengan status indikator.
- **OG image dinamis** — `/api/og/generate` merender kartu 1280×720 dengan font Geist.
- **SEO** — metadata per locale, JSON-LD (Person + WebSite), `sitemap.xml` dua bahasa, `robots.txt`, canonical + `hreflang`.
- **i18n ID/EN** — satu route tree `[locale]`, URL default tanpa prefix.

### Dashboard admin (`/admin`)

Manager terpisah untuk: **Profile**, **Projects**, **Experiences**, **Studies**, **Skills**, **Certificates**, dan **Message Rooms** (inbox pesan anonim).

- Upload media langsung ke Supabase Storage (validasi magic bytes, maks 10 MB).
- **Auto-translate** teks ID→EN via MyMemory, mempertahankan struktur markdown (heading, list, blockquote, kode).
- Reorder entri (naik/turun) dengan urutan tersimpan di kolom `order`.
- Setiap aksi tulis mem-`invalidate` cache konten sehingga perubahan langsung tampil.

---

## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js 16 (App Router, React Server Actions), React 19 |
| Bahasa | TypeScript (strict), path alias `@/*` |
| UI | Once UI System Core 1.5.6 (+ patch lokal), SCSS Modules |
| Data | Prisma 6 + PostgreSQL (Supabase), `DIRECT_URL` untuk migrasi |
| Media | Supabase Storage (fallback: `ASSETS_UPLOAD_URL` legacy) |
| Konten | MDX (`next-mdx-remote` + `remark-gfm`), heading anchor via `transliteration` |
| Kualitas | Biome (lint + format), `tsc --noEmit`, 3 self-check script `tsx`, lint-staged hook |

---

## Struktur Proyek

```text
├── prisma/
│   ├── schema.prisma      # Profile, Experience, Study, SkillGroup, Certificate, Project, MessageRoom (+ translations)
│   └── seed.ts            # Seed data awal (memakai peta aset CDN)
├── scripts/
│   ├── auth.check.mts     # Self-check token & fail-closed
│   ├── ssrf.check.mts     # Self-check blokir IP/privat/metadata
│   ├── upload.check.mts   # Self-check deteksi tipe file dari magic bytes
│   ├── migrate-assets.ts  # Migrasi aset lama ke CDN/host aset
│   └── sanitize-db-now.ts # Perbaikan konten markdown di DB
├── src/
│   ├── app/
│   │   ├── [locale]/      # Halaman publik (home, about, project, licenses, room anonim)
│   │   ├── admin/         # Login + dashboard CMS (manager & form per entitas)
│   │   ├── api/           # authenticate, check-auth, og/fetch, og/generate, og/proxy
│   │   ├── sitemap.ts     # Sitemap ID + EN
│   │   └── robots.ts
│   ├── components/        # Header, Footer, ThemeToggle, LanguageToggle, MDX, ProjectCard, dll.
│   ├── lib/               # prisma, auth, ssrf, assetsUploader, locale-path
│   ├── resources/         # once-ui.config.ts, i18n (id.tsx / en.tsx), icons
│   ├── services/          # contentService, projectService, translatorService
│   ├── types/             # Tipe config & konten
│   ├── utils/             # Helper format & query post
│   └── middleware.ts      # Guard /admin, routing locale, deteksi Geo-IP
└── package.json
```

---

## Menjalankan Lokal

### Prasyarat

- Node.js 20+
- Database PostgreSQL (lokal atau Supabase)
- Bucket Supabase Storage (opsional; media bisa diarahkan ke host aset legacy)

### Langkah

```bash
git clone https://github.com/najmifaza/najmifolio.git
cd najmifolio
npm install                  # menjalankan prisma generate + patch-package
cp .env.example .env.local   # isi kredensial DB, storage, dan password admin
npx prisma db push           # belum ada folder migrations; db push untuk menyamakan schema
npx prisma db seed           # opsional: isi data awal
npm run dev                  # http://localhost:3000
```

---

## Environment Variables

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | ya | Koneksi pooler (pgbouncer) untuk runtime |
| `DIRECT_URL` | ya | Koneksi langsung untuk Prisma migrate/push |
| `PAGE_ACCESS_PASSWORD` | ya | Password login admin. Tanpa ini, auth **fail-closed** (semua akses admin ditolak) |
| `SUPABASE_URL` | untuk upload | Dipakai server (upload + `remotePatterns` gambar) |
| `NEXT_PUBLIC_SUPABASE_URL` | untuk upload | Padanan yang terlihat browser, samakan nilainya |
| `SUPABASE_SERVICE_ROLE_KEY` | untuk upload | Kunci tulis ke Supabase Storage |
| `SUPABASE_STORAGE_BUCKET` | tidak | Default `bucket_portofolio` |
| `ASSETS_UPLOAD_URL`, `ASSETS_BEARER_TOKEN` | tidak | Host aset legacy, hanya dipakai bila Supabase Storage kosong |
| `NEXT_DIST_DIR` | tidak | Override direktori build (default `.next`) |

---

## Scripts

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm start` | Jalankan hasil build |
| `npm run lint` | `biome check .` |
| `npm run format` | `biome format --write .` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Jalankan 3 self-check (auth, SSRF, upload) |
| `npx prisma db seed` | Seed database via `tsx prisma/seed.ts` |

Commit di-format otomatis oleh lint-staged (Biome) via `.lintstagedrc.js`.

---

## Autentikasi & Keamanan

- Login di `/admin/login` → `POST /api/authenticate`, dibatasi **5 percobaan/menit per IP**.
- Password dibandingkan constant-time (`safeEqual`), lalu diterbitkan cookie `authToken` berisi `timestamp.nonce.HMAC-SHA256`, `httpOnly` + `secure` (produksi) + `sameSite=lax`, berlaku 7 hari.
- `src/middleware.ts` memverifikasi token sebelum halaman `/admin` disentuh; `verifyAuth()` dicek ulang di setiap server action.
- `PAGE_ACCESS_PASSWORD` hilang ⇒ verifikasi token gagal (tidak ada fallback hardcoded).
- **SSRF guard** (`src/lib/ssrf.ts`) untuk `/api/og/fetch` dan `/api/og/proxy`: resolve DNS tiap hop, redirect manual, blokir loopback/privat/link-local/CGNAT/metadata cloud, IPv4 alternatif (desimal/hex/oktal), dan trailing-dot hostname; batas ukuran respons + timeout total.
- Proxy gambar hanya melewatkan respons `Content-Type: image/*` dan memasang `X-Content-Type-Options: nosniff`.
- Security headers global dari `next.config.mjs`: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS.
- Upload media divalidasi dari **magic bytes** (PNG/JPEG/GIF/WEBP/PDF/WebM/MP4), bukan ekstensi, maks 10 MB; body server action dibatasi `10mb`.

---

## i18n

- Route hanya didefinisikan sekali di `src/app/[locale]/`.
- Bahasa default **id** disajikan tanpa prefix (`/about`) — middleware me-rewrite ke `/id/about`; `/id/*` yang diakses langsung akan dialihkan ke bentuk tanpa prefix.
- Bahasa Inggris memakai prefix `/en/*`.
- Pilihan bahasa disimpan di cookie `NEXT_LOCALE`; kunjungan pertama ke `/` dideteksi via geo-IP (`x-vercel-ip-country`).

## Cache Konten

Konten DB di-cache in-memory: kamus konten 1 menit, daftar/detail proyek 5 menit, plus `revalidate = 300` pada layout. Cache disimpan di `globalThis` dan dibersihkan setiap aksi CMS (`invalidateContentCache` / `invalidateProjectCache`). Bila DB sedang tidak tersedia, aplikasi menyajikan cache terakhir atau kamus statis di `src/resources/i18n/`.

---

## Deploy

Target produksi: **Vercel** + **Supabase**.

- Domain utama `https://www.najmifaza.my.id` (`baseURL` di `src/resources/once-ui.config.ts`); host lama `najmifolio.vercel.app` di-301 redirect oleh `next.config.mjs`.
- Set seluruh environment variable di dashboard Vercel sebelum build, lalu `npx prisma db push` (atau `prisma migrate deploy` bila sudah ada migration) terhadap database produksi.
- `patch-package` wajib ikut ter-install (`patches/@once-ui-system+core+1.5.6.patch`) — dijalankan otomatis oleh `postinstall`.

---

© 2026 Adridinan Najmi Faza. Built with passion and code.
