const fs = require("fs");
const path = require("path");

const drives = ["C:\\", "D:\\", "E:\\", "F:\\", "G:\\", "N:\\"];

function scan(dir, results = []) {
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
        const lf = f.toLowerCase();
        if (
          lf.includes("windows") ||
          lf.includes("program files") ||
          lf.includes("programdata") ||
          lf.includes("node_modules") ||
          lf.includes(".git") ||
          lf.includes("system32") ||
          lf.includes("$recycle.bin") ||
          lf.includes("appdata") ||
          lf.includes(".next")
        ) {
          continue;
        }
        scan(p, results);
      } else if (stat.isFile()) {
        const ext = path.extname(f).toLowerCase();
        if (ext === ".pdf" || ext === ".xlsx") {
          results.push({ path: p, size: stat.size });
        }
      }
    }
  } catch (err) {
    // ignore
  }
}

function main() {
  console.log("=== COMPREHENSIVE HARD DRIVE SCAN ON ALLFileSystem DRIVES ===");
  const results = [];
  for (const drive of drives) {
    console.log(`Scanning drive ${drive}...`);
    scan(drive, results);
  }
  console.log(`Scan finished. Found ${results.length} files:`);
  results.forEach(r => {
    console.log(`- "${r.path}" (${r.size} bytes)`);
  });
}

main();
