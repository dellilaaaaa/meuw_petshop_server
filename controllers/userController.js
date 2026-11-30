const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Helper generate id_user aman (tidak pernah tabrakan dengan data existing)
const generateNextUserId = async () => {
  const allUsers = await User.find().select("id_user").lean();
  let maxExistingId = 0;

  allUsers.forEach((u) => {
    const num = parseInt(u.id_user, 10);
    if (!isNaN(num) && num > maxExistingId) {
      maxExistingId = num;
    }
  });

  const counters = mongoose.connection.collection("counters");
  const currentCounter = await counters.findOne({ _id: "user" });
  const currentSeq = currentCounter?.seq || 0;

  // Pastikan counter selalu mulai minimal dari maxExistingId
  if (currentSeq < maxExistingId) {
    await counters.updateOne(
      { _id: "user" },
      { $set: { seq: maxExistingId } },
      { upsert: true }
    );
  }

  const counter = await counters.findOneAndUpdate(
    { _id: "user" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );

  if (counter.seq > 9999) {
    throw new Error("Batas ID User telah tercapai");
  }

  return String(counter.seq);
};

// Tambah User Baru (Register)
exports.createUser = async (req, res) => {
  try {
    const { username, nama, email, no_telp, password, alamat } = req.body;

    if (!username || !nama || !email || !no_telp || !password || !alamat) {
      return res.status(400).json({
        success: false,
        message: "Semua data user wajib diisi"
      });
    }

    const nextIdUser = await generateNextUserId();

    const user = await User.create({
      id_user: nextIdUser,
      username,
      nama,
      email,
      no_telp,
      password: await bcrypt.hash(password, 10),
      alamat
    });

    const userData = user.toObject();
    delete userData.password;

    res.status(201).json({
      success: true,
      message: "User berhasil ditambahkan",
      data: userData
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Ambil Semua Data User
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select("-password");

    res.status(200).json({
      success: true,
      total: users.length,
      data: users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Cari User Berdasarkan Nama
exports.getUserByName = async (req, res) => {
  try {
    const nama = req.query.nama;

    if (!nama) {
      return res.status(400).json({
        success: false,
        message: "Nama user harus diisi"
      });
    }

    const users = await User.find({
      nama: { $regex: nama, $options: "i" }
    }).select("-password");

    res.status(200).json({
      success: true,
      total: users.length,
      data: users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Cari User Berdasarkan Email
exports.getUserByEmail = async (req, res) => {
  try {
    const user = await User.findOne({
      email: req.params.email
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Cari User Berdasarkan ID
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findOne({
      id_user: req.params.id_user
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Edit Data User
exports.updateUser = async (req, res) => {
  try {
    const user = await User.findOne({
      id_user: req.params.id_user
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    const { username, nama, email, no_telp, password, alamat } = req.body;

    if (username !== undefined) user.username = username;
    if (nama !== undefined) user.nama = nama;
    if (email !== undefined) user.email = email;
    if (no_telp !== undefined) user.no_telp = no_telp;
    if (password !== undefined) user.password = await bcrypt.hash(password, 10);
    if (alamat !== undefined) user.alamat = alamat;

    await user.save();

    const userData = user.toObject();
    delete userData.password;

    res.status(200).json({
      success: true,
      message: "Data user berhasil diperbarui",
      data: userData
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Hapus Data User
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findOneAndDelete({
      id_user: req.params.id_user
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan"
      });
    }

    res.status(200).json({
      success: true,
      message: "User berhasil dihapus"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};