// Hitungan tanggal, harga, dan ketersediaan. Aturannya sama dengan lib/logic/calc.dart di aplikasi.
{
  const HARI = 864e5;
  const angka = iso => Date.parse(iso + 'T00:00:00Z');
  const tambah = (iso, n) => new Date(angka(iso) + n * HARI).toISOString().slice(0, 10);
  const selisih = (a, b) => Math.round((angka(b) - angka(a)) / HARI);
  const malam = (masuk, keluar) => Array.from({ length: Math.max(0, selisih(masuk, keluar)) }, (_, i) => tambah(masuk, i));
  const hariKe = iso => new Date(angka(iso)).getUTCDay();
  // Tanggal di penginapan (WIB), bukan tanggal di HP tamu.
  const hariIni = (kini = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(kini);
  const kena = (x, tgl) => x.from <= tgl && tgl <= x.to;

  /** Harga satu malam: harga khusus tanggal itu, lalu tarif Sabtu, Minggu, atau hari biasa, lalu diskon kamar. */
  function hargaMalam(data, kamar, tgl) {
    const khusus = data.dailyPrices.find(p => p.roomId === kamar.id && p.date === tgl);
    const hari = hariKe(tgl);
    const normal = khusus ? khusus.price : hari === 6 ? kamar.saturdayPrice : hari === 0 ? kamar.sundayPrice : kamar.weekdayPrice;
    const diskon = data.roomDiscounts.find(d => d.roomId === kamar.id && kena(d, tgl))?.percent ?? 0;
    return { tgl, normal, diskon, harga: diskon > 0 ? Math.floor(normal * (100 - diskon) / 100 + .5) : normal };
  }

  function hargaMenginap(data, kamar, masuk, keluar) {
    const rincian = malam(masuk, keluar).map(t => hargaMalam(data, kamar, t));
    const jumlah = k => rincian.reduce((n, r) => n + r[k], 0);
    return { rincian, total: jumlah('harga'), normal: jumlah('normal') };
  }

  const MENEMPATI = ['reserved', 'confirmed', 'checked_in'];
  const kosong = (data, idKamar, masuk, keluar) =>
    !data.bookings.some(b => b.roomId === idKamar && MENEMPATI.includes(b.status) && b.checkIn < keluar && masuk < b.checkOut) &&
    !data.roomClosures.some(c => c.roomId === idKamar && c.from < keluar && masuk <= c.to);

  /** Tanggal masuk terdekat dengan lama menginap yang sama, atau null bila tidak ada dalam 60 hari. */
  function kosongBerikutnya(data, idKamar, masuk, lama) {
    for (let i = 1; i <= 60; i++) {
      const m = tambah(masuk, i);
      if (kosong(data, idKamar, m, tambah(m, lama))) return m;
    }
    return null;
  }

  /** Nomor WhatsApp dengan kode negara, atau null bila tidak masuk akal. Sama dengan whatsAppNumber di invoice.dart. */
  function nomorWa(teks) {
    const t = teks.trim(), d = t.replace(/\D/g, '');
    let n = d;
    if (!t.startsWith('+')) {
      if (d.startsWith('00')) n = d.slice(2);
      else if (d.startsWith('0')) n = '62' + d.slice(1);
      else if (d.startsWith('8')) n = '62' + d;
    }
    n = n.replace(/^620/, '62');
    return !n || n.startsWith('0') || n.length < (n.startsWith('62') ? 10 : 8) || n.length > 15 ? null : n;
  }

  globalThis.Hitung = { tambah, selisih, malam, hariKe, hariIni, hargaMalam, hargaMenginap, kosong, kosongBerikutnya, nomorWa };
}
