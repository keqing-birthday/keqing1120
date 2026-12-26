# -*- coding: utf-8 -*-
"""中文字体子集化：按站点实际用字生成精简 woff2，替代整包 LXGW 字体。

用法（在仓库根目录）：
    python scripts/subset_fonts.py

流程：
1. 扫描 src/ 与 index.html 中出现的全部字符（外加 ASCII/常用标点安全集）；
2. 解析三个字体 CSS（Neo ZhiSong ×1、WenKai Lite regular/bold 各 97 片）；
3. 同族同字重的分片先合并再子集化，各产出单一 woff2 到 public/fonts/；
4. 生成 src/styles/fonts.css（@font-face 指向子集文件）；
5. 校验：子集字体必须覆盖全部用字，否则中止并保留原状（回退）。

成功后在 index.css 里把三个 @import 换成 @import './styles/fonts.css'; 。
"""
import os
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 三个字体源 CSS（family/weight 各自恒定）
FONT_SOURCES = [
    ('LXGW Neo ZhiSong', '400', 'normal',
     'node_modules/@chinese-fonts/lxgw-neo-zhi-song/dist/LXGWNeoZhiSong/result.css'),
    ('LXGW WenKai Lite', '400', 'normal',
     'node_modules/lxgw-wenkai-lite-webfont/lxgwwenkailite-regular.css'),
    ('LXGW WenKai Lite', '700', 'normal',
     'node_modules/lxgw-wenkai-lite-webfont/lxgwwenkailite-bold.css'),
]

# 无论是否扫到都保留的安全字符集：可打印 ASCII + 常用中文标点 + 全角数字字母
SAFETY_CHARS = (
    ''.join(chr(c) for c in range(0x20, 0x7F))
    + '，。！？；：、（）【】《》“”‘’—…·～￥「」『』〈〉'
    + '０１２３４５６７８９％℃°×'
)


def collect_used_chars():
    chars = set(SAFETY_CHARS)
    scan_exts = ('.js', '.jsx', '.css', '.html', '.json', '.md')
    for base, dirs, files in os.walk(os.path.join(ROOT, 'src')):
        dirs[:] = [d for d in dirs if d not in ('node_modules', 'dist')]
        for f in files:
            if f.endswith(scan_exts):
                with open(os.path.join(base, f), encoding='utf-8', errors='ignore') as fh:
                    chars.update(fh.read())
    for f in ('index.html',):
        with open(os.path.join(ROOT, f), encoding='utf-8', errors='ignore') as fh:
            chars.update(fh.read())
    return chars


def parse_font_faces(css_path):
    with open(css_path, encoding='utf-8') as fh:
        css = fh.read()
    faces = []
    for block in re.findall(r'@font-face\s*{([^}]*)}', css):
        m = re.search(r'url\(["\']([^"\']+\.woff2)["\']\)', block)
        if m:
            faces.append(os.path.normpath(os.path.join(os.path.dirname(css_path), m.group(1))))
    return faces


def slugify(family, weight):
    return family.replace(' ', '') + '-' + weight


def main():
    used = collect_used_chars()
    cps = sorted(ord(c) for c in used if ord(c) >= 0x20)
    print(f'用字去重后 {len(cps)} 个码点')

    out_dir = os.path.join(ROOT, 'public', 'fonts')
    os.makedirs(out_dir, exist_ok=True)
    outputs = []  # (family, weight, style, file, size)

    for family, weight, style, css_rel in FONT_SOURCES:
        css_path = os.path.join(ROOT, css_rel)
        slices = parse_font_faces(css_path)
        print(f'{family} {weight}: {len(slices)} 个分片')
        if not slices:
            print('  !! 未解析到字体文件，跳过（回退）')
            continue

        with tempfile.TemporaryDirectory() as tmp:
            ttf_paths = []
            for i, w in enumerate(slices):
                try:
                    f = TTFont(w)
                    t = os.path.join(tmp, f'slice{i}.ttf')
                    f.flavor = None
                    f.save(t)
                    ttf_paths.append(t)
                except Exception as e:  # noqa: BLE001
                    print(f'  !! 读取分片失败 {w}: {e}，中止（回退）')
                    return False

            merged = os.path.join(tmp, 'merged.ttf')
            if len(ttf_paths) > 1:
                try:
                    from fontTools.merge import Merger
                    merged_font = Merger().merge(ttf_paths)
                    merged_font.save(merged)
                except Exception as e:  # noqa: BLE001
                    print(f'  !! 合并失败: {e}，中止（回退）')
                    return False
            else:
                merged = ttf_paths[0]

            unicodes_file = os.path.join(tmp, 'used.txt')
            with open(unicodes_file, 'w') as fh:
                fh.write(','.join(f'U+{cp:X}' for cp in cps))

            out_name = slugify(family, weight) + '.woff2'
            out_path = os.path.join(out_dir, out_name)
            r = subprocess.run(
                [sys.executable, '-m', 'fontTools.subset', merged,
                 f'--unicodes-file={unicodes_file}',
                 '--flavor=woff2', '--output-file=' + out_path,
                 '--layout-features=*', '--name-IDs=*'],
                capture_output=True, text=True)
            if r.returncode != 0:
                print(f'  !! 子集化失败: {r.stderr[:500]}，中止（回退）')
                return False

            # 校验：子集化不能丢字——只统计原字体本来就有的码点
            # （原字体就没有的字由浏览器回退系统字体渲染，属正常）
            orig = TTFont(merged)
            orig_cmap = orig.getBestCmap()
            sub = TTFont(out_path)
            cmap = sub.getBestCmap()
            missing = [cp for cp in cps if cp in orig_cmap and cp not in cmap]
            if missing:
                sample = ''.join(chr(cp) for cp in missing[:20])
                print(f'  !! 子集化丢字 {len(missing)} 个，如: {sample}，中止（回退）')
                return False

            size = os.path.getsize(out_path)
            outputs.append((family, weight, style, out_name, size))
            print(f'  -> {out_name}  {size / 1024:.0f}KB  覆盖全部用字 [OK]')

    css_lines = ['/* 由 scripts/subset_fonts.py 生成：按站点实际用字子集化的 LXGW 字体 */']
    for family, weight, style, file, _ in outputs:
        css_lines.append(f"""@font-face {{
  font-family: '{family}';
  font-style: {style};
  font-weight: {weight};
  font-display: swap;
  src: url('/fonts/{file}') format('woff2');
}}""")
    with open(os.path.join(ROOT, 'src', 'styles', 'fonts.css'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(css_lines) + '\n')

    total = sum(s for *__, s in outputs)
    print(f'\n完成：{len(outputs)} 个字体文件，共 {total / 1024:.0f}KB')
    print('下一步：把 src/index.css 顶部的三个字体 @import 替换为 @import \'./styles/fonts.css\';')
    return True


if __name__ == '__main__':
    ok = main()
    sys.exit(0 if ok else 1)
