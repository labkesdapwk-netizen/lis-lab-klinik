import { createFileRoute } from "@tanstack/react-router";
import { createServerClient, userFromImporKey } from "lis-platform/core";
import { imporOrderElabkesda } from "@/lib/impor-elabkesda.server";

// Endpoint impor order dari e-Labkesda (dipanggil userscript di browser petugas, bukan oleh halaman LIS).
// Autentikasi: Authorization: Bearer <IMPOR_ELABKESDA_KEY>; berjalan sebagai akun IMPOR_ELABKESDA_EMAIL.
const tolak = (detail, status) => Response.json({ detail }, { status });

export const Route = createFileRoute("/api/impor-elabkesda")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Cek koneksi & kunci dari userscript.
        try {
          const user = await userFromImporKey(request);
          if (!user) return tolak("Impor e-Labkesda belum diaktifkan di server", 404);
          return Response.json({ ok: true, akun: user.email });
        } catch (e) {
          return tolak(e.message, e.status || 500);
        }
      },
      POST: async ({ request }) => {
        let user;
        try {
          user = await userFromImporKey(request);
        } catch (e) {
          return tolak(e.message, e.status || 500);
        }
        if (!user) return tolak("Impor e-Labkesda belum diaktifkan di server", 404);
        let data;
        try {
          data = await request.json();
        } catch {
          return tolak("Isi permintaan bukan JSON", 400);
        }
        try {
          const hasil = await imporOrderElabkesda(createServerClient({ user }), data);
          return Response.json(hasil, { status: hasil.status === "dibuat" ? 201 : 200 });
        } catch (e) {
          return Response.json(
            { detail: e.message, ...(e.data || {}) },
            { status: e.status && e.status < 600 ? e.status : 500 }
          );
        }
      },
    },
  },
});
