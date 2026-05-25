const fs = require("fs");
const path = require("path");

const dirs = [
  "C:\\Users\\pc\\Desktop",
  "C:\\Users\\pc\\Documents"
];

dirs.forEach(dir => {
  console.log("\nListing files in:", dir);
  if (!fs.existsSync(dir)) {
    console.error("Directory does not exist:", dir);
    return;
  }
  const files = fs.readdirSync(dir);
  files.forEach(f => {
    const p = path.join(dir, f);
    const stat = fs.statSync(p);
    if (stat.isFile()) {
      console.log(`- File: "${f}", Size: ${stat.size} bytes`);
    } else {
      console.log(`- Folder: "${f}"`);
    }
  });
});
