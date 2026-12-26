# Web Performance Audit — najmifolio (magic-portfolio-next.js)

> Artifacts used: **none — source analysis only** (+ existing `.next` build artifacts on disk for chunk sizes; not a lab run)
> Framework / stack detected: **Next.js 16 App Router (Turbopack), React 19, @once-ui-system/core, Prisma MySQL, next/font (Geist)**
> Semua finding = **potential impact**, bukan pengukuran. Tanggal audit: 2026-12-26.

## Scorecard

| Metric | Value | Source | Target | Status |
|--------|-------|--------|--------|--------|
| LCP | not measured | — | ≤ 2.5s | — |
| INP | not measured | — | ≤ 200ms | — |
| CLS | not measured | — | ≤ 0.1 | — |
| Lighthouse Performance | not measured | — | ≥ 90 | — |

## Summary

- Critical: 2
- High: 5
- Medium: 5
- Low: 4

## Checklist Pekerjaan

Status: 11 dari 16 finding sudah diperbaiki (F3, F4, F6, F8, F9, F11, F12, F13, F14, F15, F16). Sisa F1, F2, F5, F7, F10 — semuanya butuh keputusan desain/dependency. Diverifikasi: biome/typecheck/test/build lolos.
Item `[x]` di bagian bawah = praktik yang **sudah benar** di kode saat ini.

### Critical
- [ ] **F1** — Lepas `RevealFx` dari elemen above-the-fold (hero headline/subline/CTA, Background, gambar project pertama)
- [ ] **F2** — Turunkan first-load JS home dari ~325KB gz ke < 200KB gz

### High
- [x] **F3** — `GitHubCalendar`: placeholder `minHeight: 160px` sebelum mounted (anti-CLS), `MutationObserver` callback di-batch via `requestAnimationFrame` dan berhenti setelah timer 1s, `dns-prefetch` ke `api.github.com`. Catatan: fetch client ke `api.github.com` tetap (tidak pindah server component)
- [x] **F4** — `ProjectCard`: prop `content` → `hasContent: boolean`; `Projects.tsx:42` kirim `Boolean(post.content.trim())`
- [ ] **F5** — `/project`: pagination / `take` pada daftar project
- [x] **F6** — `TimeDisplay`: formatter di-cache di `Map` module-level (`Header.tsx:20`), interval pause saat `document.hidden`. Catatan: interval tetap 1s (detik dipertahankan supaya tampilan tak berubah) — opsi 30s tidak diambil
- [ ] **F7** — Ganti `transition: "all"` → `"micro"`; hapus `backdrop-filter: blur` di header sticky

### Medium
- [x] **F8** — `sizes` di about diperbaiki: `sizes="160px"` (`AboutClient.tsx:97`), `sizes={`${image.width}px`}` (`:405`)
- [x] **F9** — `/api/og/generate`: `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` (`route.tsx:130`) + cache `ArrayBuffer` font di module scope (`route.tsx:7`)
- [ ] **F10** — Pecah `AboutClient` (client component satu halaman) jadi server component + pulau client kecil
- [x] **F11** — `layout.tsx`: `dns-prefetch` + `preconnect crossOrigin=anonymous` ke `https://api.iconify.design`. Catatan: ikon dari DB tetap dirender via Iconify runtime (tidak dibatasi ke set lokal)
- [x] **F12** — `layout.tsx:149` `<link rel="preconnect" href={origin} />` ke origin `ASSETS_UPLOAD_URL` (guard try/catch)

