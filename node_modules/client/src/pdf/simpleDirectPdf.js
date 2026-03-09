// Simple direct PDF generation
export async function generateSimpleDirectPdf({ part, tools }) {
  console.log("Generating simple direct PDF for:", { part: part?.partName, toolCount: tools?.length });
  
  try {
    // Create a simple HTML content that we'll convert to PDF
    let htmlContent = `
      <html>
      <head>
        <title>Quotation: ${part?.partName || 'Part'}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { color: #333; }
          h2 { color: #666; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
          table { border-collapse: collapse; width: 100%; margin: 10px 0; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f2f2f2; }
          .total { font-weight: bold; }
          .right { text-align: right; }
        </style>
      </head>
      <body>
        <h1>Quotation: ${part?.partName || 'Part'}</h1>
        <p><strong>Annual Volume:</strong> ${part?.annualVolume || 1}</p>
        
        <h2>Tools Summary</h2>
        <table>
          <tr>
            <th>S.No</th>
            <th>Tool Name</th>
            <th>Tool Type</th>
            <th>Final Tool Cost</th>
          </tr>
    `;
    
    // Add tools to table
    tools.forEach((tool, index) => {
      const toolCost = tool?.totals?.finalToolCost || tool?.computed?.totals?.finalToolCost || 0;
      htmlContent += `
        <tr>
          <td>${index + 1}</td>
          <td>${tool.toolName || 'N/A'}</td>
          <td>${tool.toolType || 'N/A'}</td>
          <td class="right">₹${Number(toolCost).toFixed(2)}</td>
        </tr>
      `;
    });
    
    // Add total
    const totalInvestment = tools.reduce((sum, tool) => {
      const cost = tool?.totals?.finalToolCost || tool?.computed?.totals?.finalToolCost || 0;
      return sum + Number(cost);
    }, 0);
    
    const costPerPart = totalInvestment / Number(part?.annualVolume || 1);
    
    htmlContent += `
        </table>
        
        <h2>Summary</h2>
        <table>
          <tr>
            <td class="total">Total Tooling Investment:</td>
            <td class="right total">₹${totalInvestment.toFixed(2)}</td>
          </tr>
          <tr>
            <td class="total">Cost Per Part:</td>
            <td class="right total">₹${costPerPart.toFixed(2)}</td>
          </tr>
        </table>
      </body>
      </html>
    `;
    
    // Create a blob and download
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Quotation_${String(part?.partName || 'Part').replace(/\s+/g, '_')}.html`;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
    
    console.log("HTML file downloaded successfully");
    return Promise.resolve();
    
  } catch (error) {
    console.error("Simple PDF generation failed:", error);
    throw new Error(`PDF generation failed: ${error.message}`);
  }
}
