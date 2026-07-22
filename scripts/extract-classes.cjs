const fs = require('fs');
const path = require('path');
const dirs = ['src/pages', 'src/components'];
const set = new Set();
for (const d of dirs) {
  for (const f of fs.readdirSync(d)) {
    if (!f.endsWith('.jsx')) continue;
    const txt = fs.readFileSync(path.join(d, f), 'utf8');
    const re = /className=["']([^"']+)["']/g;
    let m;
    while ((m = re.exec(txt))) {
      m[1].split(/\s+/).forEach((c) => c && set.add(c));
    }
  }
}
console.log([...set].sort().join('\n'));