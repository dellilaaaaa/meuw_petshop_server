const mongoose = require("mongoose");

const shoppingCartSchema = new mongoose.Schema(
  {
    id_keranjang: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      maxlength: 4
    },
    id_user: {
      type: String,
      required: true,
      unique: true,
      ref: "User",
      maxlength: 4
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("ShoppingCart", shoppingCartSchema);
