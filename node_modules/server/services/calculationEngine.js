function resolveMargin(thickness) {
  if (thickness <= 2) return 50;
  if (thickness >= 3 && thickness <= 4) return 70;
  if (thickness >= 5 && thickness <= 8) return 90;
  return 120;
}

function calculateQuotation(input, materialRow) {
  const {
    partName,
    partLength,
    partWidth,
    thickness,
    numberOfHoles,
    holeDiameter,
    annualVolume,
    pressTonnage,
  } = input;

  const t = Number(thickness);
  const L = Number(partLength);
  const W = Number(partWidth);
  const holes = Number(numberOfHoles || 0);
  const d = Number(holeDiameter || 0);
  const annual = Number(annualVolume || 1);
  const pressTon = Number(pressTonnage || 0);

  const margin = resolveMargin(t);
  const toolLength = L + 2 * margin;
  const toolWidth = W + 2 * margin;

  const dieThickness = t * 6;
  const punchHolderThickness = dieThickness * 0.75;
  const clearancePerSide = t * 0.06;

  const perimeter = Math.PI * d * holes;
  const forceN = perimeter * t * materialRow.shearStrength;
  const forceTons = forceN / 1000 / 9.81;
  const warning =
    pressTon && forceTons > pressTon
      ? "Required tonnage exceeds press capacity"
      : "";

  // Weight (kg) using die thickness
  const density = materialRow.density;
  const weight =
    (toolLength * toolWidth * dieThickness * density) / 1_000_000;
  const weightWithExtra = weight * 1.05;

  const materialCost = weightWithExtra * materialRow.ratePerKg;

  const millingTime = (toolLength * toolWidth) / 40_000;
  const grindingTime = (toolLength * toolWidth) / 60_000;
  const wedmTime = (perimeter * t) / 1000;

  const machiningCost =
    millingTime * 800 + grindingTime * 500 + wedmTime * 1200;

  const heatTreatmentCost =
    materialRow.material === "D2" ? weightWithExtra * 35 : 0;

  const designCost = 4 * 400;
  const assemblyCost = 12 * 300;

  const subtotal =
    materialCost +
    machiningCost +
    heatTreatmentCost +
    designCost +
    assemblyCost;

  const overhead = subtotal * 0.1;
  const risk = subtotal * 0.05;
  const profit = subtotal * 0.25;

  const totalToolCost = subtotal + overhead + risk + profit;
  const costPerPart = totalToolCost / (annual || 1);

  const result = {
    partName,
    toolLength,
    toolWidth,
    dieThickness,
    punchHolderThickness,
    clearancePerSide,
    forceTons,
    warning,
    weight,
    weightWithExtra,
    materialCost,
    machiningCost,
    heatTreatmentCost,
    designCost,
    assemblyCost,
    subtotal,
    overhead,
    risk,
    profit,
    totalToolCost,
    costPerPart,
  };

  console.log("[calc] quotation result", JSON.stringify(result, null, 2));
  return result;
}

module.exports = {
  calculateQuotation,
};

