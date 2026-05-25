const xlsx = require("xlsx");
const path = require("path");

function main() {
  const filePath = "C:\\Users\\pc\\Downloads\\قالب_استيراد_المرضى.xlsx";
  console.log("Reading Excel file:", filePath);
  
  const workbook = xlsx.readFile(filePath);
  const sheetNames = workbook.SheetNames;
  console.log("Sheet names:", sheetNames);
  
  sheetNames.forEach(name => {
    const sheet = workbook.Sheets[name];
    const data = xlsx.utils.sheet_to_json(sheet, { defval: "" });
    console.log(`\nSheet "${name}" has ${data.length} rows.`);
    if (data.length > 0) {
      console.log("First 3 rows:", JSON.stringify(data.slice(0, 3), null, 2));
      console.log("Columns:", Object.keys(data[0]));
    }
  });
}

main();
