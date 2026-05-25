const fs = require("fs");
const path = require("path");

const searchDirs = [
  "C:\\Users\\pc\\Downloads",
  "C:\\Users\\pc\\Desktop",
  "C:\\Users\\pc\\Documents",
  "C:\\Users\\pc\\.gemini\\antigravity",
  "F:\\porject",
  "F:\\porject\\humanity-system"
];

function searchRecursive(dir, nameFilter, list = []) {
  if (!fs.existsSync(dir)) return list;
  try {
    const files = fs.readdirSync(dir);
    for (const f of files) {
      const p = path.join(dir, f);
      let stat;
      try {
        stat = fs.statSync(p);
      } catch (e) {
        continue;
      }
      if (stat.isDirectory()) {
        if (f === "node_modules" || f === ".git" || f === ".next" || f === "Local Settings") continue;
        searchRecursive(p, nameFilter, list);
      } else if (stat.isFile()) {
        const lf = f.toLowerCase();
        if (nameFilter(lf)) {
          list.push({ path: p, size: stat.size });
        }
      }
    }
  } catch (err) {
    // ignore permission errors
  }
  return list;
}

function main() {
  console.log("Searching for Excel and PDF files recursively...");

  const xlsxMatches = [];
  const pdfMatches = [];

  for (const dir of searchDirs) {
    searchRecursive(dir, (name) => name.includes("حجة") || name.includes("xlsx"), xlsxMatches);
    searchRecursive(dir, (name) => name.includes("تقرير") || name.includes("may") || name.includes("pdf"), pdfMatches);
  }

  console.log("\n=== EXCEL MATCHES ===");
  xlsxMatches.forEach(m => console.log(`- Path: "${m.path}", Size: ${m.size} bytes`));

  console.log("\n=== PDF MATCHES ===");
  pdfMatches.forEach(m => console.log(`- Path: "${m.path}", Size: ${m.size} bytes`));
}

main();
