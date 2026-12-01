
const express = require("express");
const router = express.Router();

const detailLayananController = require("../controllers/detailLayananControllers");

router.get("/", detailLayananController.getAllDetailLayanan);

router.get(
  "/transaksi/:id_transaksi",
  detailLayananController.getDetailByTransaksi
);

router.get(
  "/:id",
  detailLayananController.getDetailLayananById
);

router.post(
  "/",
  detailLayananController.createDetailLayanan
);

router.put(
  "/:id",
  detailLayananController.updateDetailLayanan
);

router.delete(
  "/:id",
  detailLayananController.deleteDetailLayanan
);

module.exports = router;
