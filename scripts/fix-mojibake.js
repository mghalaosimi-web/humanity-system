const fs = require('fs');
const path = require('path');

function normalizeArabicEncoding(str) {
  try {
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
    const decoded = new TextDecoder("utf-8").decode(bytes);
    if (decoded.includes("\uFFFD")) return str;
    return decoded;
  } catch(e) { return str; }
}

function hasMojibake(str) {
  // Check if string contains typical Windows-1252 mapped Arabic letters
  if (!/[\u0080-\u00FF]/.test(str)) return false; 
  const normalized = normalizeArabicEncoding(str);
  return normalized !== str && !normalized.includes("\uFFFD");
}

let modifiedCount = 0;

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDirectory(fullPath);
    } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx') || fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
      const content = fs.readFileSync(fullPath, 'utf8');
      
      if (content.includes('ظ') || content.includes('ط')) {
        let changed = false;
        let newContent = content.replace(/['"`]([^'"`]+)['"`]/g, (match, p1) => {
            if (hasMojibake(p1)) {
                changed = true;
                return match[0] + normalizeArabicEncoding(p1) + match[match.length-1];
            }
            return match;
        });
        
        if (changed) {
            fs.writeFileSync(fullPath, newContent, 'utf8');
            modifiedCount++;
            console.log(`Fixed mojibake in ${fullPath}`);
        }
      }
    }
  }
}

console.log("Starting Mojibake fix...");
processDirectory(path.join(__dirname, '../app'));
processDirectory(path.join(__dirname, '../components'));
processDirectory(path.join(__dirname, '../lib'));
console.log(`Done. Fixed strings in ${modifiedCount} files.`);
