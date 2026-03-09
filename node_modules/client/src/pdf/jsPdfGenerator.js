// Try dynamic import to avoid module issues
const generateSimplePdf = async ({ part, tools }) => {
  console.log("Generating PDF with jsPDF for:", { part: part?.partName, toolCount: tools?.length });
  
  try {
    // Dynamic import of jsPDF
    const { default: jsPDF } = await import('jspdf');
    
    // Create a new jsPDF instance
    const doc = new jsPDF();
    
    // Set font
    doc.setFont('helvetica');
    
    let yPosition = 20;
    
    // Add title
    doc.setFontSize(18);
    doc.text(`Quotation: ${part?.partName || 'Part'}`, 20, yPosition);
    yPosition += 15;
    
    // Add part info
    doc.setFontSize(12);
    doc.text(`Annual Volume: ${part?.annualVolume || 1}`, 20, yPosition);
    yPosition += 10;
    
    // Add tools summary
    doc.setFontSize(14);
    doc.text('Tools Summary:', 20, yPosition);
    yPosition += 10;
    
    doc.setFontSize(10);
    tools.forEach((tool, index) => {
      if (yPosition > 270) {
        doc.addPage();
        yPosition = 20;
      }
      
      const toolCost = tool?.totals?.finalToolCost || tool?.computed?.totals?.finalToolCost || 0;
      doc.text(`${index + 1}. ${tool.toolName} (${tool.toolType}) - ₹${Number(toolCost).toFixed(2)}`, 25, yPosition);
      yPosition += 8;
    });
    
    // Add total
    const totalInvestment = tools.reduce((sum, tool) => {
      const cost = tool?.totals?.finalToolCost || tool?.computed?.totals?.finalToolCost || 0;
      return sum + Number(cost);
    }, 0);
    
    yPosition += 10;
    doc.setFontSize(12);
    doc.text(`Total Tooling Investment: ₹${totalInvestment.toFixed(2)}`, 20, yPosition);
    yPosition += 8;
    
    const costPerPart = totalInvestment / Number(part?.annualVolume || 1);
    doc.text(`Cost Per Part: ₹${costPerPart.toFixed(2)}`, 20, yPosition);
    
    // Save the PDF
    const filename = `Quotation_${String(part?.partName || 'Part').replace(/\s+/g, '_')}.pdf`;
    doc.save(filename);
    
    console.log("PDF generated successfully with jsPDF");
    return Promise.resolve();
    
  } catch (error) {
    console.error("jsPDF generation failed:", error);
    throw new Error(`PDF generation failed: ${error.message}`);
  }
};

export { generateSimplePdf };
