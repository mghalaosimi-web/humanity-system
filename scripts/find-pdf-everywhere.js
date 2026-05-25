const fs = require("fs");
const path = require("path");

const drives = ["C:\\", "F:\\"];

function search(dir, nameFilter, list = [], depth = 0) {
  if (depth > 6) return; // Limit depth to prevent hanging
  if (!fs.existsSync(dir)) return;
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
          lf.includes("node_modules") ||
          lf.includes(".git") ||
          lf.includes("windows") ||
          lf.includes("program files") ||
          lf.includes("programdata") ||
          lf.includes("appdata") ||
          lf.includes("$recycle.bin")
        ) {
          continue;
        }
        search(p, nameFilter, list, depth + 1);
      } else if (stat.isFile()) {
        const lf = f.toLowerCase();
        if (nameFilter(lf)) {
          list.push({ path: p, size: stat.size });
        }
      }
    }
  } catch (err) {
    // ignore
  }
}

function main() {
  console.log("=== FULL PC SEARCH FOR INGEST PDF ===");
  const list = [];
  for (const drive of drives) {
    console.log(`Searching drive ${drive}...`);
    search(drive, (name) => name.endsWith(".pdf") || name.includes("مايو") || name.includes("متابعه"), list);
  }
  console.log(`Found ${list.length} matches:`);
  list.forEach(m => {
    console.log(`- Path: "${m.path}", Size: ${m.size} bytes`);
  });
}

main();
