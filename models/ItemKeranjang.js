
const mongoose = require("mongoose");

const itemKeranjangSchema = new mongoose.Schema(
  {
    id_item_keranjang: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 4
    },
    id_keranjang: {
      type: String,
      required: true,
      ref: "ShoppingCart",
      maxlength: 4
    },
    id_barang: {
      type: String,
      required: true,
      ref: "Catalog",
      maxlength: 4
    },
    jumlah: {
      type: Number,
      required: true,
      min: 1
    }
  },
  {
    collection: "item_keranjangs",
    timestamps: false
  }
);

module.exports = mongoose.model("ItemKeranjang", itemKeranjangSchema);
