const mongoose = require("mongoose");
const Review = require("../models/Review");
const Transaksi = require("../models/Transaksi");
const User = require("../models/User");

// Generate ID Review Auto Increment
const generateReviewId = async () => {
  const counters = mongoose.connection.collection("counters");

  const counter = await counters.findOneAndUpdate(
    { _id: "review" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  if (counter.seq > 9999) {
    throw new Error("ID review sudah mencapai batas maksimal");
  }

  return String(counter.seq);
};

// 1. Tampilkan Semua Review (beserta username user)
exports.getAllReview = async (req, res) => {
  try {
    const reviews = await Review.find().sort({ tanggal_review: -1 }).lean();
    const users = await User.find().select("id_user username nama").lean();

    const userMap = {};
    users.forEach((u) => {
      userMap[String(u.id_user)] = u.username || u.nama || "Pelanggan MEUW";
    });

    const dataWithUser = reviews.map((r) => {
      const displayUsername = userMap[String(r.id_user)] || "Pelanggan MEUW";
      return {
        ...r,
        username: displayUsername,
        nama_user: displayUsername,
      };
    });

    res.status(200).json({
      success: true,
      total: dataWithUser.length,
      data: dataWithUser,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal mengambil data review",
      error: error.message,
    });
  }
};

// 2. Tampilkan Review Milik User
exports.getReviewByUser = async (req, res) => {
  try {
    const review = await Review.findOne({ id_user: String(req.params.id_user) }).lean();

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "User ini belum membuat review",
      });
    }

    const user = await User.findOne({ id_user: String(req.params.id_user) })
      .select("username nama")
      .lean();
    const displayUsername = user?.username || user?.nama || "Pelanggan MEUW";

    res.status(200).json({
      success: true,
      data: {
        ...review,
        username: displayUsername,
        nama_user: displayUsername,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal mengambil review user",
      error: error.message,
    });
  }
};

// 3. Tambah Review (1 user maksimal 1 review, wajib punya transaksi berstatus "Selesai")
exports.createReview = async (req, res) => {
  try {
    const { id_user, rating, komentar } = req.body;
    const cleanUserId = String(id_user || "").trim();

    if (!cleanUserId || rating === undefined || rating === "") {
      return res.status(400).json({
        success: false,
        message: "ID user dan rating harus diisi",
      });
    }

    const nilaiRating = Number(rating);

    if (
      !Number.isInteger(nilaiRating) ||
      nilaiRating < 1 ||
      nilaiRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating harus berupa bilangan bulat dari 1 sampai 5",
      });
    }

    if (komentar !== undefined && typeof komentar !== "string") {
      return res.status(400).json({
        success: false,
        message: "Komentar harus berupa teks",
      });
    }

    // User harus ada
    const user = await User.findOne({ id_user: cleanUserId });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    // Syarat: user wajib punya minimal 1 transaksi yang berstatus "Selesai"
    const transaksiSelesai = await Transaksi.findOne({
      id_user: cleanUserId,
      status: "Selesai",
    });

    if (!transaksiSelesai) {
      return res.status(403).json({
        success: false,
        message: "Pesananmu belum berstatus Selesai. Selesaikan transaksi terlebih dahulu sebelum membuat review.",
      });
    }

    // Syarat: 1 user maksimal 1 review
    const reviewAda = await Review.findOne({ id_user: cleanUserId });

    if (reviewAda) {
      return res.status(400).json({
        success: false,
        message: "Kamu sudah membuat review",
      });
    }

    const id_review = await generateReviewId();

    const reviewBaru = await Review.create({
      id_review,
      id_user: cleanUserId,
      rating: nilaiRating,
      komentar: komentar || "",
    });

    const displayUsername = user.username || user.nama || "Pelanggan MEUW";

    res.status(201).json({
      success: true,
      message: "Review berhasil ditambahkan",
      data: {
        ...reviewBaru.toObject(),
        username: displayUsername,
        nama_user: displayUsername,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Kamu sudah membuat review",
      });
    }

    res.status(400).json({
      success: false,
      message: "Gagal menambahkan review",
      error: error.message,
    });
  }
};

// 4. Hapus Review
exports.deleteReview = async (req, res) => {
  try {
    const review = await Review.findOneAndDelete({
      id_review: String(req.params.id_review),
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review tidak ditemukan",
      });
    }

    res.status(200).json({
      success: true,
      message: "Review berhasil dihapus",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal menghapus review",
      error: error.message,
    });
  }
};