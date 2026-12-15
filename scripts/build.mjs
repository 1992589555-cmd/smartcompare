#!/usr/bin/env node
/**
 * 智比价 SmartCompare · 构建脚本（零依赖）
 *
 * 项目本身是纯静态站点（无打包器、无框架、无 node_modules），
 * 这里负责「校验 + 产出可部署目录 dist/」：
 *   1. node --check 校验 app.js 语法
 *   2. 复制 index.html / styles.css / app.js / assets 到 dist/
 *   3. 校验 HTML / CSS / JS 里所有本地引用都能在 dist 中找到，且页面不加载外链资源
 *   4. 写入 .nojekyll（GitHub Pages 跳过 Jekyll 处理）
 *
 * 用法：npm run build
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SITE_FILES = ["index.html", "styles.css", "app.js"];
const COPY_DIRS = ["assets"];

const fail = (message) => {
  console.error(`✗ 构建失败：${message}`);
  process.exit(1);
};

const toPosix = (p) => p.split(path.sep).join("/");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
const existsInDist = (rel) => {
  const clean = rel.replace(/^\.?\//, "").split(/[?#]/)[0];
  const target = path.join(DIST, clean);
  return fs.existsSync(target) && fs.statSync(target).isFile();
};

/* 1. 语法校验 */
for (const file of ["app.js", "scripts/build.mjs", "scripts/serve.mjs"]) {
  const abs = path.join(ROOT, file);
  if (!fs.existsSync(abs)) fail(`缺少文件 ${file}`);
  try {
    execFileSync(process.execPath, ["--check", abs], { stdio: "pipe" });
  } catch (error) {
    fail(`${file} 语法检查未通过\n${error.stderr?.toString() || error.message}`);
  }
}

/* 2. 清理并复制静态资源 */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of SITE_FILES) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) fail(`缺少站点文件 ${file}`);
  fs.copyFileSync(src, path.join(DIST, file));
}
for (const dir of COPY_DIRS) {
  const src = path.join(ROOT, dir);
  if (!fs.existsSync(src)) fail(`缺少资源目录 ${dir}`);
  fs.cpSync(src, path.join(DIST, dir), { recursive: true });
}
fs.writeFileSync(path.join(DIST, ".nojekyll"), "");

/* 3. 引用完整性校验 */
const problems = [];
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
const js = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");

let checkedRefs = 0;
const isExternal = (url) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);

/* HTML：src / href 本地引用都要存在；img/script/link 不允许指向外链 */
for (const match of html.matchAll(/<(img|script|link|source|iframe)\b[^>]*?(?:src|href)="([^"]+)"/gi)) {
  const [full, tag, url] = match;
  if (isExternal(url)) {
    problems.push(`index.html 的 <${tag}> 引用了外部资源：${url}`);
    continue;
  }
  checkedRefs += 1;
  if (!existsInDist(url)) problems.push(`index.html 引用了不存在的本地文件：${url}`);
  void full;
}
/* HTML：普通 <a href="本地路径"> 也检查存在性 */
for (const match of html.matchAll(/<a\b[^>]*?href="([^"]+)"/gi)) {
  const url = match[1];
  if (isExternal(url)) continue;
  checkedRefs += 1;
  if (!existsInDist(url)) problems.push(`index.html 的 <a> 指向不存在的本地文件：${url}`);
}
/* CSS：url(...) 不允许外链且必须存在 */
for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) {
  const url = match[1].trim();
  if (url.startsWith("data:")) continue;
  if (isExternal(url)) {
    problems.push(`styles.css 引用了外部资源：${url}`);
    continue;
  }
  checkedRefs += 1;
  if (!existsInDist(url)) problems.push(`styles.css 引用了不存在的本地文件：${url}`);
}
/* JS：assets/ 开头的路径必须是 dist 中存在的文件 */
const jsAssets = new Set();
for (const match of js.matchAll(/["'`](assets\/[A-Za-z0-9_\-./]+)["'`]/g)) jsAssets.add(match[1]);
for (const asset of jsAssets) {
  checkedRefs += 1;
  if (!existsInDist(asset)) problems.push(`app.js 引用了不存在的本地资源：${asset}`);
}
/* 页面不得依赖在线字体 / CDN */
if (/fonts\.(googleapis|gstatic)\.com|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/i.test(html + css)) {
  problems.push("检测到在线字体或 CDN 引用，离线可用性会被破坏");
}
if (problems.length) fail(`本地引用校验未通过（${problems.length} 项）\n  - ${problems.join("\n  - ")}`);

/* 4. 输出构建摘要 */
const distFiles = walk(DIST).map((file) => toPosix(path.relative(DIST, file)));
const images = distFiles.filter((f) => /^assets\/img\/.+\.(jpe?g|png|webp|gif|svg)$/i.test(f));
const totalBytes = distFiles.reduce((sum, file) => sum + fs.statSync(path.join(DIST, file)).size, 0);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

console.log("智比价 SmartCompare · 静态站点构建");
console.log("----------------------------------------");
console.log(`✓ 语法检查：app.js / scripts/build.mjs / scripts/serve.mjs`);
console.log(`✓ 产物目录：dist/（${distFiles.length} 个文件，共 ${kb(totalBytes)}）`);
console.log(`✓ 页面文件：${SITE_FILES.join("、")}`);
console.log(`✓ 商品图片：${images.length} 张（assets/img/）`);
console.log(`✓ 本地引用：${checkedRefs} 条全部命中，无外链资源依赖`);
console.log(`✓ 写入 dist/.nojekyll`);
console.log("构建成功 ✓");
