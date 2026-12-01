
const mongoose = require("mongoose");
const DetailLayanan = require("../models/DetailLayanan");
const Transaksi = require("../models/Transaksi");
const Layanan = require("../models/Layanan");

// Validasi data detail layanan sekaligus jadwal booking
const validateDetailLayanan = async (data) => {
  const {
    id_transaksi,
    id_layanan,
    jumlah,
    harga_satuan,
    tanggal_mulai,
    jam_mulai,
    tanggal_selesai,
    status_booking
  } = data;

  if (
    !id_transaksi ||
    !id_layanan ||
    jumlah === undefined ||
    harga_satuan === undefined ||
    !tanggal_mulai ||
    !jam_mulai ||
    !tanggal_selesai ||
    !status_booking ||
    !String(status_booking).trim()
  ) {
    throw new Error("Semua data detail layanan dan booking harus diisi");
  }

  // Validasi transaksi
  const transaksi = await Transaksi.findOne({ id_transaksi });

  if (!transaksi) {
    throw new Error("Transaksi tidak ditemukan");
  }

  // Validasi layanan
  const layanan = await Layanan.findOne({ id_layanan });

  if (!layanan) {
    throw new Error("Layanan tidak ditemukan");
  }

  // Validasi jumlah
  const jumlahAngka = Number(jumlah);

  if (!Number.isInteger(jumlahAngka) || jumlahAngka < 1) {
    throw new Error("Jumlah layanan minimal 1 dan harus berupa bilangan bulat");
  }

  // Validasi harga
  const hargaAngka = Number(harga_satuan);

  if (
    !Number.isFinite(hargaAngka) ||
    hargaAngka < 0 ||
    hargaAngka > 9999999999.99
  ) {
    throw new Error("Harga satuan tidak valid");
  }

  // Validasi format jam HH:mm
  const formatJam = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (!formatJam.test(jam_mulai)) {
    throw new Error("Format jam mulai harus HH:mm");
  }

  // Validasi tanggal
  const tanggalMulai = new Date(tanggal_mulai);
  const tanggalSelesai = new Date(tanggal_selesai);

  if (
    Number.isNaN(tanggalMulai.getTime()) ||
    Number.isNaN(tanggalSelesai.getTime())
  ) {
    throw new Error("Format tanggal tidak valid");
  }

  // Mengatur jam mulai untuk membandingkan waktu
  const [jam, menit] = jam_mulai.split(":").map(Number);

  tanggalMulai.setHours(jam, menit, 0, 0);

  if (tanggalSelesai <= tanggalMulai) {
    throw new Error("Tanggal selesai harus setelah waktu mulai");
  }

  // Validasi status booking
  const status = String(status_booking).trim();

  if (status.length > 20) {
    throw new Error("Status booking maksimal 20 karakter");
  }

  return {
    id_transaksi,
    id_layanan,
    jumlah: jumlahAngka,
    harga_satuan: hargaAngka,
    tanggal_mulai: new Date(tanggal_mulai),
    jam_mulai,
    tanggal_selesai: tanggalSelesai,
    status_booking: status
  };
};

// Membuat ID Detail Layanan Auto Increment
const generateDetailLayananId = async () => {
  const counters = mongoose.connection.collection("counters");

  const counter = await counters.findOneAndUpdate(
    { _id: "detail_layanan" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  if (counter.seq > 9999) {
    throw new Error("ID detail layanan sudah mencapai batas maksimal");
  }

  return String(counter.seq);
};

// 1. Tampilkan Semua Detail Layanan
exports.getAllDetailLayanan = async (req, res) => {
  try {
    const detail = await DetailLayanan.find().sort({
      id_detail_layanan: 1
    });

    res.status(200).json({
      success: true,
      total: detail.length,
      data: detail
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal mengambil data detail layanan",
      error: error.message
    });
  }
};

// 2. Tampilkan Detail Layanan Berdasarkan ID
exports.getDetailLayananById = async (req, res) => {
  try {
    const detail = await DetailLayanan.findOne({
      id_detail_layanan: req.params.id
    });

    if (!detail) {
      return res.status(404).json({
        success: false,
        message: "Detail layanan tidak ditemukan"
      });
    }

    res.status(200).json({
      success: true,
      data: detail
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// 3. Tampilkan Detail Layanan Berdasarkan Transaksi
exports.getDetailByTransaksi = async (req, res) => {
  try {
    const { id_transaksi } = req.params;

    const detail = await DetailLayanan.find({
      id_transaksi
    });

    res.status(200).json({
      success: true,
      total: detail.length,
      data: detail
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal mengambil detail layanan transaksi",
      error: error.message
    });
  }
};

// 4. Tambah Detail Layanan sekaligus Booking
exports.createDetailLayanan = async (req, res) => {
  try {
    const dataValid = await validateDetailLayanan(req.body);

    const id_detail_layanan = await generateDetailLayananId();

    const detailBaru = await DetailLayanan.create({
      id_detail_layanan,
      ...dataValid
    });

    res.status(201).json({
      success: true,
      message: "Detail layanan dan booking berhasil ditambahkan",
      data: detailBaru
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Gagal menambahkan detail layanan",
      error: error.message
    });
  }
};

// 5. Update Detail Layanan sekaligus Jadwal Booking
exports.updateDetailLayanan = async (req, res) => {
  try {
    const detail = await DetailLayanan.findOne({
      id_detail_layanan: req.params.id
    });

    if (!detail) {
      return res.status(404).json({
        success: false,
        message: "Detail layanan tidak ditemukan"
      });
    }

    const dataValid = await validateDetailLayanan(req.body);

    detail.id_transaksi = dataValid.id_transaksi;
    detail.id_layanan = dataValid.id_layanan;
    detail.jumlah = dataValid.jumlah;
    detail.harga_satuan = dataValid.harga_satuan;
    detail.tanggal_mulai = dataValid.tanggal_mulai;
    detail.jam_mulai = dataValid.jam_mulai;
    detail.tanggal_selesai = dataValid.tanggal_selesai;
    detail.status_booking = dataValid.status_booking;

    await detail.save();

    res.status(200).json({
      success: true,
      message: "Detail layanan dan booking berhasil diperbarui",
      data: detail
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Gagal memperbarui detail layanan",
      error: error.message
    });
  }
};

// 6. Hapus Detail Layanan sekaligus Data Booking
exports.deleteDetailLayanan = async (req, res) => {
  try {
    const detail = await DetailLayanan.findOneAndDelete({
      id_detail_layanan: req.params.id
    });

    if (!detail) {
      return res.status(404).json({
        success: false,
        message: "Detail layanan tidak ditemukan"
      });
    }

    res.status(200).json({
      success: true,
      message: "Detail layanan dan data booking berhasil dihapus",
      data: detail
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal menghapus detail layanan",
      error: error.message
    });
  }
};