### Low
- [x] **F13** — `translations: { where: { locale: { in: [locale, "id"] } } }` (`projectService.ts:87,104`). Catatan: fallback `id` sengaja dipertahankan, bukan filter satu locale
- [x] **F14** — Speculation Rules `prerender` (`eagerness: "moderate"`) untuk `/`, `/en`, `/about`, `/en/about`, `/project`, `/en/project`, `/licenses`, `/en/licenses` di `layout.tsx`. Ini juga mempercepat switch bahasa (link toggle di-prerender saat hover). Catatan: hanya berlaku di browser Chromium
- [x] **F15** — `Mailchimp.tsx`: `debounce`, state, handler, blok form terkomentar, dan import mati dihapus
- [x] **F16** — `getDictionary(locale: Locale)` wajib, `getPostsForCurrentLocale(..., locale: Locale = "id")`, fallback `cookies()` + import dibuang, sitemap kirim `"id"`

### Sudah benar (tidak perlu diubah)
- [x] `next/font/google` dengan `subsets: ["latin"]` + `display: "swap"`
- [x] `next/image` via `Media` + `formats: ["image/avif", "image/webp"]`
- [x] `priority` untuk 2 kartu project pertama; `sizes` benar di `ProjectCard` dan `mdx.tsx`
- [x] `unstable_cache` + `updateTag` di `projectService` / `contentService`
- [x] Query DB paralel dengan `Promise.all`
- [x] `react-github-calendar` di-`dynamic(..., { ssr: false })`; GA pakai `strategy="lazyOnload"`
- [x] `next.config.mjs`: redirect 301 host lama, header keamanan, `bodySizeLimit` 10MB

### Verifikasi (belum dijalankan)
- [ ] Ukur nyata: `npx lighthouse <url> --output json --output-path lh.json`
- [ ] Isi scorecard ulang (Deep mode) dari JSON Lighthouse / PageSpeed Insights
- [ ] Pasang budget check di CI (`size-limit` atau output `next build`)

---

## Findings

### [CRITICAL] F1 — Hero & gambar project (LCP) tersembunyi sampai hydration selesai

- **Area:** Core Web Vitals
- **Location:** `src/app/[locale]/page.tsx:98,103,108,134`, `src/app/[locale]/layout.tsx` (Background dibungkus `RevealFx`), `node_modules/@once-ui-system/core/dist/components/RevealFx.js`
- **Description:** `RevealFx` render `mask-image` + `filter: blur(1rem)` dengan state `isRevealed=false` sampai `useEffect` + `setTimeout(delay*1000)` jalan. Heading headline (delay 0), subline (0.2s), CTA (0.4s), dan Carousel gambar project pertama (`revealedByDefault=false`, trigger baru true setelah mount) semua tersembunyi sampai JS hydrate. Background full-viewport juga di-blur.
- **Impact:** potential impact — LCP element baru terlihat setelah hydration + delay + transisi 300–2000ms; blur 1rem full-viewport = paint/composite mahal di mobile.
- **Recommendation:** Jangan bungkus elemen above-the-fold dengan `RevealFx`. Kalau animasi wajib: `revealedByDefault` + CSS `@keyframes` dari server-render, atau `delay={0}` hanya untuk elemen below-fold. Background: hapus `RevealFx`, pakai CSS statis.

### [CRITICAL] F2 — First-load JS home ≈ 325KB gzip

- **Area:** Loading
- **Location:** `.next/server/app/[locale]/page_client-reference-manifest.js`; `src/app/[locale]/layout.tsx:1-4`; `src/components/Providers.tsx`
- **Description:** Chunk `9fdcdddd5795a408.js` = 916KB raw / **235KB gz** (vendor once-ui + react-dom) + 7 chunk lain = **~325KB gz** untuk route home. Semua halaman publik hydrate `LayoutProvider` + `ThemeProvider` + `DataThemeProvider` + `ToastProvider` + `IconContext` dan seluruh peta ~60 ikon `react-icons` (`src/resources/icons.tsx:1-110`).
- **Impact:** potential impact — di atas budget 200KB gz; main-thread boot + parse time naik di mobile, memperparah F1 (LCP menunggu hydration).
- **Recommendation:** `dynamic()` untuk komponen berat (Carousel, GitHubCalendar sudah), pisahkan `iconLibrary` per-route (jangan import `react-icons/si` di client root), audit `ToastProvider` / `DataThemeProvider` — halaman publik tidak pakai chart/toast, jangan ikut bundle publik.

