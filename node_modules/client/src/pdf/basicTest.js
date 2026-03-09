// Basic test to verify download mechanism works
export async function testDownloadMechanism() {
  console.log("Testing basic download mechanism...");
  
  try {
    // Create a simple text file to test download
    const testContent = `PDF Download Test
Generated at: ${new Date().toLocaleString()}
This is a test to verify the download mechanism works.

If you can see this file, the download functionality is working.
Next step is to fix the PDF generation itself.`;
    
    const blob = new Blob([testContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `download_test_${Date.now()}.txt`;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
    
    console.log("Basic download test completed successfully");
    return Promise.resolve();
    
  } catch (error) {
    console.error("Basic download test failed:", error);
    throw new Error(`Download mechanism failed: ${error.message}`);
  }
}
