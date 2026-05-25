const fs = require("fs");

function main() {
  const filePath = "F:\\porject\\humanity-system\\tmp-pdf.txt";
  console.log("Reading PDF text from:", filePath);
  if (!fs.existsSync(filePath)) {
    console.error("File does not exist!");
    return;
  }
  const text = fs.readFileSync(filePath, "utf8");
  console.log("Text Length:", text.length, "characters");
  console.log("\n=== FIRST 2000 CHARACTERS ===");
  console.log(text.slice(0, 2000));
}

main();