### [HIGH] F3 — GitHubCalendar: render null di SSR, lalu fetch API GitHub dari client

- **Area:** Core Web Vitals / Network
- **Location:** `src/components/GitHubCalendar.tsx:15,38,68,70-90`
- **Description:** `if (!mounted) return null` → tidak ada markup SSR dan tidak ada tinggi yang direservasi; konten muncul setelah hydration + fetch `api.github.com` (unauthenticated, 60 req/jam) → layout shift. Plus `MutationObserver({ childList, subtree })` yang di callback-nya baca `scrollWidth` lalu tulis `scrollLeft` (layout thrash) + 2 fallback timer.
- **Impact:** potential impact — CLS pada `/about`, request third-party tanpa preconnect, observer aktif terus selama subtree mutasi.
- **Recommendation:** Render placeholder dengan tinggi tetap (mis. `minHeight: 160px`) atau server-render kalender; batasi observer dengan `requestAnimationFrame` sekali jalan; preconnect `https://api.github.com` (atau pindah ke server component dengan `revalidate`).

### [HIGH] F4 — Seluruh isi MDX project dikirim ke client hanya untuk cek boolean

- **Area:** Network
- **Location:** `src/components/ProjectCard.tsx:18,29,59,67`, `src/components/project/Projects.tsx:51`
- **Description:** `content={post.content}` meneruskan body MDX penuh tiap project ke client component (props → RSC payload + JSX), padahal cuma dipakai `content?.trim()` untuk menampilkan link "Read case study".
- **Impact:** potential impact — payload halaman `/` dan `/project` membengkak sebesar total ukuran markdown semua project; memburuk seiring isi konten bertambah.
- **Recommendation:** Ganti jadi `hasContent={Boolean(post.content.trim())}`.

### [HIGH] F5 — Daftar project tanpa pagination, satu Carousel client per project

- **Area:** Rendering / Network
- **Location:** `src/components/project/Projects.tsx:22-40`, `src/components/project/ProjectCard.tsx:36`
- **Description:** `/project` render semua project; `getProjectsFromDB` ambil semua row tanpa `take`. Tiap kartu = `Carousel` client component dengan state + RevealFx + `Media`.
- **Impact:** potential impact — jumlah DOM node, hydration, dan gambar scale linear terhadap jumlah project; INP dan LCP halaman list turun.
- **Recommendation:** Tambah `take` + "load more" (atau server-side pagination); pertahankan `priority` hanya untuk 2 kartu pertama.

### [HIGH] F6 — `TimeDisplay` re-render tiap detik + bikin `Intl.DateTimeFormat` baru tiap tick

- **Area:** Rendering / JavaScript
- **Location:** `src/components/Header.tsx:20-46,197`
- **Description:** `setInterval(updateTime, 1000)` tanpa cek `document.hidden`; tiap tick mengonstruksi `new Intl.DateTimeFormat(locale, options)` (mahal) dan `setState` → re-render selamanya walau tab di background.
- **Impact:** potential impact — main-thread work terus-menerus, ikut menyumbang INP.
- **Recommendation:** Cache formatter di luar effect (`useMemo`/module-level map), interval 1000 → 30000 (menit saja), hentikan saat `document.hidden`.
- **Status (selesai):** Formatter di-cache module-level (`timeFormatters` map), interval di-pause saat `document.hidden` via `visibilitychange`. Deviasi: interval tetap 1000ms dan detik tetap ditampilkan — memperpanjang interval ke 30s akan menghilangkan detik dari UI.

### [HIGH] F7 — `transition: all` global + `backdrop-filter: blur` pada header sticky

