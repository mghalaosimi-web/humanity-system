const fs = require("fs");
const { PDFParse } = require("pdf-parse");

async function main() {
  const filePath = "C:\\Users\\pc\\Downloads\\تقرير شهر مايو جاري المتابعه.pdf";
  console.log("Reading and parsing PDF using pdf-parse:", filePath);
  
  if (!fs.existsSync(filePath)) {
    console.error("PDF File does not exist!");
    process.exit(1);
  }

  const dataBuffer = fs.readFileSync(filePath);

  try {
    const p = new PDFParse(new Uint8Array(dataBuffer));
    const res = await p.getText();
    
    const outputPath = "f:\\porject\\humanity-system\\tmp-pdf-text-full.txt";
    fs.writeFileSync(outputPath, res.text, "utf8");
    console.log("Extracted text saved to:", outputPath);
    console.log("Extracted text length:", res.text.length, "characters");
  } catch (err) {
    console.error("Failed to parse PDF:", err);
    process.exit(1);
  }
}

main();
