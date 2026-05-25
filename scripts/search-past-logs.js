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
  console.log("=== SEARCHING PAST CONVERSATION TRANSCRIPTS ===");
  const transcripts = searchLogs(brainDir);
  console.log(`Found ${transcripts.length} transcript.jsonl files.`);

  transcripts.forEach(t => {
    console.log(`\nScanning transcript: "${t}"`);
    const content = fs.readFileSync(t, "utf8");
    
    // Search for keywords
    const keywords = ["مدينة حجة - نسخة (1)", "تقرير شهر مايو", "مسعود الشومي", "أشواق غالب"];
    keywords.forEach(kw => {
      const idx = content.indexOf(kw);
      if (idx !== -1) {
        console.log(`- FOUND keyword "${kw}" at index ${idx}`);
        // Extract surrounding context
        const start = Math.max(0, idx - 300);
        const end = Math.min(content.length, idx + 1500);
        console.log("Context:");
        console.log(content.slice(start, end));
      }
    });
  });
}

main();
