# Custom Feature: Dynamic Forwarding Mapping

Dokumen ini mencatat perubahan kustom **Dynamic Forwarding Mapping** di atas `upstream/main` (`maillab/cloud-mail`) agar mudah diterapkan ulang saat melakukan sinkronisasi/update dari upstream.

## 1. Daftar File yang Dimodifikasi / Ditambahkan

Total 9 file (commit `4cc41e8`, `48898b0`, `2b2b493` di atas `upstream/main` `152b890`):

* **Backend (`mail-worker`):**
  * `mail-worker/src/utils/forward-mapping-utils.js` (baru) — Parser, normalisasi, dan resolver aturan `forwardMapping`.
  * `mail-worker/src/email/email.js` — Integrasi logika forwarding mapping saat email masuk.
  * `mail-worker/src/entity/setting.js` — Penambahan field skema `forwardMapping`.
  * `mail-worker/src/init/init.js` — Migrasi/inisialisasi kolom `forward_mapping` pada tabel `setting` di D1.
  * `mail-worker/src/service/email-service.js` — Penanganan forwarding & pencocokan aturan.
  * `mail-worker/src/service/setting-service.js` — Baca/tulis setting `forwardMapping` ke D1 dan cache KV.
* **Frontend (`mail-vue`):**
  * `mail-vue/src/views/sys-setting/index.vue` — UI pengelolaan aturan Forwarding Mapping di **System Settings**.
  * `mail-vue/src/i18n/en.js` — Terjemahan bahasa Inggris.
  * `mail-vue/src/i18n/zh.js` — Terjemahan bahasa Mandarin.

## 2. Cara Menerapkan Ulang Saat Update dari Upstream

### Opsi A: Rebase (Direkomendasikan)
```bash
git fetch upstream
git rebase upstream/main
# Jika ada konflik, selesaikan lalu: git rebase --continue
git push origin main --force-with-lease
```

### Opsi B: Patch / Cherry-Pick
Jika ingin membuat ulang branch bersih dari `upstream/main`:
```bash
# Simpan patch dari 3 commit kustom (sesuaikan hash jika sudah berubah)
git format-patch 152b890..2b2b493 -o ../patches-forward-mapping

# Di branch baru dari upstream/main
git checkout -b feat/forward-mapping upstream/main
git am ../patches-forward-mapping/*.patch
```

## 3. Checklist Build & Deploy (Wajib)

1. **Build Frontend ke Worker `dist`:**
   Sebelum deploy worker, pastikan frontend sudah di-build ke `../mail-worker/dist`:
   ```bash
   cd mail-vue
   pnpm install
   pnpm vite build --mode release
   ```
2. **Deploy Worker via `wrangler.local.toml`:**
   ```bash
   cd ../mail-worker
   wrangler deploy -c wrangler.local.toml
   ```
3. **Database D1 & Cache KV:**
   * Pastikan kolom `forward_mapping` tetap ada di tabel `setting` pada D1.
   * Jika mengubah setting langsung di D1 atau setelah migrasi, bersihkan/perbarui cache KV dengan prefix `setting:` agar Worker membaca konfigurasi terbaru.
