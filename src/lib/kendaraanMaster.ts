// §189 Satu sumber daftar armada: master_kendaraan. Semua menu Driver (Armada, Inspeksi, Servis) &
// Security Parkir hanya membaca koleksi ini. Plat yang diisi di Data Karyawan (employees_directory)
// harus ikut didaftarkan ke sini, kalau tidak driver tidak bisa menemukan kendaraannya.
import { addDoc, collection } from "firebase/firestore";
import { db } from "./firebase";
import { daerahTulis } from "./daerah";
import { DAFTAR_UNIT_BISNIS } from "./unitBisnis";

export interface KendaraanRingkas {
  id: string;
  kendaraan: string;
  plat_nomor?: string;
  pic_kendaraan?: string;
  unit_bisnis?: string;
  kategori?: string;
  warna?: string;
  status_kepemilikan?: string;
}

/** Label kendaraan "PLAT - PIC (UNIT)" — dipakai sebagai kunci di log armada. */
export function buildKendaraanId(plat: string, pic: string, unit: string): string {
  let out = plat.trim();
  if (pic.trim()) out += ` - ${pic.trim()}`;
  if (unit.trim()) out += ` (${unit.trim()})`;
  return out;
}

/** "dd 1266-xdv" -> "DD1266XDV" untuk membandingkan plat. */
export const normPlat = (p?: string) => (p || "").replace(/[^0-9a-z]/gi, "").toUpperCase();

/** Plat karyawan valid & belum ada di master armada. */
export function platBelumDiArmada(plat: string | undefined, daftar: KendaraanRingkas[]): boolean {
  const n = normPlat(plat);
  if (n.length < 3) return false; // kosong / "-"
  return !daftar.some((k) => normPlat(k.plat_nomor || k.kendaraan.split(" - ")[0]) === n);
}

/** Kendaraan di master yang PIC-nya orang ini (mis. kendaraan lama sebelum diganti). */
export function kendaraanMilikPic(nama: string, daftar: KendaraanRingkas[]): KendaraanRingkas[] {
  const n = nama.trim().toLowerCase();
  return n ? daftar.filter((k) => (k.pic_kendaraan || "").trim().toLowerCase() === n) : [];
}

/** Tebak unit bisnis dari departemen karyawan ("PT X / Finance" -> "PT X"). */
function unitDariDepartemen(dept: string): string {
  const depan = (dept || "").split("/")[0].trim();
  const cocok = DAFTAR_UNIT_BISNIS.find((u) => u.toLowerCase() === depan.toLowerCase());
  return cocok || depan;
}

/** Daftarkan plat karyawan ke master_kendaraan. Data kategori/warna/unit/status disalin dari
 *  kendaraan lama PIC yang sama bila ada; detail lain (jenis, pajak, foto) dilengkapi di menu Kendaraan. */
export async function daftarkanKeArmada(nama: string, departemen: string, plat: string, daftar: KendaraanRingkas[]): Promise<string> {
  const lama = kendaraanMilikPic(nama, daftar)[0];
  const unit = lama?.unit_bisnis || unitDariDepartemen(departemen);
  const platBersih = plat.trim().toUpperCase().replace(/\s+/g, " ");
  const label = buildKendaraanId(platBersih, nama, unit);
  await addDoc(collection(db, "master_kendaraan"), {
    daerah: daerahTulis(),
    kendaraan: label,
    plat_nomor: platBersih,
    jenis: "",
    kategori: lama?.kategori || "Sedan",
    warna: lama?.warna || "Putih",
    pic_kendaraan: nama.trim(),
    unit_bisnis: unit,
    no_rangka: "",
    no_mesin: "",
    tanggal_pajak: "",
    foto_url: "",
    status_kepemilikan: lama?.status_kepemilikan === "Sewa" ? "Sewa" : "Aset",
    tanggal_akhir_sewa: "",
    dikelola_driver: false,
    tanggal_servis_berikutnya: "",
  });
  return label;
}
