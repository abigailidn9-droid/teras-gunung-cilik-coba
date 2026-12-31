(async () => {
  const { tambah, selisih, hariKe, hariIni, hargaMenginap, kosong, kosongBerikutnya, nomorWa } = Hitung;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const rp = n => 'Rp\u00a0' + n.toLocaleString('id-ID');
  const tgl = (iso, gaya) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', ...gaya }).format(new Date(iso + 'T00:00:00Z'));
  const pendek = iso => tgl(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const lengkap = iso => tgl(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const gambar = r => r.photo ? `<img src="${esc(r.photo)}" alt="Foto ${esc(r.name)}">` : '<span class="kosong">Foto belum ada</span>';
  const IKON = { 'Air panas': 'shower-head', 'Wi-Fi': 'wifi', 'Teras pribadi': 'mountain-snow', 'Dua tempat tidur': 'bed-double' };
  const fasilitas = r => `<div class="fas"><span>${ikon('users')}${r.capacity} orang</span>${(r.fasilitas ?? []).map(x => `<span>${ikon(IKON[x] ?? 'check')}${esc(x)}</span>`).join('')}</div>`;
  const SARAPAN = `<span class="sarapan">${ikon('coffee')}Termasuk sarapan</span>`;
  const MAKS_MALAM = 30, MAKS_TAMU = 20;

  // Pilihan tamu tetap ada bila halaman dimuat ulang.
  const S = { masuk: tambah(hariIni(), 1), keluar: tambah(hariIni(), 2), tamu: 2, kamar: [], isian: {}, bed: 0, bayar: 'dp', cara: 'qris', bank: 'BCA', dilihat: null, ganti: false };
  try { Object.assign(S, JSON.parse(sessionStorage.getItem('tgc-pilihan'))); } catch { /* mulai dari awal */ }
  if (S.masuk < hariIni() || S.keluar <= S.masuk) Object.assign(S, { masuk: tambah(hariIni(), 1), keluar: tambah(hariIni(), 2), kamar: [] });
  const simpan = () => { try { sessionStorage.setItem('tgc-pilihan', JSON.stringify(S)); } catch { /* abaikan */ } };
  const gagal = await Gudang.siap(S.dilihat);
  if (gagal?.galat) { $('v-beranda').innerHTML = `<div class="isi"><p class="kabar" style="margin-top:20px">${gagal.galat}</p></div>`; return; }
  const MODE = Gudang.mode;
  document.querySelector('.coba').hidden = MODE === 'midtrans';
  const BANK = ['BCA', 'BNI', 'BRI', 'Mandiri'];
  const aturan = Gudang.data().aturan, bedMaks = n => n * aturan.extraBed.maksPerKamar;
  const dilihat = () => S.dilihat && Gudang.cari(S.dilihat.kode, S.dilihat.wa); // pesanan yang sedang ditampilkan

  const lama = () => selisih(S.masuk, S.keluar);
  const terpilih = d => S.kamar.map(id => d.rooms.find(r => r.id === id)).filter(Boolean);
  const totalPilihan = d => terpilih(d).reduce((n, r) => n + hargaMenginap(d, r, S.masuk, S.keluar).total, 0);
  const kapasitas = d => terpilih(d).reduce((n, r) => n + r.capacity, 0);

  // --- Beranda ---
  function gambarBeranda() {
    const d = Gudang.data(), n = lama();
    // Di formulir, kamar yang keburu diambil tamu lain jangan hilang diam-diam; tamu diberi tahu saat mengirim.
    if (!['pesan', 'bayar'].includes(tampilan())) S.kamar = S.kamar.filter(id => kosong(d, id, S.masuk, S.keluar));
    $('t-masuk').textContent = pendek(S.masuk); $('t-keluar').textContent = pendek(S.keluar); $('t-tamu').textContent = S.tamu + ' orang';
    $('kurang').disabled = S.tamu <= 1; $('lebih').disabled = S.tamu >= MAKS_TAMU;
    const buka = d.rooms.filter(r => kosong(d, r.id, S.masuk, S.keluar)), tutup = d.rooms.filter(r => !buka.includes(r));
    buka.sort((a, b) => (b.capacity >= S.tamu) - (a.capacity >= S.tamu));
    $('judul-kamar').textContent = buka.length ? `${buka.length} kamar kosong` : 'Semua kamar penuh';
    $('ket-kamar').textContent = `${pendek(S.masuk)} sampai ${pendek(S.keluar)}, ${n} malam, ${S.tamu} orang`;
    const muat = buka.reduce((x, r) => x + r.capacity, 0) + bedMaks(buka.length), saran = $('saran');
    saran.hidden = !buka.length || buka.some(r => r.capacity + bedMaks(1) >= S.tamu);
    saran.textContent = muat >= S.tamu ? `Untuk ${S.tamu} orang, pilih beberapa kamar sekaligus.` : `Kamar yang kosong hanya muat ${muat} orang di tanggal ini, sudah dengan extra bed.`;
    $('daftar').innerHTML = buka.map(r => {
      const h = hargaMenginap(d, r, S.masuk, S.keluar), ya = S.kamar.includes(r.id), hemat = h.normal > h.total;
      return `<article class="kotak kamar ${ya ? 'dipilih' : ''}"><div class="foto">${gambar(r)}</div><div class="ket"><div class="judul"><h3>${esc(r.name)}</h3><button type="button" class="teks" data-detail="${esc(r.id)}" aria-label="Lihat detail ${esc(r.name)}"><span>Lihat </span>detail</button></div><div class="tipe"><span>${esc(r.type)}</span>${fasilitas(r)}</div></div>` +
        `<div class="janji">${SARAPAN}<span>${ikon('check')}Bisa bayar DP ${aturan.dpPersen}%</span><span>${ikon('check')}Extra bed tersedia</span></div>` +
        `<div class="nilai">${hemat ? `<div><span class="hemat">Hemat ${rp(h.normal - h.total)}</span> <s>${rp(h.normal)}</s></div>` : ''}<div class="harga">${rp(h.total)}</div><small>${n} malam, belum termasuk pajak</small></div>` +
        `<button type="button" class="btn ${ya ? 'alt' : ''}" data-kamar="${esc(r.id)}" aria-pressed="${ya}" aria-label="${ya ? 'Batal pilih' : 'Pilih'} ${esc(r.name)}">${ya ? 'Batal' : 'Pilih'}</button></article>`;
    }).join('');
    $('penuh').innerHTML = tutup.length ? `<ul class="kotak">${tutup.map(r => {
      const m = kosongBerikutnya(d, r.id, S.masuk, n);
      return `<li><span><b>${esc(r.name)}</b> ${esc(r.type)}, penuh di tanggal ini</span>${m ? `<button type="button" class="teks" data-pindah="${m}">Kosong ${pendek(m)}, pakai tanggal ini</button>` : ''}</li>`;
    }).join('')}</ul>` : '';
    gambarBar(d);
    simpan();
  }
  function gambarBar(d) {
    const ada = S.kamar.length > 0 && tampilan() === 'beranda';
    $('bar').hidden = !ada; document.body.classList.toggle('ada-bar', ada);
    if (!ada) return;
    const muat = kapasitas(d), kurang = muat + bedMaks(S.kamar.length) < S.tamu;
    $('bar-kamar').textContent = S.kamar.length === 1 ? terpilih(d)[0].name : `${S.kamar.length} kamar`;
    $('bar-ket').textContent = kurang ? `Muat ${muat + bedMaks(S.kamar.length)} dari ${S.tamu} orang, tambah kamar` : muat < S.tamu ? `${lama()} malam, perlu ${S.tamu - muat} extra bed` : `${lama()} malam, ${S.tamu} orang`;
    $('bar-harga').textContent = rp(totalPilihan(d)); $('lanjut').disabled = kurang; $('lanjut').style.opacity = kurang ? .45 : '';
  }

  // --- Kalender ---
  let bulan = 0, menunggu = 'masuk', awal = null;
  const awalBulan = i => { const [y, m] = hariIni().split('-').map(Number); return new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 10); };
  /** Satu bulan. `pilih`: { menunggu, a, z }, `habis(t)`: malam itu tidak bisa dipesan. */
  function satuBulan(i, { menunggu, a, z }, habis) {
    const kini = hariIni(), batas = tambah(kini, 365), satu = awalBulan(i), jumlah = selisih(satu, awalBulan(i + 1));
    let isi = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(x => `<small>${x}</small>`).join('') + '<span></span>'.repeat(hariKe(satu));
    for (let n = 0; n < jumlah; n++) {
      const t = tambah(satu, n), penuh = t >= kini && habis(t);
      const mati = menunggu === 'masuk' ? t < kini || t > batas || penuh : t <= a || selisih(a, t) > MAKS_MALAM;
      const kelas = t === a || t === z ? 'ujung' : z && t > a && t < z ? 'antara' : penuh ? 'habis' : '';
      isi += `<button type="button" class="${kelas}" data-tgl="${t}" aria-label="${lengkap(t)}${penuh ? ', penuh' : ''}" ${mati ? 'disabled' : ''}>${n + 1}</button>`;
    }
    return `<h3>${tgl(satu, { month: 'long', year: 'numeric' })}</h3><div class="kisi">${isi}</div>`;
  }
  function gambarKalender() {
    const d = Gudang.data(), habis = t => !d.rooms.some(r => kosong(d, r.id, t, tambah(t, 1)));
    $('kal-ket').textContent = menunggu === 'masuk' ? 'Pilih tanggal check-in' : 'Pilih tanggal check-out';
    $('bln-mundur').disabled = bulan === 0; $('bln-maju').disabled = bulan >= 11;
    $('bulan').innerHTML = [bulan, bulan + 1].map(i => `<div>${satuBulan(i, { menunggu, a: awal ?? S.masuk, z: awal ? null : S.keluar }, habis)}</div>`).join('');
  }
  const bulanKe = iso => { const [y, m] = hariIni().split('-').map(Number), [y2, m2] = iso.split('-').map(Number); return Math.max(0, (y2 - y) * 12 + m2 - m); };
  function bukaKalender(mana) {
    menunggu = mana; awal = mana === 'keluar' ? S.masuk : null;
    bulan = bulanKe(S.masuk);
    gambarKalender(); $('kalender').showModal();
  }
  $('bulan').addEventListener('click', e => {
    const t = e.target.closest('[data-tgl]')?.dataset.tgl;
    if (!t) return;
    if (menunggu === 'masuk') { awal = t; menunggu = 'keluar'; gambarKalender(); $('bulan').querySelector(`[data-tgl="${tambah(t, 1)}"]`)?.focus(); return; }
    S.masuk = awal; S.keluar = t; awal = null;
    $('kalender').close(); gambarBeranda();
  });
  $('b-masuk').onclick = () => bukaKalender('masuk'); $('b-keluar').onclick = () => bukaKalender('keluar');
  $('bln-mundur').onclick = () => { bulan--; gambarKalender(); }; $('bln-maju').onclick = () => { bulan++; gambarKalender(); };
  $('kal-tutup').onclick = () => $('kalender').close();
  for (const id of ['kalender', 'chat', 'lihat']) $(id).addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  $('kurang').onclick = () => { S.tamu--; gambarBeranda(); }; $('lebih').onclick = () => { S.tamu++; gambarBeranda(); };
  const pilih = id => { S.kamar = S.kamar.includes(id) ? S.kamar.filter(x => x !== id) : [...S.kamar, id]; gambarBeranda(); };
  // Jendela foto dan rincian kamar.
  function lihat(isi, id) {
    $('lihat-isi').innerHTML = isi; $('lihat-pilih').hidden = !id || S.kamar.includes(id);
    $('lihat-pilih').onclick = () => { pilih(id); $('lihat').close(); };
    $('lihat').showModal(); $('lihat').scrollTop = 0;
  }
  $('lihat-tutup').onclick = () => $('lihat').close();
  $('galeri').addEventListener('click', () => lihat(`<h2>Foto</h2><div class="album">${Gudang.data().galeri.map((f, i) => `<img src="${esc(f)}" alt="Foto penginapan ${i + 1}">`).join('')}</div>`));
  function detail(id) {
    const d = Gudang.data(), r = d.rooms.find(x => x.id === id), h = hargaMenginap(d, r, S.masuk, S.keluar);
    lihat(`<div class="foto">${gambar(r)}</div><h2>${esc(r.name)}</h2><p>${esc(r.type)}</p>${fasilitas(r)}<h3>Harga per malam</h3>` + h.rincian.map(m => baris(pendek(m.tgl) + (m.diskon ? `, diskon ${m.diskon}%` : ''), rp(m.harga))).join('') +
      `<div class="l akhir"><span>Total ${lama()} malam</span><span class="harga">${rp(h.total)}</span></div><small>Termasuk sarapan, belum termasuk pajak ${aturan.pajakPersen}%. Extra bed ${rp(aturan.extraBed.harga)} per malam.</small>`, id);
  }
  $('daftar').addEventListener('click', e => {
    const lebih = e.target.closest('[data-detail]')?.dataset.detail;
    if (lebih) { detail(lebih); return; }
    const id = e.target.closest('[data-kamar]')?.dataset.kamar;
    if (!id) return;
    pilih(id); $('daftar').querySelector(`[data-kamar="${id}"]`)?.focus({ preventScroll: true });
  });
  $('penuh').addEventListener('click', e => {
    const m = e.target.closest('[data-pindah]')?.dataset.pindah;
    if (!m) return;
    const n = lama(); S.masuk = m; S.keluar = tambah(m, n); gambarBeranda(); $('kamar').scrollIntoView();
  });
  $('lanjut').onclick = () => { S.ganti = false; S.bed = Math.min(bedMaks(S.kamar.length), Math.max(S.bed, S.tamu - kapasitas(Gudang.data()), 0)); simpan(); location.hash = 'pesan'; };

  // --- Formulir ---
  const baris = (a, b, k = '') => `<div class="l ${k}"><span>${a}</span><b>${b}</b></div>`;
  const draf = () => ({ kamar: S.kamar, masuk: S.masuk, keluar: S.keluar, bed: S.bed, tamu: S.tamu });
  const perluBed = () => Math.max(0, S.tamu - kapasitas(Gudang.data()));
  function gambarRingkas() {
    S.bed = Math.min(S.bed, bedMaks(S.kamar.length));
    const d = Gudang.data(), h = Gudang.harga(draf());
    $('t-bed').textContent = S.bed; $('bed-kurang').disabled = S.bed <= perluBed(); $('bed-lebih').disabled = S.bed >= bedMaks(S.kamar.length);
    $('ket-bed').textContent = `${rp(aturan.extraBed.harga)} per malam` + (perluBed() ? `, minimal ${perluBed()} untuk ${S.tamu} orang` : '');
    $('ringkas').innerHTML = `<div class="foto">${gambar(terpilih(d)[0])}</div><div class="dalam">` +
      baris('Check-in', `${pendek(S.masuk)}, jam ${d.usaha.jamMasuk}`) + baris('Check-out', `${pendek(S.keluar)}, jam ${d.usaha.jamKeluar}`) + baris('Tamu', S.tamu + ' orang') +
      terpilih(d).map(r => {
        const x = hargaMenginap(d, r, S.masuk, S.keluar);
        return baris(esc(r.name), rp(x.total)) + (x.rincian.length <= 7 ? x.rincian.map(m => `<div class="l sub"><span>${pendek(m.tgl)}${m.diskon ? `, diskon ${m.diskon}%` : ''}</span><span>${rp(m.harga)}</span></div>`).join('') : '');
      }).join('') + (h.biayaBed ? baris(`${S.bed} extra bed`, rp(h.biayaBed)) : '') + baris(`Pajak ${aturan.pajakPersen}%`, rp(h.pajak)) +
      `<div class="l akhir"><span>Total ${lama()} malam</span><span class="harga">${rp(h.total)}</span></div><small>Sudah termasuk sarapan</small></div>`;
  }
  $('bed-kurang').onclick = () => { S.bed--; simpan(); gambarRingkas(); }; $('bed-lebih').onclick = () => { S.bed++; simpan(); gambarRingkas(); };
  $('jam').innerHTML = '<option value="">Belum tahu</option>' + Array.from({ length: 9 }, (_, i) => `<option>${14 + i}.00</option>`).join('');
  const kolom = ['nama', 'wa', 'email', 'jam', 'catatan'];
  kolom.forEach(k => { $(k).value = S.isian[k] ?? ''; });
  $('form').addEventListener('input', e => { S.isian[e.target.id] = e.target.value; simpan(); salah(e.target.id, ''); $('s-form').textContent = ''; });
  function salah(k, teks) { const s = $('s-' + k); if (!s) return; s.textContent = teks; $(k).setAttribute('aria-invalid', !!teks); if (teks) $(k).setAttribute('aria-describedby', 's-' + k); }
  function pemesan() {
    const nama = $('nama').value.trim(), wa = nomorWa($('wa').value), email = $('email').value.trim();
    salah('nama', nama ? '' : 'Nama belum diisi.');
    salah('wa', wa ? '' : $('wa').value.trim() ? 'Nomor ini belum benar. Contoh: 0812 3456 7890.' : 'Nomor WhatsApp belum diisi.');
    const surat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    salah('email', surat ? '' : email ? 'Email ini belum benar. Contoh: nama@gmail.com.' : 'Email belum diisi.');
    return nama && wa && surat ? { nama, wa, email, jam: $('jam').value, catatan: $('catatan').value.trim() } : null;
  }
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    if (pemesan()) location.hash = 'bayar'; else $('form').querySelector('[aria-invalid=true]').focus();
  });

  // --- Pembayaran ---
  const pil = (grup, nilai, judul, ket, kanan) => `<button type="button" class="pil" role="radio" aria-checked="${S[grup] === nilai}" data-grup="${grup}" data-nilai="${nilai}">${grup === 'cara' ? ikon(nilai === 'va' ? 'landmark' : 'qr-code') : ''}<span><b>${judul}</b>${ket ? `<small>${ket}</small>` : ''}${kanan ? `<b>${kanan}</b>` : ''}</span><i></i></button>`;
  const pilihCara = () => pil('cara', 'qris', 'QRIS', 'Semua bank dan dompet digital') + pil('cara', 'va', 'Virtual account', 'Transfer ke nomor khusus pesanan ini') +
    (S.cara === 'va' ? `<div class="bank" role="radiogroup" aria-label="Pilih bank">${BANK.map(b => `<button type="button" role="radio" aria-checked="${S.bank === b}" data-grup="bank" data-nilai="${b}">${b}</button>`).join('')}</div>` : '');
  const ATURAN_BATAL = [['Bayar DP', 'Tidak kembali'], ['Lunas, H-7 atau lebih awal', 'Kembali 50%'], ['Lunas, H-6 sampai H-4', 'Belum ditentukan'], ['Lunas, H-3 atau kurang', 'Tidak kembali']];
  const tabelAturan = () => ATURAN_BATAL.map(([a, b]) => baris(a.replace(/H-\d/g, '<span class="rapat">$&</span>'), b)).join('');
  $('b-aturan').innerHTML = '<p>Tanggal atau kamar bisa diganti selama masih kosong, dengan membayar selisih harganya.</p>' + tabelAturan();
  /** Mengganti pilihan tanpa membuang fokus papan ketik. */
  const pasangPilihan = (wadah, gambarUlang) => wadah.addEventListener('click', e => {
    const b = e.target.closest('[data-grup]');
    if (!b) return;
    S[b.dataset.grup] = b.dataset.nilai; simpan(); gambarUlang();
    wadah.querySelector(`[data-grup="${b.dataset.grup}"][data-nilai="${b.dataset.nilai}"]`)?.focus({ preventScroll: true });
  });
  const pesananGanti = () => { const p = S.ganti && dilihat(); return p && p.status === 'menunggu' ? p : null; };
  const kepalaKamar = (rooms, ket) => `<div class="mini"><div class="foto">${gambar(rooms[0])}</div><div><b>${rooms.map(r => esc(r.name)).join(', ')}</b><small>${ket}</small></div></div>`;
  function gambarBayar() {
    const p = pesananGanti(), h = Gudang.harga(p ?? draf()), n = p ? selisih(p.masuk, p.keluar) : lama();
    const bed = p ? p.bed : S.bed, d = Gudang.data(), x = p ?? S, rooms = x.kamar.map(id => d.rooms.find(r => r.id === id));
    const normal = rooms.reduce((a, r) => a + hargaMenginap(d, r, x.masuk, x.keluar).normal, 0);
    $('b-balik').textContent = p ? 'Kembali ke kode pembayaran' : 'Kembali ke data pemesan'; $('b-balik').href = p ? '#pesanan' : '#pesan';
    $('b-kamar').innerHTML = kepalaKamar(rooms, `${pendek(x.masuk)} sampai ${pendek(x.keluar)}<br>${n} malam, ${x.tamu} orang, termasuk sarapan`);
    $('b-rincian').innerHTML = baris(`Kamar, ${n} malam`, rp(normal)) + (normal > h.biayaKamar ? baris('Potongan harga', `<span class="turun">-${rp(normal - h.biayaKamar)}</span>`) : '') + (bed ? baris(`${bed} extra bed, ${n} malam`, rp(h.biayaBed)) : '') + baris(`Pajak ${aturan.pajakPersen}%`, rp(h.pajak)) + `<div class="l akhir"><span>Total</span><span class="harga">${rp(h.total)}</span></div>`;
    $('b-berapa').innerHTML = pil('bayar', 'dp', `DP ${aturan.dpPersen}%`, 'Sisanya dibayar saat check-in', rp(h.dp)) + pil('bayar', 'lunas', 'Lunas', 'Tidak ada sisa pembayaran', rp(h.total));
    $('b-cara').innerHTML = pilihCara();
    $('bayar').textContent = 'Bayar ' + rp(S.bayar === 'dp' ? h.dp : h.total);
    $('b-ket').textContent = p ? 'Kode yang lama langsung hangus. Sisa waktunya tetap berjalan.' : `Kamar ditahan ${aturan.menitBayar} menit sejak kode pembayaran muncul.`;
  }
  pasangPilihan($('b-berapa'), gambarBayar); pasangPilihan($('b-cara'), gambarBayar);
  /** Tombol dimatikan selama menunggu server, supaya satu ketukan ganda tidak menjadi dua pesanan. */
  async function sibuk(b, kerja) { b.disabled = true; try { return await kerja(); } finally { b.disabled = false; } }
  const namaPenuh = ids => { const d = Gudang.data(); return ids.map(id => d.rooms.find(r => r.id === id).name).join(', '); };
  $('bayar').onclick = async () => {
    $('s-bayar').textContent = '';
    const p = pesananGanti(), cara = { bayar: S.bayar, cara: S.cara, bank: S.bank };
    if (p) {
      const hasil = await sibuk($('bayar'), () => Gudang.gantiCara(p.kode, cara));
      if (hasil?.galat) { $('s-bayar').textContent = hasil.galat; return; }
    }
    else if (S.ganti) { S.ganti = false; simpan(); location.replace('#pesanan'); return; } // waktunya habis saat memilih
    else {
      const orang = pemesan();
      if (!orang) { location.replace('#pesan'); return; }
      const hasil = await sibuk($('bayar'), () => Gudang.pesan({ ...orang, ...draf() }, cara));
      if (hasil.galat) { gambarBayar(); $('s-bayar').textContent = hasil.galat; return; }
      if (hasil.penuh) { $('s-bayar').textContent = `${namaPenuh(hasil.penuh)} baru saja dipesan tamu lain. Belum ada yang dibayar. Silakan pilih kamar atau tanggal lain.`; return; }
      S.dilihat = { kode: hasil.pesanan.kode, wa: orang.wa };
      S.kamar = []; S.bed = 0; S.isian = {}; kolom.forEach(k => { $(k).value = ''; });
    }
    S.ganti = false; simpan(); location.replace('#pesanan');
  };

  // --- Pesanan ---
  const sisaWaktu = t => { const s = Math.max(0, Math.ceil((t.batas - Date.now()) / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const uji = isi => `<div class="staf"><h3>Khusus versi coba</h3>${isi}</div>`;
  let kabar = '', jam = null;
  /** Menyamakan pesanan yang ditampilkan dengan keadaan terbaru, termasuk nasib perubahan yang sedang dibayar. */
  async function perbarui() {
    const { kode, wa } = S.dilihat, u = dilihat()?.perubahan, h = await Gudang.ambil(kode, wa), p = dilihat();
    if (h?.galat || S.dilihat?.kode !== kode) return false;
    if (u && !p?.perubahan) kabar = p.masuk === u.masuk && p.keluar === u.keluar && p.kamar.join() === u.kamar.join()
      ? 'Selisih sudah dibayar. Booking Anda sudah diganti.' : 'Waktu pembayaran selisih habis. Booking Anda tetap di tanggal dan kamar semula.';
    return true;
  }
  function gambarPesanan() {
    clearInterval(jam);
    const p = dilihat();
    $('cek').hidden = !!p;
    if (!p) { $('hasil').innerHTML = ''; return; }
    const t = p.perubahan ? p.perubahan.tagihan : p.status === 'menunggu' ? p.tagihan : null;
    if (t) gambarKode(p, t); else if (p.status === 'hangus') $('hasil').innerHTML = `<h2>Waktu pembayaran habis</h2><p>Kode pembayarannya sudah hangus dan kamarnya terbuka lagi untuk tamu lain. Belum ada yang dibayar.</p><button type="button" class="btn" data-aksi="ulang">Pesan lagi</button><button type="button" class="btn alt" data-aksi="lain">Cek pesanan lain</button>`;
    else if (p.status === 'perlu_admin') $('hasil').innerHTML = `<h2>Pembayaran masuk, kamarnya sudah terisi</h2><p>Pembayaran Anda masuk setelah waktunya habis, dan kamarnya sudah dipesan tamu lain. Uang Anda tercatat. Hubungi admin dengan kode ${esc(p.kode)} untuk pindah tanggal atau pengembalian.</p><button type="button" class="btn" data-aksi="wa">Hubungi penginapan</button>`;
    else if (p.status === 'dibatalkan') $('hasil').innerHTML = `<h2>Booking dibatalkan</h2><p>Booking ${esc(p.kode)} sudah dibatalkan oleh penginapan. Hubungi admin kalau ada pertanyaan.</p><button type="button" class="btn" data-aksi="wa">Hubungi penginapan</button><button type="button" class="btn alt" data-aksi="lain">Cek pesanan lain</button>`;
    else gambarJadi(p);
  }
  function gambarKode(p, t) {
    const untuk = p.perubahan ? 'Selisih harga' : p.bayar === 'dp' ? `DP ${aturan.dpPersen}%` : 'Pembayaran lunas';
    $('hasil').innerHTML = `<h2>${t.cara === 'va' ? 'Transfer untuk membayar' : 'Scan untuk membayar'}</h2><div class="waktu"><span>Kamar ditahan untuk Anda</span><b id="sisa" role="timer">${sisaWaktu(t)}</b></div><div class="kodebayar">` +
      (t.cara === 'va' ? `<small>${MODE === 'midtrans' ? 'Nomor' : 'Contoh nomor'} ${t.kodePerusahaan ? 'pembayaran' : 'virtual account'} ${esc(t.bank)}${t.kodePerusahaan ? `, kode perusahaan ${esc(t.kodePerusahaan)}` : ''}</small><div class="nova" id="nova">${esc(t.nomor)}</div>` : t.qr ? `<b>QRIS</b><img src="${esc(t.qr)}" alt="Kode QRIS untuk pesanan ini">` : '<b>QRIS</b><img src="qr-contoh.png" alt="Contoh kode QR, bukan kode pembayaran asli"><small>Contoh, bukan kode asli</small>') +
      `<div style="margin-top:10px"><small>${untuk} untuk ${esc(namaPenuh((p.perubahan ?? p).kamar))}</small></div><div class="nominal">${rp(t.jumlah)}</div></div>` +
      `<p>${t.cara === 'va' ? 'Buka m-banking, pilih virtual account, lalu masukkan nomor di atas.' : 'Buka m-banking atau e-wallet, lalu scan. Kalau membayar dari HP yang sama, simpan dulu gambar QR ini dengan menekannya agak lama.'} Halaman ini berubah sendiri setelah pembayaran masuk.</p><p><small>Kode pesanan ${esc(p.kode)}. Kalau waktunya habis, kode bayar hangus dan ${p.perubahan ? 'booking tetap seperti semula' : 'kamarnya terbuka lagi'}.</small></p>` +
      (t.cara === 'va' ? '<button type="button" class="btn alt" data-aksi="salin">Salin nomor</button>' : '') + `<button type="button" class="btn alt" data-aksi="${p.perubahan ? 'urung' : 'cara'}">${p.perubahan ? 'Tidak jadi mengubah' : 'Ganti cara bayar'}</button>` +
      (MODE === 'midtrans' ? '' : uji('<p>Pembayaran asli baru ada setelah Midtrans tersambung.</p><button type="button" class="btn" data-aksi="terbayar">Anggap sudah dibayar</button><button type="button" class="btn alt" data-aksi="habis">Anggap waktunya habis</button>'));
    let detik = 0, tanya = false;
    const ini = jam = setInterval(async () => {
      if ($('sisa')) $('sisa').textContent = sisaWaktu(t);
      if (tanya || (++detik % 5 && t.batas > Date.now())) return;
      tanya = true; const ada = await perbarui(), q = dilihat(); tanya = false;
      if (jam !== ini || !ada || tampilan() !== 'pesanan') return;
      // Kode yang sama masih menunggu: jangan gambar ulang, supaya nomor yang sedang disalin tidak hilang.
      const s = q?.perubahan ? q.perubahan.tagihan : q?.status === 'menunggu' ? q.tagihan : null;
      if (!s || s.batas <= Date.now()) { gambarPesanan(); scrollTo(0, 0); }
    }, 1000);
  }
  const bisaUbah = p => p.bisaUbah ?? p.masuk > hariIni();
  function gambarJadi(p) {
    const d = Gudang.data(), rooms = p.kamar.map(id => d.rooms.find(r => r.id === id)), sisa = p.total - p.dibayar;
    const aksi = (nama, teks) => `<button type="button" data-aksi="${nama}">${teks}${ikon('chevron-right')}</button>`;
    $('hasil').innerHTML = (kabar ? `<p class="kabar" role="status">${kabar}</p>` : '') + `<div class="sukses">${ikon('check')}<div><h2>Booking terkonfirmasi</h2><p>Tunjukkan kode ini saat check-in.</p></div></div>` +
      `<div class="kotak dalam kode"><div><small>Kode pesanan</small><b id="kode">${esc(p.kode)}</b></div><button type="button" class="teks" data-aksi="salin-kode">Salin</button></div>` +
      `<div class="kotak dalam">${kepalaKamar(rooms, `${p.tamu} orang${p.bed ? `, ${p.bed} extra bed` : ''}, termasuk sarapan<br>Atas nama ${esc(p.nama)}`)}<div class="tanggal"><div><small>Check-in</small><b>${pendek(p.masuk)}</b><small>Mulai ${d.usaha.jamMasuk} WIB</small></div><div><small>Check-out</small><b>${pendek(p.keluar)}</b><small>Sampai ${d.usaha.jamKeluar} WIB</small></div></div></div>` +
      `<div class="kotak dalam"><h3>Pembayaran</h3>${baris('Total', rp(p.total)) + baris(sisa > 0 ? 'Sudah dibayar' : 'Sudah dibayar, lunas', rp(p.dibayar)) + (sisa > 0 ? baris('Dibayar saat check-in', rp(sisa), 'tebal') : sisa < 0 ? baris('Kelebihan bayar, hubungi admin', rp(-sisa), 'tebal') : '')}</div>` +
      `<div class="kotak menu">${(bisaUbah(p) ? aksi('ubah', 'Ganti tanggal atau kamar') : '') + aksi('batal', 'Batalkan pesanan') + aksi('wa', 'Hubungi penginapan') + aksi('lain', 'Cek pesanan lain')}</div>`;
  }
  function bukaWa(p, awalan) {
    const d = Gudang.data();
    const pesan = `Halo ${d.usaha.nama}, saya ${p.nama}. ${awalan}\nKode booking: ${p.kode}\nKamar: ${namaPenuh(p.kamar)}\nCheck-in: ${lengkap(p.masuk)}\nCheck-out: ${lengkap(p.keluar)}\nSudah dibayar: ${rp(p.dibayar)} dari ${rp(p.total)}`;
    if (d.usaha.whatsapp) location.href = `https://wa.me/${nomorWa(d.usaha.whatsapp)}?text=${encodeURIComponent(pesan)}`;
    else { $('chat-isi').value = pesan; $('chat').showModal(); }
  }
  $('hasil').addEventListener('click', async e => {
    const aksi = e.target.closest('[data-aksi]')?.dataset.aksi, p = dilihat();
    if (!aksi) return;
    kabar = '';
    if (aksi === 'terbayar' || aksi === 'habis') {
      const u = p.perubahan;
      await sibuk(e.target, () => aksi === 'terbayar' ? Gudang.terbayar(p.kode) : Gudang.habiskanWaktu(p.kode));
      await perbarui();
      if (u && !dilihat().perubahan) kabar = aksi === 'terbayar' ? 'Selisih sudah dibayar. Booking Anda sudah diganti.' : 'Waktu pembayaran selisih habis. Booking Anda tetap di tanggal dan kamar semula.';
      gambarPesanan(); scrollTo(0, 0);
    } else if (aksi === 'urung') { const h = await sibuk(e.target, () => Gudang.batalUbah(p.kode)); if (h?.galat) kabar = h.galat; gambarPesanan(); }
    else if (aksi === 'cara') { Object.assign(S, { ganti: true, bayar: p.bayar, cara: p.tagihan.cara, bank: p.tagihan.bank || S.bank }); simpan(); location.hash = 'bayar'; }
    else if (aksi === 'ulang') { Object.assign(S, { dilihat: null, ganti: false, masuk: p.masuk, keluar: p.keluar, tamu: p.tamu, kamar: p.kamar, bed: p.bed }); for (const k of kolom) { S.isian[k] = $(k).value = k === 'wa' ? '+' + p.wa : p[k] ?? ''; } simpan(); location.hash = 'kamar'; }
    else if (aksi === 'lain') { S.dilihat = null; simpan(); gambarPesanan(); $('c-kode').focus(); }
    else if (aksi === 'ubah') { U = null; location.hash = 'ubah'; }
    else if (aksi === 'batal') location.hash = 'batal';
    else if (aksi === 'wa') bukaWa(p, '');
    else if (aksi === 'salin' || aksi === 'salin-kode') { const b = e.target; navigator.clipboard?.writeText($(aksi === 'salin' ? 'nova' : 'kode').textContent.replace(/\s/g, '')).then(() => { b.textContent = 'Tersalin'; }, () => { b.textContent = 'Tidak bisa menyalin, tekan agak lama'; }); }
  });
  $('chat-tutup').onclick = () => $('chat').close();
  $('cek').addEventListener('submit', async e => {
    e.preventDefault();
    const wa = nomorWa($('c-wa').value), h = wa && await sibuk($('cek').querySelector('.btn'), () => Gudang.ambil($('c-kode').value, wa)), p = wa && Gudang.cari($('c-kode').value, wa);
    if (h?.galat && h.kode !== 404) { $('s-cek').textContent = h.galat; return; }
    if (p) { S.dilihat = { kode: p.kode, wa }; simpan(); $('s-cek').textContent = ''; $('cek').reset(); gambarPesanan(); }
    else $('s-cek').textContent = 'Pesanan tidak ditemukan. Periksa lagi kode dan nomor WhatsApp-nya.';
  });

  // --- Ganti tanggal atau kamar ---
  let U = null; // { mode, masuk, keluar, kamar, awal, bulan }
  function gambarUbah() {
    const p = dilihat();
    U ??= { mode: 'tanggal', masuk: p.masuk, keluar: p.keluar, kamar: p.kamar, awal: null, bulan: bulanKe(p.masuk) };
    const d = Gudang.data(p.kode), ringkas = (k, m, n) => `${esc(namaPenuh(k))}, ${pendek(m)} sampai ${pendek(n)}`;
    const sama = U.masuk === p.masuk && U.keluar === p.keluar && [...U.kamar].sort().join() === [...p.kamar].sort().join();
    const muat = U.kamar.reduce((n, id) => n + d.rooms.find(r => r.id === id).capacity, 0) + p.bed;
    const cukup = muat >= p.tamu && p.bed <= bedMaks(U.kamar.length);
    let isi = '', bawah = '';
    if (U.mode === 'tanggal') isi = `<div class="dalam-kal"><div class="kal-atas"><button type="button" data-u="mundur" aria-label="Bulan sebelumnya" ${U.bulan ? '' : 'disabled'}>&lsaquo;</button><b>${U.awal ? 'Pilih tanggal check-out' : 'Pilih tanggal check-in'}</b><button type="button" data-u="maju" aria-label="Bulan berikutnya" ${U.bulan < 11 ? '' : 'disabled'}>&rsaquo;</button></div>${satuBulan(U.bulan, { menunggu: U.awal ? 'keluar' : 'masuk', a: U.awal ?? U.masuk, z: U.awal ? null : U.keluar }, t => U.kamar.some(id => !kosong(d, id, t, tambah(t, 1))))}</div><small>Bergaris: ${esc(namaPenuh(U.kamar))} sudah terisi</small>`;
    else isi = d.rooms.map(r => {
      const ya = U.kamar.includes(r.id), ada = kosong(d, r.id, U.masuk, U.keluar);
      return `<button type="button" class="pil" role="checkbox" aria-checked="${ya}" data-ukamar="${esc(r.id)}" ${ada || ya ? '' : 'disabled'}><span><b>${esc(r.name)}</b><small>${ada ? `${esc(r.type)}, untuk ${r.capacity} orang` : 'Penuh di tanggal ini'}</small></span><b>${rp(hargaMenginap(d, r, U.masuk, U.keluar).total)}</b><i></i></button>`;
    }).join('');
    if (!U.awal && !U.kamar.length) bawah = '<p class="kabar">Pilih minimal satu kamar.</p>';
    else if (!U.awal && !cukup) bawah = `<p class="kabar">Kamar ini belum cukup untuk ${p.tamu} orang${p.bed ? ` dengan ${p.bed} extra bed` : ''}. Pilih kamar lain atau tambah kamar.</p>`;
    else if (!U.awal && !sama) {
      const h = Gudang.hitungUbah(p.kode, U);
      if (h.penuh.length) bawah = `<p class="kabar">${esc(namaPenuh(h.penuh))} sudah terisi di sebagian tanggal itu. Pilih tanggal lain atau ganti kamarnya.</p>`;
      else bawah = `<div class="kotak dalam">${baris('Menjadi', ringkas(U.kamar, U.masuk, U.keluar)) + baris('Harga baru', rp(h.total)) + baris('Harga lama', rp(p.total))}<div class="l akhir"><span>${h.selisih > 0 ? 'Selisih dibayar sekarang' : h.selisih < 0 ? 'Lebih murah' : 'Selisih'}</span><span class="harga">${rp(Math.abs(h.selisih))}</span></div></div>` +
        (h.selisih > 0 ? `<h3>Bayar lewat apa?</h3><div>${pilihCara()}</div>` : h.selisih < 0 ? `<p class="kabar">${p.dibayar > h.total ? 'Kelebihan bayarnya diurus oleh admin.' : 'Sisa yang dibayar saat check-in ikut berkurang.'} Aturan ini masih contoh.</p>` : '') +
        `<button type="button" class="btn penuh" data-u="simpan">${h.selisih > 0 ? 'Bayar ' + rp(h.selisih) : 'Ganti sekarang'}</button>` + (h.selisih > 0 ? `<small>Yang lama baru dilepas setelah selisihnya dibayar. Yang baru ditahan ${aturan.menitBayar} menit.</small>` : '');
    }
    $('ubah-isi').innerHTML = `<a href="#pesanan" class="balik">Kembali ke booking</a><h2>Ganti ${U.mode === 'tanggal' ? 'tanggal' : 'kamar'}</h2><p>Sekarang: ${ringkas(p.kamar, p.masuk, p.keluar)}</p><div class="tab"><button type="button" data-u="tanggal" aria-pressed="${U.mode === 'tanggal'}">Ganti tanggal</button><button type="button" data-u="kamar" aria-pressed="${U.mode === 'kamar'}">Ganti kamar</button></div>${isi}<p class="salah" id="s-ubah" role="alert"></p>${bawah}`;
  }
  pasangPilihan($('ubah-isi'), gambarUbah);
  $('ubah-isi').addEventListener('click', async e => {
    const b = e.target.closest('[data-u],[data-tgl],[data-ukamar]');
    if (!b) return;
    const { u, tgl: t, ukamar } = b.dataset;
    if (t) { if (U.awal) Object.assign(U, { masuk: U.awal, keluar: t, awal: null }); else U.awal = t; }
    else if (ukamar) {
      // Satu kamar langsung tertukar; pesanan beberapa kamar dipilih satu per satu.
      if (dilihat().kamar.length === 1 && U.kamar.length === 1 && !U.kamar.includes(ukamar)) U.kamar = [ukamar];
      else U.kamar = U.kamar.includes(ukamar) ? U.kamar.filter(x => x !== ukamar) : [...U.kamar, ukamar];
    } else if (u === 'mundur') U.bulan--; else if (u === 'maju') U.bulan++;
    else if (u === 'tanggal' || u === 'kamar') Object.assign(U, { mode: u, awal: null });
    else if (u === 'simpan') {
      const hasil = await sibuk(b, () => Gudang.ubah(S.dilihat.kode, U, { cara: S.cara, bank: S.bank }));
      if (hasil.galat) { gambarUbah(); $('s-ubah').textContent = hasil.galat; return; }
      if (hasil.penuh) { gambarUbah(); $('s-ubah').textContent = `${namaPenuh(hasil.penuh)} baru saja dipesan tamu lain.`; return; }
      kabar = hasil.pesanan.perubahan ? '' : 'Booking Anda sudah diganti.'; U = null; location.replace('#pesanan'); return;
    }
    gambarUbah();
    const lagi = t ? `[data-tgl="${t}"]:enabled` : ukamar ? `[data-ukamar="${ukamar}"]` : `[data-u="${u}"]`;
    $('ubah-isi').querySelector(lagi)?.focus({ preventScroll: true });
  });

  // --- Pembatalan ---
  function gambarBatal() {
    const p = dilihat(), h = selisih(hariIni(), p.masuk), lunas = p.dibayar >= p.total;
    const [judul, ket] = !lunas ? [`${rp(p.dibayar)} tidak dapat dikembalikan`, 'Uang muka hangus kalau booking dibatalkan.']
      : h >= 7 ? [`${rp(Math.floor(p.dibayar / 2))} dikembalikan`, `Itu 50% dari ${rp(p.dibayar)}, karena check-in masih ${h} hari lagi.`]
      : h > 3 ? ['Pengembalian belum ditentukan', `Check-in ${h} hari lagi. Aturan untuk H-6 sampai H-4 belum ditentukan.`]
      : [`${rp(p.dibayar)} tidak dapat dikembalikan`, 'Check-in tinggal 3 hari atau kurang.'];
    $('batal-isi').innerHTML = `<a href="#pesanan" class="balik">Kembali ke booking</a><h2>Batalkan booking</h2><p>${esc(namaPenuh(p.kamar))}, ${pendek(p.masuk)} sampai ${pendek(p.keluar)}</p><div class="kabar"><b>${judul}</b><br>${ket}${h > 0 ? ' Kalau kamarnya masih kosong, Anda bisa ganti tanggal saja.' : ''}</div><h3>Aturan pembatalan</h3><div class="kotak dalam">${tabelAturan()}</div><p style="margin-top:14px">Pembatalan dan pengembalian uang diurus oleh admin.</p>${h > 0 ? '<a class="btn penuh" href="#ubah">Ganti tanggal saja</a>' : ''}<button type="button" class="btn alt penuh" id="batal-wa">Hubungi admin lewat WhatsApp</button>`;
    $('batal-wa').onclick = () => bukaWa(p, 'Saya ingin membatalkan booking.');
  }

  // --- Pindah halaman ---
  function tampilan() {
    const h = location.hash.slice(1), p = dilihat();
    if (h === 'pesanan') return h;
    if (h === 'pesan') return S.kamar.length ? h : 'beranda';
    if (h === 'bayar') return S.ganti ? (pesananGanti() ? h : 'pesanan') : S.kamar.length ? h : 'beranda';
    if (h === 'ubah') return p?.status === 'confirmed' && !p.perubahan && bisaUbah(p) ? h : 'pesanan';
    if (h === 'batal') return p?.status === 'confirmed' ? h : 'pesanan';
    return 'beranda';
  }
  let lalu = null;
  function rute() {
    const v = tampilan();
    clearInterval(jam);
    if (v === 'pesan') S.ganti = false;
    for (const x of ['beranda', 'pesan', 'bayar', 'pesanan', 'ubah', 'batal']) $('v-' + x).hidden = x !== v;
    document.body.classList.toggle('dalam-alur', v !== 'beranda');
    gambarBeranda();
    if (v !== lalu && ['beranda', 'ubah'].includes(v)) Gudang.segarkan?.().then(() => { if (tampilan() !== v || lalu !== v) return; gambarBeranda(); if (v === 'ubah') gambarUbah(); });
    if ((v === 'pesan' || (v === 'bayar' && !S.ganti)) && kapasitas(Gudang.data()) + bedMaks(S.kamar.length) < S.tamu) { location.replace('#kamar'); return; }
    if (v === 'bayar' && !S.ganti && !pemesan()) { location.replace('#pesan'); return; }
    if (v === 'pesan') gambarRingkas();
    if (v === 'bayar') { $('s-bayar').textContent = ''; gambarBayar(); }
    if (v === 'ubah') { if (lalu !== 'ubah') U = null; gambarUbah(); }
    if (v === 'batal') gambarBatal();
    if (v === 'pesanan') gambarPesanan(); else kabar = '';
    const ke = v === 'beranda' && $(location.hash.slice(1));
    if (ke) ke.scrollIntoView(); else if (v !== lalu || location.hash === '#beranda') scrollTo({ top: 0, behavior: 'instant' });
    lalu = v;
  }
  addEventListener('hashchange', rute);
  addEventListener('storage', () => { gambarBeranda(); if (tampilan() === 'pesanan') gambarPesanan(); });

  // --- Isi tetap ---
  const u = Gudang.data().usaha;
  $('galeri').hidden = !Gudang.data().galeri.length; $('galeri').classList.toggle('satu', Gudang.data().galeri.length < 5);
  $('galeri').innerHTML = Gudang.data().galeri.slice(0, 5).map((f, i) => `<button type="button" ${i ? 'tabindex="-1" aria-hidden="true"' : 'aria-label="Lihat semua foto"'}><img src="${esc(f)}" alt=""></button>`).join('') + '<span>Lihat semua foto</span>';
  $('alamat').innerHTML = ikon('map-pin') + esc(u.alamat || 'Alamat belum diisi');
  $('mulai').textContent = rp(Math.min(...Gudang.data().rooms.map(r => r.weekdayPrice)));
  $('i-masuk').textContent = `Mulai ${u.jamMasuk} WIB`; $('i-keluar').textContent = `Sampai ${u.jamKeluar} WIB`;
  $('layanan-isi').innerHTML = Gudang.data().services.map(s => `<li><span>${esc(s.name)}</span><b>${rp(s.price)} per ${esc(s.unit)}</b></li>`).join('');
  $('kontak-isi').innerHTML = [['Alamat', u.alamat || 'Belum diisi'], ['WhatsApp', u.whatsapp || 'Belum diisi'], ['Check-in', `mulai jam ${u.jamMasuk}`], ['Check-out', `paling lambat jam ${u.jamKeluar}`]].map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
  $('menit').textContent = aturan.menitBayar;
  rute();
})();
