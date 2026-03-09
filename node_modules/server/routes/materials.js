const express = require("express");
const { getAllMaterials } = require("../db/materials");

const router = express.Router();

router.get("/materials", (req, res) => {
  const companyId = req.companyId;
  res.json({ materials: getAllMaterials(companyId) });
});

module.exports = router;

