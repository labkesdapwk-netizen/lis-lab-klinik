// Latar 3D ringan untuk layar kiosk: hanya CSS 3D transform (perspective, preserve-3d) & opacity,
// tanpa WebGL/library. Semua gerak dijalankan GPU (compositor) sehingga aman untuk PC spesifikasi biasa.
// Gerakan berhenti otomatis bila prefers-reduced-motion (lihat .kiosk-3d* di src/index.css).

// Posisi atom molekul (px) relatif ke atom pusat; ikatan digambar dari pusat ke tiap atom.
const ATOM = [
  { x: 78, y: 0, z: 0, s: 26 },
  { x: -38, y: 62, z: 34, s: 24 },
  { x: -38, y: -54, z: 52, s: 22 },
  { x: -22, y: 8, z: -80, s: 24 },
];

function Ikatan({ x, y, z }) {
  const panjang = Math.hypot(x, y, z);
  const az = (Math.atan2(-z, x) * 180) / Math.PI;
  const el = (Math.asin(y / panjang) * 180) / Math.PI;
  const dasar = `rotateY(${az}deg) rotateZ(${el}deg)`;
  // Dua pita bersilang supaya ikatan tetap terlihat dari sudut mana pun.
  return (
    <>
      <span className="kiosk-3d-ikatan" style={{ width: panjang, transform: dasar }} />
      <span className="kiosk-3d-ikatan" style={{ width: panjang, transform: `${dasar} rotateX(90deg)` }} />
    </>
  );
}

function Bola({ x = 0, y = 0, z = 0, s }) {
  return (
    <span className="kiosk-3d-titik" style={{ transform: `translate3d(${x}px, ${y}px, ${z}px)` }}>
      {/* Diputar berlawanan dengan molekul agar bola selalu menghadap layar. */}
      <span className="kiosk-3d-hadap">
        <span className="kiosk-3d-bola" style={{ width: s, height: s, margin: -s / 2 }} />
      </span>
    </span>
  );
}

function Molekul({ durasi }) {
  return (
    <div className="kiosk-3d-molekul" style={{ "--durasi": `${durasi}s` }}>
      {ATOM.map((a, i) => (
        <Ikatan key={`i${i}`} {...a} />
      ))}
      <Bola s={36} />
      {ATOM.map((a, i) => (
        <Bola key={`b${i}`} {...a} />
      ))}
    </div>
  );
}

function Tabung() {
  return (
    <svg viewBox="0 0 48 170" width="48" height="170" aria-hidden="true">
      <defs>
        <linearGradient id="k3d-kaca" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id="k3d-cairan" x1="0" x2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="0.5" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect x="4" y="2" width="40" height="10" rx="5" fill="#ccfbf1" opacity="0.8" />
      <path d="M9 12 V146 a15 15 0 0 0 30 0 V12 Z" fill="url(#k3d-kaca)" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="2.5" />
      <path d="M11.5 92 Q24 86 36.5 92 V146 a12.5 12.5 0 0 1 -25 0 Z" fill="url(#k3d-cairan)" />
      <ellipse cx="24" cy="92" rx="12.5" ry="3.5" fill="#99f6e4" />
      <rect x="14" y="20" width="4" height="110" rx="2" fill="#ffffff" opacity="0.55" />
    </svg>
  );
}

function Tetes() {
  return (
    <svg viewBox="0 0 60 80" width="60" height="80" aria-hidden="true">
      <defs>
        <radialGradient id="k3d-tetes" cx="0.38" cy="0.6" r="0.7">
          <stop offset="0" stopColor="#ccfbf1" />
          <stop offset="0.45" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#0f766e" />
        </radialGradient>
      </defs>
      <path d="M30 2 C30 2 6 34 6 52 a24 24 0 0 0 48 0 C54 34 30 2 30 2 Z" fill="url(#k3d-tetes)" />
      <ellipse cx="21" cy="50" rx="5" ry="9" fill="#ffffff" opacity="0.55" />
    </svg>
  );
}

// Benda melayang: posisi di tepi layar agar tidak menutupi kartu & teks di tengah.
const BENDA = [
  { jenis: "tabung", kiri: "7%", atas: "30%", skala: 1, op: 0.6, rz: -16, dur: 13, tunda: 0 },
  { jenis: "tabung", kanan: "15%", atas: "60%", skala: 0.72, op: 0.45, rz: 18, dur: 15, tunda: -5 },
  { jenis: "molekul", kanan: "7%", atas: "33%", skala: 1, op: 0.75, dur: 11, tunda: -3, putar: 36 },
  { jenis: "molekul", kiri: "15%", atas: "74%", skala: 0.62, op: 0.5, dur: 14, tunda: -8, putar: 48 },
  { jenis: "tetes", kiri: "23%", atas: "14%", skala: 0.6, op: 0.5, rz: 8, dur: 9, tunda: -2 },
  { jenis: "tetes", kanan: "24%", atas: "80%", skala: 0.75, op: 0.55, rz: -10, dur: 10, tunda: -6 },
  { jenis: "tetes", kiri: "4%", atas: "70%", skala: 0.5, op: 0.4, rz: 12, dur: 12, tunda: -4 },
];

export function Latar3D() {
  return (
    <div aria-hidden="true" className="kiosk-3d pointer-events-none absolute inset-0 overflow-hidden">
      <div className="kiosk-3d-lantai">
        <div className="kiosk-3d-grid" />
      </div>
      {BENDA.map((b, i) => (
        <div
          key={i}
          className="kiosk-3d-benda"
          style={{
            left: b.kiri,
            right: b.kanan,
            top: b.atas,
            opacity: b.op,
            "--skala": b.skala,
            "--rz": `${b.rz ?? 0}deg`,
            animationDuration: `${b.dur}s`,
            animationDelay: `${b.tunda}s`,
          }}
        >
          {b.jenis === "tabung" ? <Tabung /> : b.jenis === "tetes" ? <Tetes /> : <Molekul durasi={b.putar} />}
        </div>
      ))}
    </div>
  );
}
