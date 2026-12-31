// 依 css/js 內容產生版本號，寫入 index.html 的 ?v= 與 version.json，避免瀏覽器沿用舊檔。
// 改動 site/ 的 css、js、html 後執行：npm run stamp
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const S = new URL('../site/', import.meta.url), rd = f => fs.readFileSync(new URL(f, S), 'utf8');
const bare = rd('index.html').replace(/\?v=[0-9a-f]+/g, '').replace(/data-v="[^"]*"/, 'data-v=""');
const v = createHash('sha256').update(bare + rd('app.css') + rd('app.js') + rd('classify.js')).digest('hex').slice(0, 8);
const html = bare.replace(/(app\.css|app\.js|classify\.js)"/g, `$1?v=${v}"`).replace('data-v=""', `data-v="${v}"`);
const ver = JSON.stringify({ v }) + '\n';
if (process.argv.includes('--check')) {
  if (html !== rd('index.html') || ver !== rd('version.json')) { console.error('版本號過期，請執行 npm run stamp'); process.exit(1); }
} else { fs.writeFileSync(new URL('index.html', S), html); fs.writeFileSync(new URL('version.json', S), ver); }
console.log('version', v);
