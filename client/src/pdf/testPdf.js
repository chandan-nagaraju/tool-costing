// Try dynamic import to avoid module issues
const testSimplePdf = async () => {
  console.log("Testing simple PDF generation...");
  
  try {
    // Dynamic import of pdfmake
    const { default: pdfMake } = await import('pdfmake/build/pdfmake');
    const { default: pdfFonts } = await import('pdfmake/build/vfs_fonts');

    // Set up the fonts
    pdfMake.vfs = pdfFonts.pdfMake.vfs;
    
    if (typeof pdfMake === "undefined") {
      throw new Error("pdfMake is undefined");
    }

    const docDef = {
      content: [
        { text: 'Test PDF', fontSize: 18, bold: true },
        { text: 'This is a test PDF to verify the library works', margin: [0, 10, 0, 0] }
      ],
      pageSize: 'A4',
      pageMargins: [40, 40, 40, 40]
    };

    const filename = 'test.pdf';

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("PDF generation timed out"));
      }, 10000);
      
      const done = (err) => {
        clearTimeout(timeout);
        if (err) {
          console.error("Test PDF error:", err);
          reject(err);
        } else {
          console.log("Test PDF generated successfully");
          resolve();
        }
      };

      try {
        const pdfDoc = pdfMake.createPdf(docDef);
        
        if (typeof pdfDoc.download === "function") {
          pdfDoc.download(filename);
          done();
        } else if (typeof pdfDoc.getBlob === "function") {
          pdfDoc.getBlob((blob) => {
            if (blob) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = filename;
              a.style.display = "none";
              document.body.appendChild(a);
              a.click();
              setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }, 100);
              done();
            } else {
              done(new Error("No blob generated"));
            }
          });
        } else {
          done(new Error("No download method available"));
        }
      } catch (e) {
        done(e);
      }
    });
  } catch (error) {
    console.error("Test PDF failed:", error);
    throw new Error(`Test PDF failed: ${error.message}`);
  }
};

export { testSimplePdf };
