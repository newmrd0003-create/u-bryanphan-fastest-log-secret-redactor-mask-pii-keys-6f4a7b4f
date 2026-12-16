import fs from 'node:fs';
// latin1 keeps every byte 1:1 (input is valid UTF-8, matches are ASCII-only),
// so non-ASCII bytes pass through untouched and strings stay one-byte.
// Bits: 1=email local char, 2=email domain char, 4=letter.
const T = new Uint8Array(256);
for (let c = 0; c < 256; c++) {
  const alnum = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  const letter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
  T[c] = (alnum || c === 46 || c === 95 || c === 37 || c === 43 || c === 45 ? 1 : 0)
       | (alnum || c === 46 || c === 45 ? 2 : 0)
       | (letter ? 4 : 0);
}
// Email pass by hand (the regex is the slow part: it retries at every
// position of long alphanumeric runs). For each '@', the regex match -- if
// any -- starts at the beginning of the local-char run before it, and ends
// after the letter run following the rightmost dot in the domain run that
// is preceded by a domain char and followed by >= 2 letters. That is
// exactly the greedy domain + backtracking result, in one linear scan.
function email(s) {
  const n = s.length;
  let parts = [], last = 0, pos = 0, p;
  while ((p = s.indexOf('@', pos)) !== -1) {
    let a = p;
    while (a > last && (T[s.charCodeAt(a - 1)] & 1)) a--;
    if (a === p) { pos = p + 1; continue; }
    let q = p + 1;
    while (q < n && (T[s.charCodeAt(q)] & 2)) q++;
    let d = -1;
    for (let i = q - 3; i > p + 1; i--) {
      if (s.charCodeAt(i) === 46 && (T[s.charCodeAt(i + 1)] & 4) && (T[s.charCodeAt(i + 2)] & 4)) { d = i; break; }
    }
    if (d < 0) { pos = p + 1; continue; }
    let e = d + 1;
    while (e < q && (T[s.charCodeAt(e)] & 4)) e++;
    parts.push(s.slice(last, a), '[EMAIL]');
    last = e; pos = e;
  }
  if (last === 0) return s;
  parts.push(s.slice(last));
  return parts.join('');
}
function redact(s) {
  s = s.replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
  s = email(s);
  // Card regex unrolled: \d{4} -> [0-9][0-9][0-9][0-9] compiles/runs faster.
  return s.replace(/\b[0-9][0-9][0-9][0-9][- ]?[0-9][0-9][0-9][0-9][- ]?[0-9][0-9][0-9][0-9][- ]?[0-9][0-9][0-9][0-9]\b/g, '[CARD]');
}
const name = fs.readdirSync('/input').find((x) => x.endsWith('.in'));
const outPath = '/output/' + name.slice(0, -3) + '.out';
const result = redact(fs.readFileSync('/input/' + name, 'latin1'));
try { fs.writeFileSync(outPath, result, 'latin1'); }
catch { fs.mkdirSync('/output', { recursive: true }); fs.writeFileSync(outPath, result, 'latin1'); }
process.exit(0);
