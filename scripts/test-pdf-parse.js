const fs = require("fs");
const pdf = require("pdf-parse");

async function main() {
  const filePath = "C:\\Users\\pc\\Downloads\\تقرير شهر مايو جاري المتابعه.pdf";
  console.log("Reading and parsing PDF using pdf-parse:", filePath);
  
  if (!fs.existsSync(filePath)) {
    console.error("PDF File does not exist!");
    process.exit(1);
  }

  const dataBuffer = fs.readFileSync(filePath);

  try {
    const data = await pdf(dataBuffer);
    
    console.log("PDF Information:");
    console.log("Pages:", data.numpages);
    console.log("Metadata:", JSON.stringify(data.metadata, null, 2));
    
    const outputPath = "f:\\porject\\humanity-system\\tmp-pdf-parse.txt";
    fs.writeFileSync(outputPath, data.text, "utf8");
    console.log("\nExtracted text saved to:", outputPath);
    console.log("Extracted text length:", data.text.length, "characters");
    
    console.log("\n=== FIRST 2000 CHARACTERS ===");
    console.log(data.text.slice(0, 2000));
  } catch (err) {
    console.error("Failed to parse PDF:", err);
    process.exit(1);
  }
}

main();
