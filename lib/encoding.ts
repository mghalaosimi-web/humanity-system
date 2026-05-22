/**
 * Utility for transparently resolving and repairing Arabic Mojibake character strings.
 * This translates ISO-8859-1 / Windows-1252 bytes improperly decoded as UTF-8 back to correct Arabic.
 */
export function normalizeArabicEncoding(str: string | null | undefined): string {
  if (!str) return "";
  
  // Quick pre-check to bypass strings without mojibake (typical ASCII or pure Arabic UTF-8 strings)
  let hasMojibake = false;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code > 127) {
      hasMojibake = true;
      break;
    }
  }
  
  if (!hasMojibake) {
    return str;
  }

  try {
    // Map character values to their raw byte representations
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      bytes[i] = str.charCodeAt(i) & 0xff;
    }
    
    const decoder = new TextDecoder("utf-8");
    const decoded = decoder.decode(bytes);
    
    // Verify we didn't end up with invalid replacement characters
    if (decoded.includes("")) {
      return str;
    }
    
    return decoded;
  } catch (e) {
    console.error("Arabic encoding normalization failed for string:", str, e);
    return str;
  }
}
