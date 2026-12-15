import { useEffect, useState } from "react";
import { modePenerimaanFn } from "@/lib/server-fns";

// Disimpan sekali per muat halaman; Pengaturan memanggil segarkanModePenerimaan() setelah simpan.
let cache = null;
let janji = null;
const pendengar = new Set();

function muat() {
  if (!janji) {
    janji = modePenerimaanFn()
      .then((r) => {
        cache = { terima_otomatis: !!r?.terima_otomatis };
      })
      .catch(() => {
        cache = { terima_otomatis: false };
      })
      .finally(() => {
        janji = null;
        pendengar.forEach((f) => f(cache));
      });
  }
  return janji;
}

export function segarkanModePenerimaan() {
  return muat();
}

/** { terima_otomatis: boolean } | null selama memuat. */
export function useModePenerimaan() {
  const [mode, setMode] = useState(cache);
  useEffect(() => {
    pendengar.add(setMode);
    if (!cache) muat();
    return () => pendengar.delete(setMode);
  }, []);
  return mode;
}
