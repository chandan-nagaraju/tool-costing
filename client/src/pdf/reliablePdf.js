// Reliable PDF generation using jsPDF as fallback
export async function generateReliablePdf({ part, tools }) {
  console.log("Generating reliable PDF with jsPDF for:", { part: part?.partName, toolCount: tools?.length });
  
  try {
    // Dynamic import of jsPDF
    const { default: jsPDF } = await import('jspdf');
    
    // Create a new jsPDF instance
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });
    
    let yPosition = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - 2 * margin;
    
    // Helper function to check if we need a new page
    function checkPageBreak(requiredHeight) {
      if (yPosition + requiredHeight > pageHeight - margin) {
        doc.addPage();
        yPosition = 20;
        return true;
      }
      return false;
    }
    
    // Title
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`Quotation: ${part?.partName || 'Part'}`, margin, yPosition);
    yPosition += 12;
    
    // Part info
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Annual Volume: ${part?.annualVolume || 1}`, margin, yPosition);
    yPosition += 8;
    
    // Process each tool
    tools.forEach((tool, toolIndex) => {
      checkPageBreak(30);
      
      // Tool header
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(`Tool ${toolIndex + 1}: ${tool.toolName}`, margin, yPosition);
      yPosition += 8;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Type: ${tool.toolType || 'N/A'}`, margin + 5, yPosition);
      yPosition += 8;
      
      // Tool details
      const computed = tool.computed || {};
      const totals = computed.totals || tool.totals || {};
      
      // Raw Materials Section
      if (computed.rawMaterialRows && computed.rawMaterialRows.length > 0) {
        checkPageBreak(40);
        doc.setFont('helvetica', 'bold');
        doc.text('Raw Materials:', margin, yPosition);
        yPosition += 6;
        
        doc.setFont('helvetica', 'normal');
        computed.rawMaterialRows.forEach((row, i) => {
          if (checkPageBreak(6)) return;
          const materialCost = Number(row.materialCost || 0).toFixed(2);
          doc.text(`  ${i + 1}. ${row.itemDescription || 'N/A'} - ₹${materialCost}`, margin + 5, yPosition);
          yPosition += 5;
        });
        yPosition += 4;
      }
      
      // Cost Summary
      checkPageBreak(30);
      doc.setFont('helvetica', 'bold');
      doc.text('Cost Summary:', margin, yPosition);
      yPosition += 6;
      
      doc.setFont('helvetica', 'normal');
      const costs = [
        ['Raw Material Cost (A)', totals.totalRmCostA || 0],
        ['Conversion Cost (B)', totals.totalConversionCostB || 0],
        ['Other Costs (C)', totals.totalOtherCostC || 0],
        ['Recovery Cost (D)', totals.totalRecoveryCostD || 0],
        ['Final Tool Cost', totals.finalToolCost || 0]
      ];
      
      costs.forEach(([label, value]) => {
        if (checkPageBreak(6)) return;
        doc.text(`  ${label}: ₹${Number(value).toFixed(2)}`, margin + 5, yPosition);
        yPosition += 5;
      });
      
      yPosition += 10;
    });
    
    // Overall Summary
    checkPageBreak(30);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Overall Summary:', margin, yPosition);
    yPosition += 8;
    
    const totalInvestment = tools.reduce((sum, tool) => {
      const cost = tool?.totals?.finalToolCost || tool?.computed?.totals?.finalToolCost || 0;
      return sum + Number(cost);
    }, 0);
    
    doc.setFont('helvetica', 'normal');
    doc.text(`Total Tooling Investment: ₹${totalInvestment.toFixed(2)}`, margin + 5, yPosition);
    yPosition += 6;
    
    const costPerPart = totalInvestment / Number(part?.annualVolume || 1);
    doc.text(`Cost Per Part: ₹${costPerPart.toFixed(2)}`, margin + 5, yPosition);
    
    // Save the PDF
    const filename = `Quotation_${String(part?.partName || 'Part').replace(/\s+/g, '_')}.pdf`;
    doc.save(filename);
    
    console.log("PDF generated successfully with jsPDF");
    return Promise.resolve();
    
  } catch (error) {
    console.error("Reliable PDF generation failed:", error);
    throw new Error(`PDF generation failed: ${error.message}`);
  }
}
