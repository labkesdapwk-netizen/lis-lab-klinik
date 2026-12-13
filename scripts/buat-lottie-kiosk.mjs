// Generator animasi Lottie layar kiosk (warna tema, tanpa memuat dari internet).
// Pemakaian:  node scripts/buat-lottie-kiosk.mjs src/assets/lottie
import fs from "node:fs";
const OUT = process.argv[2];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1].map((x) => +x.toFixed(4)); };
const C = { white: hex("#ffffff"), teal950: hex("#042f2e"), teal800: hex("#115e59"), teal600: hex("#0d9488"), teal300: hex("#5eead4"), teal100: hex("#ccfbf1"), green: hex("#22c55e") };
const st = (v) => ({ a: 0, k: v });
const ease = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
// kf([[t, value], ...]) — value angka atau array
const kf = (list) => ({ a: 1, k: list.map(([t, v], idx) => idx === list.length - 1 ? { t, s: [].concat(v) } : { t, s: [].concat(v), ...ease }) });
const tr = (o = {}) => ({ ty: "tr", p: o.p || st([0, 0]), a: o.a || st([0, 0]), s: o.s || st([100, 100]), r: o.r || st(0), o: o.o || st(100), sk: st(0), sa: st(0) });
const rect = (w, h, r = 0, p = [0, 0]) => ({ ty: "rc", d: 1, s: st([w, h]), p: st(p), r: st(r) });
const ell = (w, h, p = [0, 0]) => ({ ty: "el", d: 1, s: typeof w === "object" ? w : st([w, h]), p: st(p) });
const fill = (c, o = st(100)) => ({ ty: "fl", c: st(c), o, r: 1 });
const stroke = (c, w, o = st(100)) => ({ ty: "st", c: st(c), o, w: st(w), lc: 2, lj: 2, ml: 4 });
const path = (v, closed = false) => ({ ty: "sh", ks: st({ i: v.map(() => [0, 0]), o: v.map(() => [0, 0]), v, c: closed }) });
const gr = (nm, it, t) => ({ ty: "gr", nm, it: [...it, tr(t)] });
const layer = (ind, nm, shapes, ks = {}, op) => ({
  ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op, st: 0, bm: 0,
  ks: { o: ks.o || st(100), r: ks.r || st(0), p: ks.p || st([0, 0, 0]), a: ks.a || st([0, 0, 0]), s: ks.s || st([100, 100, 100]) },
  shapes,
});
const comp = (nm, w, h, op, layers) => ({ v: "5.7.4", fr: 30, ip: 0, op, w, h, nm, ddd: 0, assets: [], layers });
const save = (name, data) => fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data));

// 1) Tangan menunjuk ke atas & mengetuk (ke arah kartu), riak di ujung jari. 48 frame = 1,6 dtk.
{
  const op = 48;
  const ripple = (ind, delay) => layer(ind, `riak${ind}`, [
    gr("c", [ell(40, 40), stroke(C.teal300, 6, kf([[delay, 0], [delay + 2, 90], [delay + 22, 0]]))],
      { s: kf([[delay, [40, 40]], [delay + 22, [150, 150]]]) }),
  ], { p: st([100, 34, 0]) }, op);
  const finger = gr("jari", [rect(30, 74, 15, [0, 0]), fill(C.white), stroke(C.teal800, 4)], { p: st([0, -40]) });
  const knuckles = [-24, 0, 24].map((x, i) => gr(`buku${i}`, [rect(26, 34, 13, [x + 6, 0]), fill(C.white), stroke(C.teal800, 4)], { p: st([16, 4]) }));
  const palm = gr("telapak", [rect(82, 70, 24, [0, 0]), fill(C.white), stroke(C.teal800, 4)], { p: st([14, 34]) });
  const thumb = gr("jempol", [rect(26, 50, 13, [0, 0]), fill(C.white), stroke(C.teal800, 4)], { p: st([-30, 22]), r: st(-35) });
  const cuff = gr("manset", [rect(70, 22, 6, [0, 0]), fill(C.teal300)], { p: st([14, 80]) });
  const hand = layer(1, "tangan", [finger, cuff, ...knuckles, palm, thumb], {
    p: kf([[0, [100, 150, 0]], [10, [100, 120, 0]], [16, [100, 112, 0]], [28, [100, 150, 0]], [48, [100, 150, 0]]]),
    s: kf([[0, [100, 100, 100]], [14, [96, 96, 100]], [20, [100, 100, 100]], [48, [100, 100, 100]]]),
  }, op);
  save("tangan-ketuk", comp("tangan-ketuk", 200, 240, op, [hand, ripple(2, 14), ripple(3, 20)]));
}

// 2) Tiket keluar dari printer. 60 frame = 2 dtk, berulang.
{
  const op = 60;
  const printer = layer(1, "printer", [
    gr("lampu", [ell(12, 12, [62, -28]), fill(C.teal300, kf([[0, 100], [15, 30], [30, 100], [45, 30], [60, 100]]))]),
    gr("celah", [rect(150, 12, 6, [0, 18]), fill(C.teal950)]),
    gr("badan", [rect(200, 90, 22, [0, 0]), fill(C.white)]),
    gr("atas", [rect(140, 40, 10, [0, -50]), fill(C.teal100)]),
  ], { p: st([120, 70, 0]) }, op);
  const lines = [-14, 4, 20].map((y, i) => gr(`garis${i}`, [rect(i === 0 ? 70 : 90, 10, 5, [0, y]), fill(i === 0 ? C.teal800 : C.teal300)]));
  const ticket = layer(2, "tiket", [
    ...lines,
    gr("kertas", [rect(124, 120, 8, [0, 0]), fill(C.white), stroke(C.teal100, 3)]),
  ], {
    p: kf([[0, [120, 30, 0]], [36, [120, 150, 0]], [50, [120, 150, 0]], [60, [120, 150, 0]]]),
    o: kf([[0, 100], [48, 100], [58, 0], [60, 0]]),
  }, op);
  save("tiket-cetak", comp("tiket-cetak", 240, 230, op, [printer, ticket]));
}

// 3) Centang hijau dalam lingkaran. 36 frame, sekali jalan.
{
  const op = 36;
  const circle = layer(2, "lingkaran", [gr("c", [ell(180, 180), fill(C.green)]), gr("cincin", [ell(196, 196), stroke(C.white, 8)])], {
    p: st([110, 110, 0]),
    s: kf([[0, [0, 0, 100]], [10, [112, 112, 100]], [16, [100, 100, 100]]]),
  }, op);
  const check = layer(1, "centang", [
    gr("c", [path([[-42, 2], [-12, 32], [44, -28]]), { ty: "tm", s: st(0), e: kf([[10, 0], [26, 100]]), o: st(0), m: 1 }, stroke(C.white, 18)]),
  ], { p: st([110, 110, 0]) }, op);
  save("centang", comp("centang", 220, 220, op, [check, circle]));
}
