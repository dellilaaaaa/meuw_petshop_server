const mongoose = require("mongoose");
const Review = require("../models/Review");
const Transaksi = require("../models/Transaksi");
const User = require("../models/User");

// Generate ID Review Auto Increment aman (cek max id_review yang sudah ada di DB)
const generateReviewId = async () => {
  const allReviews = await Review.find().select("id_review").lean();
  let maxExistingId = 0;

  allReviews.forEach((r) => {
    const num = parseInt(r.id_review, 10);
    if (!isNaN(num) && num > maxExistingId) {
      maxExistingId = num;
    }
  });

  const counters = mongoose.connection.collection("counters");
  const currentCounter = await counters.findOne({ _id: "review" });
  const currentSeq = currentCounter?.seq || 0;

  if (currentSeq < maxExistingId) {
    await counters.updateOne(
      { _id: "review" },
      { $set: { seq: maxExistingId } },
      { upsert: true }
    );
  }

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

// Helper mencari User secara akurat (prioritas email/username agar tidak ketukar akun)
const findUserAccurate = async ({ id_user, email, username }) => {
  const cleanEmail = String(email || "").trim();
  const cleanUsername = String(username || "").trim();
  const cleanId = String(id_user || "").trim();

  if (cleanEmail) {
    const byEmail = await User.findOne({ email: cleanEmail });
    if (byEmail) return byEmail;
  }

  if (cleanUsername) {
    const byUsername = await User.findOne({ username: cleanUsername });
    if (byUsername) return byUsername;
  }

  if (cleanId) {
    const orConditions = [{ id_user: cleanId }];
    if (mongoose.Types.ObjectId.isValid(cleanId)) {
      orConditions.push({ _id: cleanId });
    }
    const byId = await User.findOne({ $or: orConditions });
    if (byId) return byId;
  }

  return null;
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
    const user = await findUserAccurate({ id_user: req.params.id_user });
    const targetUserId = user ? String(user.id_user) : String(req.params.id_user);

    const review = await Review.findOne({ id_user: targetUserId }).lean();

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "User ini belum membuat review",
      });
    }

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
    const { id_user, email, username, rating, komentar } = req.body;

    if ((!id_user && !email && !username) || rating === undefined || rating === "") {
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

    const user = await findUserAccurate({ id_user, email, username });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan di database",
      });
    }

    const realUserId = String(user.id_user);

    // Syarat: user wajib punya minimal 1 transaksi berstatus "Selesai"
    const transaksiSelesai = await Transaksi.findOne({
      id_user: realUserId,
      status: { $regex: /^selesai$/i },
    });

    if (!transaksiSelesai) {
      return res.status(403).json({
        success: false,
        message:
          "Pesananmu belum berstatus Selesai. Selesaikan transaksi terlebih dahulu sebelum membuat review.",
      });
    }

    // Syarat: 1 user maksimal 1 review
    const reviewAda = await Review.findOne({ id_user: realUserId });

    if (reviewAda) {
      return res.status(400).json({
        success: false,
        message: `Akun ${user.username} sudah membuat review`,
      });
    }

    // Bersihkan index unik lama yang mungkin nyangkut di collection reviews
    try {
      await Review.syncIndexes();
    } catch (syncErr) {
      console.warn("syncIndexes warning:", syncErr.message);
    }

    const id_review = await generateReviewId();

    const reviewBaru = await Review.create({
      id_review,
      id_user: realUserId,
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
        message: `Duplicate key: ${JSON.stringify(error.keyValue || error.message)}`,
      });
    }

    res.status(400).json({
      success: false,
      message: error.message || "Gagal menambahkan review",
      error: error.message,
    });
  }
};

// 4. Edit / Update Review
exports.updateReview = async (req, res) => {
  try {
    const { rating, komentar } = req.body;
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

    const review = await Review.findOneAndUpdate(
      { id_review: String(req.params.id_review) },
      {
        rating: nilaiRating,
        komentar: typeof komentar === "string" ? komentar : "",
        tanggal_review: new Date(),
      },
      { new: true, runValidators: true }
    );

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review tidak ditemukan",
      });
    }

    const user = await User.findOne({ id_user: review.id_user })
      .select("username nama")
      .lean();
    const displayUsername = user?.username || user?.nama || "Pelanggan MEUW";

    res.status(200).json({
      success: true,
      message: "Review berhasil diperbarui",
      data: {
        ...review.toObject(),
        username: displayUsername,
        nama_user: displayUsername,
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Gagal memperbarui review",
      error: error.message,
    });
  }
};

// 5. Hapus Review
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