- **Area:** Rendering
- **Location:** `src/resources/once-ui.config.ts:70`, `src/components/Header.module.scss:5`
- **Description:** Style config pakai `transition: "all"` (dipakai RevealFx `transition: all ease-in-out`), dan header sticky punya `backdrop-filter: blur(0.5rem)`.
- **Impact:** potential impact — `transition: all` memicu transisi tak diinginkan + bukan compositor-only; blur di elemen sticky memaksa repaint tiap frame saat scroll di mobile.
- **Recommendation:** `transition: "micro"` (atau hilangkan); ganti blur dengan background solid semi-transparan, atau `@supports` + hanya di desktop.

### [MEDIUM] F8 — `sizes` tidak valid di halaman about → browser fallback `100vw`

- **Area:** Loading / Network
- **Location:** `src/app/[locale]/about/AboutClient.tsx:97` (`sizes="160"`), `:405` (`sizes={image.width.toString()}`)
- **Description:** Nilai `sizes` tanpa unit CSS diabaikan; Next/image lalu menyajikan kandidat terbesar.
- **Impact:** potential impact — download gambar 5–10× lebih besar dari slot 160–200px.
- **Recommendation:** `sizes="160px"` dan `sizes={`${image.width}px`}`.

### [MEDIUM] F9 — `/api/og/generate` tanpa cache, fetch Google Fonts tiap request

- **Area:** Network / Loading
- **Location:** `src/app/api/og/generate/route.tsx:1-30`; dipakai di metadata semua halaman
- **Description:** Route handler tidak set `Cache-Control`/`revalidate`; tiap hit = fetch CSS + font dari `fonts.googleapis.com` + render Satori.
- **Impact:** potential impact — crawler/OG preview pertama lambat, tiap share ulang render ulang.
- **Recommendation:** Set `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` dan cache buffer font di module scope.

### [MEDIUM] F10 — Seluruh halaman about adalah client component

- **Area:** Rendering
- **Location:** `src/app/[locale]/about/AboutClient.tsx:1-30`
- **Description:** `"use client"` di root halaman → semua markup accordion, list experience, skill tags dihydrate di client, dictionary dikirim penuh sebagai props. `useMemo` untuk `structure` hanya array kecil (biaya tanpa manfaat).
- **Impact:** potential impact — waktu hydration & bundle halaman about naik; INP saat toggle accordion.
- **Recommendation:** Jadikan server component, isolasi state (`zoomImage`, accordion) ke komponen client kecil.

### [MEDIUM] F11 — Ikon dinamis memicu request runtime ke `api.iconify.design`

- **Area:** Network
- **Location:** `src/resources/icons.tsx:252-278`
- **Description:** Proxy `iconLibrary` mengembalikan `IconifyIcon` untuk nama yang tidak ada di map lokal. Ikon skill/certificate berasal dari DB (string bebas) → tidak ada di map → `@iconify/react` fetch icon set dari CDN saat render di client.
- **Impact:** potential impact — network third-party di render path, ikon muncul belakangan (FOUT/CLS kecil), tanpa preconnect.
- **Recommendation:** Batasi ikon CMS ke set lokal, atau `addCollection`/preload icon set sekali di server; minimal tambahkan `dns-prefetch`/`preconnect` ke `api.iconify.design`.

### [MEDIUM] F12 — Tidak ada preconnect ke host aset gambar

- **Area:** Loading
- **Location:** `src/app/[locale]/layout.tsx` (head), `next.config.mjs` (`assetHost` dari `ASSETS_UPLOAD_URL`)
- **Description:** Gambar project diambil dari host upload eksternal lewat `/_next/image`; browser baru buka koneksi ke origin aset saat optimizer fetch.
- **Impact:** potential impact — handshake DNS + TLS ekstra di request gambar pertama.
- **Recommendation:** `<link rel="preconnect" href={ASSETS_UPLOAD_URL} />` (hanya bila origin sama untuk semua media).

