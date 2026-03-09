const express = require("express");
const { getMaterialByName, getGlobalMaterialByName } = require("../db/materials");
const { calculateQuotation } = require("../services/calculationEngine");

const router = express.Router();

router.post("/calculate", (req, res) => {
  console.log("[api] /api/calculate payload", req.body);

  const {
    partName,
    partLength,
    partWidth,
    thickness,
    material,
    numberOfHoles,
    holeDiameter,
    annualVolume,
    pressTonnage,
  } = req.body || {};

  if (
    partName == null ||
    partLength == null ||
    partWidth == null ||
    thickness == null ||
    material == null ||
    annualVolume == null
  ) {
    return res.status(400).json({
      error:
        "Missing required fields: partName, partLength, partWidth, thickness, material, annualVolume",
    });
  }

  const companyId = req.companyId;
  const materialRow = getMaterialByName(material, companyId);
  if (!materialRow) {
    return res.status(400).json({ error: `Unknown material: ${material}` });
  }

  // Override density (and rate) from global settings Material Details when present
  const globalMaterial = getGlobalMaterialByName(material, companyId);
  const resolvedMaterial = {
    ...materialRow,
    density: globalMaterial?.density ?? materialRow.density,
    ratePerKg: globalMaterial?.ratePerKg ?? materialRow.ratePerKg,
  };

  try {
    const result = calculateQuotation(
      {
        partName,
        partLength,
        partWidth,
        thickness,
        numberOfHoles,
        holeDiameter,
        annualVolume,
        pressTonnage,
      },
      resolvedMaterial
    );

    return res.json({
      material: resolvedMaterial.material,
      materialProps: resolvedMaterial,
      ...result,
    });
  } catch (err) {
    console.error("[api] calculation error", err);
    return res.status(500).json({ error: "Calculation failed" });
  }
});

module.exports = router;

