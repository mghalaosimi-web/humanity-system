const fs = require("fs");
const path = require("path");

const brainDir = "C:\\Users\\pc\\.gemini\\antigravity\\brain";

function searchLogs(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const p = path.join(dir, f);
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      searchLogs(p, results);
    } else if (f === "transcript.jsonl") {
      results.push(p);
    }
  }
  return results;
}

function main() {
  console.log("=== SCANNING ALL TRANSCRIPTS FOR PDF REFERENCES ===");
  const transcripts = searchLogs(brainDir);
  console.log(`Found ${transcripts.length} transcript.jsonl files.`);

  transcripts.forEach(t => {
    const content = fs.readFileSync(t, "utf8");
    const lines = content.split("\n");
    let found = false;
    lines.forEach((line, index) => {
      if (line.includes(".pdf") || line.includes("تقرير شهر مايو") || line.includes("الشومي")) {
        console.log(`\n[${path.basename(path.dirname(path.dirname(t)))}] Line ${index + 1}:`);
        console.log(line.slice(0, 1000));
        found = true;
      }
    });
  });
}

main();
