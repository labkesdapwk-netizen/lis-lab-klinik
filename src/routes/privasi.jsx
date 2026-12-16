import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privasi")({
  component: PrivasiPage,
  head: () => ({
    meta: [
      { title: "Kebijakan Privasi · LIS UPTD Labkes Purwakarta" },
      {
        name: "description",
        content:
          "Kebijakan privasi Sistem Informasi Laboratorium UPTD Laboratorium Kesehatan Kabupaten Purwakarta.",
      },
    ],
  }),
});

function Bagian({ judul, children }) {
  return (
    <section className="mt-5">
      <h2 className="text-[14px] font-bold">{judul}</h2>
      <div className="mt-1.5 space-y-2 text-[13px] leading-relaxed text-foreground/90">
        {children}
      </div>
    </section>
  );
}

/** Halaman publik (tanpa login): kebijakan privasi LIS, juga dipakai untuk layar izin Google OAuth. */
function PrivasiPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-4 py-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        UPTD Laboratorium Kesehatan Kabupaten Purwakarta
      </p>
      <h1 className="mt-1 text-xl font-bold">Kebijakan Privasi Sistem Informasi Laboratorium</h1>
      <p className="mt-1 text-[12px] text-muted-foreground">Berlaku sejak Desember 2026</p>

      <Bagian judul="Ruang lingkup">
        <p>
          Sistem Informasi Laboratorium (LIS) ini dipakai oleh petugas UPTD Laboratorium Kesehatan
          Kabupaten Purwakarta untuk pendaftaran pasien, pemeriksaan laboratorium, pembayaran, dan
          penerbitan hasil. Sistem hanya dapat digunakan oleh petugas yang memiliki akun.
        </p>
      </Bagian>

      <Bagian judul="Data yang diproses">
        <p>
          Identitas pasien, data permintaan dan hasil pemeriksaan, serta data pembayaran yang
          diperlukan untuk pelayanan laboratorium. Data diproses sesuai Undang-Undang Nomor 27 Tahun
          2022 tentang Pelindungan Data Pribadi dan ketentuan rekam medis yang berlaku.
        </p>
      </Bagian>

      <Bagian judul="Integrasi Gmail (notifikasi pembayaran QRIS)">
        <p>
          Bila diaktifkan, sistem membaca kotak masuk Gmail milik laboratorium dengan izin{" "}
          <i>hanya-baca</i> (gmail.readonly) untuk mengenali email notifikasi pembayaran QRIS dari
          bank. Yang disimpan hanya data transaksi (nominal, waktu, nomor referensi/RRN, empat digit
          akhir nomor pembayar). Email lain tidak disimpan, tidak diubah, tidak dihapus, dan tidak
          dikirim ke pihak mana pun. Sistem tidak mengirim email.
        </p>
        <p>
          Penggunaan data yang diterima dari Google API mematuhi{" "}
          <a
            className="text-primary underline"
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
          >
            Google API Services User Data Policy
          </a>
          , termasuk ketentuan Limited Use. Izin dapat dicabut kapan saja melalui Akun Google →
          Keamanan → Aplikasi pihak ketiga.
        </p>
      </Bagian>

      <Bagian judul="Penyimpanan dan pengamanan">
        <p>
          Data disimpan di server milik laboratorium, diakses melalui koneksi terenkripsi (HTTPS),
          dibatasi sesuai peran petugas, dan setiap perubahan tercatat dalam log audit. Data tidak
          dijual dan tidak dibagikan kepada pihak ketiga kecuali diwajibkan peraturan (mis.
          pelaporan ke SATUSEHAT Kementerian Kesehatan).
        </p>
      </Bagian>

      <Bagian judul="Hak pasien dan kontak">
        <p>
          Pasien dapat meminta informasi atau perbaikan data pribadinya melalui petugas UPTD
          Laboratorium Kesehatan Kabupaten Purwakarta, atau melalui email labkesda.pwk@gmail.com.
        </p>
      </Bagian>

      <p className="mt-8 text-[12px]">
        <Link to="/login" className="text-primary underline">
          Masuk ke LIS
        </Link>
      </p>
    </main>
  );
}
