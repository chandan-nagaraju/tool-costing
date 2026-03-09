// Super simple test without any dependencies
export async function superSimpleTest() {
  console.log("Testing super simple PDF generation...");
  
  try {
    // Test if we can create a basic download
    const testContent = "Test PDF Content";
    const blob = new Blob([testContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "test.txt";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
    
    console.log("Simple test download successful");
    return Promise.resolve();
  } catch (error) {
    console.error("Simple test failed:", error);
    throw new Error(`Simple test failed: ${error.message}`);
  }
}
