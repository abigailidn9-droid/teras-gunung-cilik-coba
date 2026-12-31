// Versi coba: data contoh, disimpan di browser ini saja. Saat situs tersambung, berkas ini diganti server.js.
{
  const { tambah, selisih, hariIni, kosong, hargaMenginap } = Hitung;
  const KUNCI = 'tgc-web-booking-coba-2';
  const h = n => tambah(hariIni(), n);
  const kamar = (id, name, type, capacity, weekdayPrice, foto, fasilitas) =>
    ({ id, name, type, capacity, weekdayPrice, saturdayPrice: weekdayPrice + 150000, sundayPrice: weekdayPrice + 50000, photo: `foto-contoh/${foto}.jpg`, fasilitas: ['Air panas', ...fasilitas, 'Wi-Fi'] });
  const isi = (id, roomId, a, b) => ({ id, roomId, checkIn: h(a), checkOut: h(b), status: 'confirmed' });

  const contoh = {
    usaha: { nama: 'Teras Gunung Cilik', whatsapp: '', alamat: '', instagram: 'terasgunungcilik.id', jamMasuk: '14.00', jamKeluar: '12.00' },
    // Foto dan fasilitas hanya contoh dan wajib diganti sebelum tayang.
    galeri: ['gunung', 'edelweis', 'dalam', 'anggrek', 'kabut'].map(n => `foto-contoh/${n}.jpg`),
    aturan: { pajakPersen: 10, dpPersen: 50, menitBayar: 10, extraBed: { harga: 100000, maksPerKamar: 1 } },
    rooms: [
      kamar('k1', 'Kamar Edelweis', 'Deluxe', 2, 600000, 'edelweis', ['Teras pribadi']),
      kamar('k4', 'Kamar Mawar', 'Family', 4, 500000, 'mawar', ['Dua tempat tidur']),
      kamar('k5', 'Kamar Anggrek', 'Double', 2, 450000, 'anggrek', []),
      kamar('k6', 'Kamar Melati', 'Double', 2, 450000, 'hutan', []),
      kamar('k2', 'Kamar Pinus', 'Standard', 2, 400000, 'pinus', []),
      kamar('k3', 'Kamar Cemara', 'Standard', 2, 400000, 'kebun', []),
    ],
    services: [
      { name: 'Camping ground', unit: 'malam', price: 150000 },
      { name: 'Campervan', unit: 'malam', price: 750000 },
      { name: 'Sewa jeep', unit: 'trip', price: 450000 },
    ],
    dailyPrices: [],
    roomDiscounts: [{ roomId: 'k1', percent: 10, from: h(8), to: h(14) }],
    roomClosures: [{ roomId: 'k6', from: h(5), to: h(6) }],
    bookings: [isi('c1', 'k3', 0, 3), isi('c2', 'k3', 9, 11), isi('c3', 'k6', 9, 11), isi('c4', 'k5', 4, 6), isi('c5', 'k1', 5, 7), isi('c6', 'k2', 12, 15)],
  };

  let cadangan = [];
  const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI)) ?? cadangan; } catch { return cadangan; } };
  const tulis = daftar => { cadangan = daftar; try { localStorage.setItem(KUNCI, JSON.stringify(daftar)); } catch { /* tetap jalan tanpa penyimpanan */ } };
  const kode = () => 'TGC-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');

  const kini = () => Date.now();
  const hidup = t => !!t && t.batas > kini();
  const malamSama = (d, ids, masuk, keluar) => ids.filter(id => !kosong(d, id, masuk, keluar));
  /** Status sebenarnya saat ini. Pesanan yang lewat batas bayar tidak lagi menahan kamar, walaupun belum dihapus. */
  const statusKini = p => p.status === 'menunggu' && !hidup(p.tagihan) ? 'hangus' : p.status;
  const tagihan = (jumlah, cara, bank, batas) => ({ jumlah, cara, bank: cara === 'va' ? bank : '', nomor: cara === 'va' ? '0000 0000 0000 0000' : '', batas });
  const ganti = (kode, ubah) => { let hasil = null; tulis(baca().map(p => p.kode === kode ? (hasil = { ...p, ...ubah(p) }) : p)); return hasil; };

  globalThis.Gudang = {
    mode: 'contoh',
    siap() { },
    /** Perubahan yang lewat batas bayar dibuang; booking lamanya tetap. */
    ambil(k) { const p = this.lihat(k.trim().toUpperCase()); if (p?.perubahan && !hidup(p.perubahan.tagihan)) this.batalUbah(p.kode); },
    /** Data untuk layar. `kecuali`: kode pesanan yang sedang diubah tamunya sendiri, supaya tidak menghalangi dirinya. */
    data(kecuali = '') {
      const baris = (p, x) => x.kamar.map(id => ({ id: p.kode + id, roomId: id, checkIn: x.masuk, checkOut: x.keluar, status: 'confirmed' }));
      const pesanan = baca().filter(p => p.kode !== kecuali && ['menunggu', 'confirmed'].includes(statusKini(p)))
        .flatMap(p => [...baris(p, p), ...(p.perubahan && hidup(p.perubahan.tagihan) ? baris(p, p.perubahan) : [])]);
      return { ...contoh, bookings: [...contoh.bookings, ...pesanan] };
    },
    /** Harga lengkap satu pesanan: kamar, extra bed, pajak, total, dan DP. */
    harga({ kamar, masuk, keluar, bed }) {
      const d = this.data(), a = d.aturan;
      const biayaKamar = kamar.reduce((n, id) => n + hargaMenginap(d, d.rooms.find(r => r.id === id), masuk, keluar).total, 0);
      const biayaBed = bed * a.extraBed.harga * selisih(masuk, keluar);
      const pajak = Math.round((biayaKamar + biayaBed) * a.pajakPersen / 100), total = biayaKamar + biayaBed + pajak;
      return { biayaKamar, biayaBed, pajak, total, dp: Math.ceil(total * a.dpPersen / 100) };
    },
    /** Kamar ditahan sejak kode bayar dibuat. Ketersediaan dan harga dihitung ulang di sini, bukan dipercaya dari layar. */
    pesan(p, { bayar, cara, bank }) {
      const d = this.data(), penuh = malamSama(d, p.kamar, p.masuk, p.keluar);
      if (penuh.length) return { penuh };
      const h = this.harga(p);
      const baru = { ...p, kode: kode(), status: 'menunggu', total: h.total, dibayar: 0, bayar, dibuat: new Date().toISOString(),
        tagihan: tagihan(bayar === 'dp' ? h.dp : h.total, cara, bank, kini() + d.aturan.menitBayar * 6e4) };
      tulis([...baca(), baru]);
      return { pesanan: baru };
    },
    /** Kode lama diganti satu kode baru. Batas waktunya tidak diulang dari awal. */
    gantiCara(k, { bayar, cara, bank }) {
      return ganti(k, p => {
        if (statusKini(p) !== 'menunggu') return {};
        const h = this.harga(p);
        return { bayar, tagihan: tagihan(bayar === 'dp' ? h.dp : h.total, cara, bank, p.tagihan.batas) };
      });
    },
    /** Harga setelah ganti tanggal atau kamar. Selisih dihitung dari total, bukan dari DP. */
    hitungUbah(k, x) {
      const p = this.lihat(k), total = this.harga({ ...p, ...x }).total;
      return { total, selisih: total - p.total, penuh: malamSama(this.data(k), x.kamar, x.masuk, x.keluar) };
    },
    ubah(k, x, { cara, bank }) {
      const h = this.hitungUbah(k, x);
      if (h.penuh.length) return { penuh: h.penuh };
      const baru = { kamar: x.kamar, masuk: x.masuk, keluar: x.keluar, total: h.total };
      if (h.selisih <= 0) return { pesanan: ganti(k, () => ({ ...baru, perubahan: null })) };
      return { pesanan: ganti(k, () => ({ perubahan: { ...baru, tagihan: tagihan(h.selisih, cara, bank, kini() + contoh.aturan.menitBayar * 6e4) } })) };
    },
    batalUbah(k) { ganti(k, () => ({ perubahan: null })); },
    /** Pengganti pemberitahuan Midtrans. Di server, hanya pemberitahuan yang tanda tangannya sah yang boleh sampai ke sini. */
    terbayar(k) {
      return ganti(k, p => {
        if (p.perubahan) {
          const { tagihan: t, ...baru } = p.perubahan;
          return hidup(t) ? { ...baru, dibayar: p.dibayar + t.jumlah, perubahan: null } : {};
        }
        return statusKini(p) === 'menunggu' ? { status: 'confirmed', dibayar: p.tagihan.jumlah } : {};
      });
    },
    habiskanWaktu(k) { ganti(k, p => p.perubahan ? { perubahan: { ...p.perubahan, tagihan: { ...p.perubahan.tagihan, batas: 0 } } } : { tagihan: { ...p.tagihan, batas: 0 } }); },
    lihat(k) { const p = baca().find(x => x.kode === k); return p ? { ...p, status: statusKini(p) } : null; },
    /** Kode saja tidak cukup untuk melihat pesanan; nomor WhatsApp pemesan harus cocok. */
    cari(k, wa) { const p = this.lihat(k.trim().toUpperCase()); return p && p.wa === wa ? p : null; },
  };
}