### [LOW] F13 — Query Prisma mengambil semua locale sekaligus

- **Area:** Network
- **Location:** `src/services/projectService.ts:87,104`
- **Description:** `include: { translations: true }` ambil terjemahan `id` + `en`, lalu dibuang di `pickTranslation`.
- **Impact:** potential impact — payload DB ~2× per row.
- **Recommendation:** `include: { translations: { where: { locale } } }` + fallback query bila kosong.
- **Status (selesai):** `include: { translations: { where: { locale: { in: [locale, "id"] } } } }` di `loadProjects` dan `loadProjectBySlug`. Deviasi: fallback `id` diambil dalam query yang sama, bukan query kedua terpisah.

### [LOW] F14 — Tidak ada Speculation Rules / prefetch navigasi

- **Area:** Loading
- **Location:** `src/app/[locale]/layout.tsx`
- **Description:** Navigasi `/`, `/about`, `/project`, `/licenses` tanpa prefetch/prerender.
- **Impact:** potential impact — LCP navigasi SPA ditentukan RSC round-trip.
- **Recommendation:** `<script type="speculationrules">` dengan `prefetch`/`prerender`, atau `prefetch` pada link utama.

### [LOW] F15 — `debounce` dibuat ulang tiap render, kode mati

- **Area:** Rendering
- **Location:** `src/components/Mailchimp.tsx:11-19,120-150`
- **Description:** Input email sudah dikomentari; `debounce` / `handleChange` / `handleBlur` / `error` / `touched` tidak terpakai, tapi `debouncedHandleChange` tetap dikonstruksi setiap render.
- **Impact:** potential impact — alokasi + state tak perlu, ikut ke bundle.
- **Recommendation:** Hapus kode yang dikomentari beserta helper-nya.

### [LOW] F16 — Jalur fallback `cookies()` membuat rendering dinamis

- **Area:** Loading
- **Location:** `src/resources/i18n/index.ts:26-31`, `src/utils/utils.ts:11-16`, `src/components/project/Projects.tsx:17-22`
- **Description:** `getDictionary()` / `getPostsForCurrentLocale()` baca `cookies()` saat locale tidak dikirim eksplisit. Semua pemanggil saat ini mengirim locale, tapi satu komponen baru yang lupa → route jadi dynamic, ISR mati, TTFB naik.
- **Impact:** potential impact — fragile terhadap pemanggil baru.
- **Recommendation:** Jadikan `locale` parameter wajib (buang cabang cookie), atau biarkan fallback hanya di level page.

## Positive Observations

- `next/font/google` dengan `subsets: ["latin"]` + `display: "swap"` → font self-hosted, no FOIT.
- `next/image` lewat `Media`, `formats: ["image/avif", "image/webp"]`, `priority` untuk 2 kartu pertama, `sizes` benar di `ProjectCard` dan `mdx.tsx`.
- `unstable_cache` + `updateTag` di `projectService` / `contentService` → DB tidak di-hit tiap request, invalidasi dari CMS eksplisit.
- Query DB paralel (`Promise.all([prisma..., getTeam])`) — bukan `await` berurutan.
- `react-github-calendar` di-`dynamic(..., { ssr: false })`, GA pakai `strategy="lazyOnload"`.
- `next.config.mjs`: redirect 301 host lama, header keamanan, `bodySizeLimit` 10MB.

## Recommendations

1. Bereskan dua Critical dulu: lepas `RevealFx` dari above-the-fold (F1) dan potong vendor once-ui dari bundle publik (F2), target < 200KB gz.
2. Ukur nyata: `npx lighthouse <url> --output json --output-path lh.json` atau PageSpeed Insights API, lalu jalankan audit ini lagi di Deep mode supaya scorecard terisi.
3. Tambah budget check di CI (`size-limit` / output `next build`) supaya chunk 235KB gz tidak lolos lagi.
