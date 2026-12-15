import { DIAGNOSIS_CEPAT } from "@/lib/diagnosis-cepat";
import { ICD10_BAWAAN } from "@/lib/icd10";
import { cn } from "@/lib/utils";

/**
 * Chip diagnosis cepat: satu klik mengisi diagnosis klinis + ICD-10 (bila kode masih bawaan /
 * kosong / dari chip lain, sehingga ketikan sendiri tidak tertimpa). `isiObat` ikut mengisi
 * saran obat & lama konsumsi (formulir pengantar).
 */
export function ChipDiagnosisCepat({ form, set, isiObat = false }) {
  function pilih(t) {
    set("diagnosis_klinis", t.teks);
    const kodeSekarang = String(form.diagnosis_icd10_kode || "").trim();
    const dariChip = DIAGNOSIS_CEPAT.some((d) => d.icd?.kode === kodeSekarang);
    if (!kodeSekarang || kodeSekarang === ICD10_BAWAAN.kode || dariChip) {
      const icd = t.icd || ICD10_BAWAAN;
      set("diagnosis_icd10_kode", icd.kode);
      set("diagnosis_icd10_display", icd.display);
    }
    if (isiObat) {
      if (t.obat) set("obat_dikonsumsi", t.obat);
      if (t.lama) set("lama_konsumsi_obat", t.lama);
    }
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-semibold text-muted-foreground">Diagnosis cepat:</span>
      {DIAGNOSIS_CEPAT.map((t) => (
        <button
          key={t.teks}
          type="button"
          onClick={() => pilih(t)}
          className={cn(
            "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
            form.diagnosis_klinis === t.teks
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-white text-muted-foreground hover:border-primary/50 hover:text-foreground"
          )}
        >
          {t.teks}
          {t.icd ? <span className="ml-1 opacity-60">{t.icd.kode}</span> : null}
        </button>
      ))}
    </div>
  );
}
