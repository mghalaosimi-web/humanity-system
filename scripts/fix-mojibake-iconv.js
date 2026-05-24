const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

function fixMojibake(str) {
    if (!str.includes('ظ') && !str.includes('ط')) return str;
    
    // Convert the string to bytes assuming it was decoded as windows-1256
    const bytes = iconv.encode(str, 'win1256');
    
    // Now decode those bytes as UTF-8
    const utf8Str = iconv.decode(bytes, 'utf-8');
    
    // If it has replacement characters, it means it wasn't valid UTF-8
    if (utf8Str.includes('\uFFFD')) {
        return str;
    }
    
    return utf8Str;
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
            const fixed = fixMojibake(p1);
            if (fixed !== p1 && fixed.length > 0) {
                changed = true;
                return match[0] + fixed + match[match.length-1];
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

console.log("Starting Mojibake fix with iconv-lite...");
processDirectory(path.join(__dirname, '../app'));
processDirectory(path.join(__dirname, '../components'));
processDirectory(path.join(__dirname, '../lib'));
console.log(`Done. Fixed strings in ${modifiedCount} files.`);
