// freecode-zh-hans: rebuild a Chinese app.asar from the original English app.asar
// usage: node build-asar.mjs <origAsar> <outAsar> <assetsDir>
// - preserves entry order, unpacked flags and all untouched file bytes
// - recomputes offset/size/integrity for modified/added packed entries
// - injects translation scripts into 6 html entries and localizes desktop/main.cjs menu labels
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Pickle } from './asar-lib/pickle.js';
import { getFileIntegrityFromBuffer } from './asar-lib/integrity.js';

const [origAsar, outAsar, assetsDir] = process.argv.slice(2);
if (!origAsar || !outAsar || !assetsDir) {
  console.error('usage: node build-asar.mjs <origAsar> <outAsar> <assetsDir>');
  process.exit(1);
}

function readArchiveHeaderSync(p) {
  const fd = fs.openSync(p, 'r');
  const sizeBuf = Buffer.alloc(8);
  if (fs.readSync(fd, sizeBuf, 0, 8, null) !== 8) throw new Error('Unable to read header size');
  const size = Pickle.createFromBuffer(sizeBuf).createIterator().readUInt32();
  const headerBuf = Buffer.alloc(size);
  if (fs.readSync(fd, headerBuf, 0, size, null) !== size) throw new Error('Unable to read header');
  fs.closeSync(fd);
  const headerString = Pickle.createFromBuffer(headerBuf).createIterator().readString();
  return { header: JSON.parse(headerString), headerSize: size };
}

const { header, headerSize } = readArchiveHeaderSync(origAsar);
const fd = fs.openSync(origAsar, 'r');
const dataStart = 8 + headerSize;
const parts = [];
let offset = 0, packedCount = 0, unpackedCount = 0, replaced = 0, added = 0;

function readOrig(info) {
  const size = Number(info.size);
  const buf = Buffer.alloc(size);
  if (size > 0) fs.readSync(fd, buf, 0, size, dataStart + Number(info.offset));
  return buf;
}

// ---- overlay generation rules ----
const HTML_TAG = '<script src="./assets/zh-hans-dict.js"></script><script src="./assets/zh-hans.js"></script>';
const PAGES = ['dist/local.html', 'dist/index.html', 'dist/cloud.html', 'dist/profile-menu.html', 'dist/rail-overlay.html', 'dist/permission-helper.html'];
function loadDict() {
  const plain = path.join(assetsDir, 'zh-hans-dict.js');
  if (fs.existsSync(plain)) return fs.readFileSync(plain);
  const packed = path.join(assetsDir, 'zh-hans-dict.js.gz.b64'); // gzip + base64 (compact repo copy)
  return zlib.gunzipSync(Buffer.from(fs.readFileSync(packed, 'utf8').trim(), 'base64'));
}
const ASSETS = {
  'dist/assets/zh-hans.js': path.join(assetsDir, 'zh-hans.js'),
  'dist/assets/zh-hans-dict.js': null, // handled by loadDict()
};
function localizeHtml(s) {
  if (s.includes('zh-hans-dict.js')) return s;
  const i = s.search(/<script type="module"/);
  if (i < 0) return null;
  return s.slice(0, i) + HTML_TAG + s.slice(i);
}
const MAIN_REPS = [
  ['{label:"Freecode",submenu:e()}', '{label:"文件",submenu:e()}'],
  ['{label:"freecode",submenu:[xn,{role:"quit",label:"Quit freecode"}]}', '{label:"文件",submenu:[xn,{role:"quit",label:"退出 freecode"}]}'],
  ['label:"Check for Updates\\u2026"', 'label:"检查更新…"'],
  ['label:"Keep running when the window closes"', 'label:"关闭窗口后继续在后台运行"'],
  ['{role:"quit",label:process.platform==="win32"?"Exit":"Quit"}', '{role:"quit",label:"退出"}'],
  ['{...Nn,label:"Edit"}', '{label:"编辑",submenu:[{role:"undo",label:"撤销"},{role:"redo",label:"重做"},{type:"separator"},{role:"cut",label:"剪切"},{role:"copy",label:"复制"},{role:"paste",label:"粘贴"},{role:"delete",label:"删除"},{type:"separator"},{role:"selectAll",label:"全选"}]}'],
  ['{label:"Undo",accelerator:"CommandOrControl+Z"', '{label:"撤销",accelerator:"CommandOrControl+Z"'],
  ['{label:"Redo",accelerator:', '{label:"重做",accelerator:'],
  ['{label:"Cut",accelerator:"CommandOrControl+X"', '{label:"剪切",accelerator:"CommandOrControl+X"'],
  ['{label:"Copy",accelerator:"CommandOrControl+C"', '{label:"复制",accelerator:"CommandOrControl+C"'],
  ['{label:"Paste",accelerator:"CommandOrControl+V"', '{label:"粘贴",accelerator:"CommandOrControl+V"'],
  ['{label:"Delete",click:', '{label:"删除",click:'],
  ['{label:"Select All",accelerator:"CommandOrControl+A"', '{label:"全选",accelerator:"CommandOrControl+A"'],
  ['{label:"View",submenu:[{role:"reload"},{role:"forceReload"},{role:"toggleDevTools"},{type:"separator"},{label:"Actual Size"', '{label:"视图",submenu:[{role:"reload",label:"重新加载"},{role:"forceReload",label:"强制重新加载"},{role:"toggleDevTools",label:"开发者工具"},{type:"separator"},{label:"实际大小"'],
  ['{label:"Zoom In",accelerator:"CommandOrControl+="', '{label:"放大",accelerator:"CommandOrControl+="'],
  ['{label:"Zoom Out",accelerator:"CommandOrControl+-"', '{label:"缩小",accelerator:"CommandOrControl+-"'],
  ['{role:"togglefullscreen"}', '{role:"togglefullscreen",label:"切换全屏"}'],
  ['{label:"Reload",accelerator:"CommandOrControl+R"', '{label:"重新加载",accelerator:"CommandOrControl+R"'],
  ['{label:"Force Reload",accelerator:"Shift+CommandOrControl+R"', '{label:"强制重新加载",accelerator:"Shift+CommandOrControl+R"'],
  ['{label:"Toggle Developer Tools",accelerator:"Control+Shift+I"', '{label:"开发者工具",accelerator:"Control+Shift+I"'],
];
function localizeMain(s) {
  let out = s;
  for (const [a, b] of MAIN_REPS) {
    if (!out.includes(a)) { console.warn('main.cjs: pattern not found ->', a.slice(0, 48)); continue; }
    out = out.split(a).join(b);
  }
  return out;
}
function overlayFor(rel, origBuf) {
  if (rel === 'dist/assets/zh-hans-dict.js') return loadDict();
  if (ASSETS[rel]) return fs.readFileSync(ASSETS[rel]);
  if (PAGES.includes(rel)) {
    const patched = localizeHtml(origBuf.toString('utf8'));
    if (patched !== null) { replaced++; return Buffer.from(patched, 'utf8'); }
  }
  if (rel === 'desktop/main.cjs') {
    replaced++;
    return Buffer.from(localizeMain(origBuf.toString('utf8')), 'utf8');
  }
  return null;
}

