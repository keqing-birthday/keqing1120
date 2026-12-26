// 一次性图片优化脚本：把 public/images 下的大图生成 WebP 压缩变体。
//
// 用法：node scripts/optimize-images.mjs
// 产物写入 public/images/opt/，**提交进仓库**（Cloudflare Pages 构建期不跑本脚本）。
// 新增/更换图片后重跑即可；脚本按目标文件名覆盖生成，幂等。
//
// 优化后记得把 src/config/content.config.js 等处的引用改到 /images/opt/ 下，
// 并删除已被替换的原图（og:image 等爬虫场景引用的原图可保留）。

import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const imagesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/images');
const outDir = path.join(imagesDir, 'opt');

// 头像：站点上最大显示 80px（贡献者页 40px@2x），输出 96w / 160w 两档
const avatars = [
  '026-06-25_220956_592.jpg',
  '98CFC6FEF95864A7EA6C7BA5676E322A.jpg',
  '9a0db07de8e97087eb9a1cd27b8067a7.jpg',
  'E3755DF02E646EAFE3C278F7C9224CA0.png',
  'b_b1c20e6b96481e6271ac9cc1404061e1.jpg',
  'b_bfa0f2a5341561b777411c5044f160e9.jpg',
  'direct.webp',
  'f377c50438d10e713facbc468e41310a.png',
];

// 轮播图 / 音乐封面：显示宽 ≤768px，输出 480w / 768w 两档
const photos = [
  'birthday-2021.jpg',
  'birthday-2022.jpg',
  'birthday-2023.jpg',
  'music-cover.jpg',
];

// 首页大标题：宽 1600px，含透明通道，WebP 保留 alpha
const heroTitle = 'hero-title.png';

async function variant(input, width, outName, { quality = 82 } = {}) {
  const src = path.join(imagesDir, input);
  const dest = path.join(outDir, outName);
  await sharp(src)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toFile(dest);
  const size = (await fs.stat(dest)).size;
  console.log(`  ${outName}  ${(size / 1024).toFixed(1)}KB`);
}

const base = (f) => f.replace(/\.[^.]+$/, '');

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  let total = 0;

  console.log('头像（96w / 160w webp）:');
  for (const f of avatars) {
    await variant(f, 96, `${base(f)}-96.webp`);
    await variant(f, 160, `${base(f)}-160.webp`);
  }

  console.log('轮播 / 封面（480w / 768w webp）:');
  for (const f of photos) {
    await variant(f, 480, `${base(f)}-480.webp`);
    await variant(f, 768, `${base(f)}-768.webp`);
  }

  console.log('首页大标题（1600w webp，保留透明）:');
  await variant(heroTitle, 1600, `${base(heroTitle)}-1600.webp`, { quality: 90 });

  const files = await fs.readdir(outDir);
  for (const f of files) total += (await fs.stat(path.join(outDir, f))).size;
  console.log(`\n完成：${files.length} 个文件，共 ${(total / 1024).toFixed(0)}KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