function walk(node, prefix) {
  for (const [name, child] of Object.entries(node.files)) {
    const rel = prefix ? prefix + '/' + name : name;
    if (child.files) { walk(child, rel); continue; }
    if (child.unpacked) { unpackedCount++; if (child.size !== undefined) child.size = Number(child.size); continue; }
    if (child.link) continue;
    let buf = overlayFor(rel, readOrig(child));
    if (!buf) buf = readOrig(child);
    child.offset = String(offset);
    child.size = buf.length;
    const integ = getFileIntegrityFromBuffer(buf);
    child.integrity = { algorithm: integ.algorithm, hash: integ.hash, blockSize: integ.blockSize, blocks: integ.blocks };
    parts.push(buf);
    offset += buf.length;
    packedCount++;
  }
}
walk(header, '');
fs.closeSync(fd);

// add new entries (injected assets) that are not present in the original header
function hasEntry(rel) {
  let node = header;
  for (const part of rel.split('/')) { if (!node.files || !node.files[part]) return false; node = node.files[part]; }
  return !node.files;
}
const extra = [];
for (const rel of Object.keys(ASSETS)) {
  if (hasEntry(rel)) continue;
  const buf = rel === 'dist/assets/zh-hans-dict.js' ? loadDict() : fs.readFileSync(ASSETS[rel]);
  const seg = rel.split('/');
  let node = header;
  for (let i = 0; i < seg.length - 1; i++) { if (!node.files[seg[i]]) node.files[seg[i]] = { files: {} }; node = node.files[seg[i]]; }
  const integ = getFileIntegrityFromBuffer(buf);
  node.files[seg[seg.length - 1]] = { size: buf.length, offset: String(offset), integrity: { algorithm: integ.algorithm, hash: integ.hash, blockSize: integ.blockSize, blocks: integ.blocks } };
  extra.push(buf);
  offset += buf.length;
  added++;
}
parts.push(...extra);

const headerPickle = Pickle.createEmpty();
headerPickle.writeString(JSON.stringify(header));
const headerBuf = headerPickle.toBuffer();
const sizePickle = Pickle.createEmpty();
sizePickle.writeUInt32(headerBuf.length);
const sizeBuf = sizePickle.toBuffer();
const tmpOut = outAsar + '.tmp';
const outFd = fs.openSync(tmpOut, 'w');
fs.writeSync(outFd, sizeBuf);
fs.writeSync(outFd, headerBuf);
for (const b of parts) if (b.length) fs.writeSync(outFd, b);
fs.closeSync(outFd);
fs.renameSync(tmpOut, outAsar);
console.log(JSON.stringify({ origAsar, outAsar, packedCount, unpackedCount, replaced, added, dataBytes: offset, headerBytes: 8 + headerBuf.length, totalBytes: fs.statSync(outAsar).size }));
