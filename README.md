# 东三省高三数理单题精练（辽 · 吉 · 黑备考刷题本）

面向中国东北三省（辽宁、吉林、黑龙江）高三学生的数学与物理**单题跳转**刷题网站（Vite + React + Tailwind CSS + KaTeX），配套基于本地 Ollama (`qwen2.5vl:7b`) 的试卷 Markdown 批量清洗入库脚本。

## 核心功能

### 1. 前端刷题站
- **双科完全隔离**：顶部提供 `📐 数学` 与 `⚡ 物理` 独立切换按钮，两科的刷题进度、筛选条件、掌握度标记与本地错题本（`localStorage`）严格隔离，互不干扰。
- **动态加载题库**：从 `public/data/math_300.json` 与 `public/data/physics_300.json`（Vite 运行时路径为 `/data/math_300.json` 与 `/data/physics_300.json`）动态读取题目，已各内置 3 道东三省高三精选示例题与高清矢量示意图。
- **KaTeX 全公式渲染**：支持行内 `$...$`、块级 `$$...$$` 以及 `\(...\)` / `\[...\]` LaTeX 公式。
- **三套低疲劳护眼主题**：`米黄护眼`（默认）/ `纯净白日` / `夜间深色`，自动记忆偏好。
- **沉浸式单题跳转与快捷键**：
  - `←` / `→`：上一题 / 下一题，配合右侧题单抽屉支持一键跳转任意题号
  - `H`：渐进式逐层展开思路提示
  - `Space`：展开或收起参考答案与完整解析
  - `1` / `2` / `3`：快速标记「已掌握 / 模糊 / 不会」，标记「不会」自动收入对应科目本地错题本
  - `Esc`：关闭图片放大灯箱或弹窗
- **物理/数学配图点击放大预览**：支持滚轮缩放、按钮缩放、双击缩放与放大后拖拽查看受力分析图、电路图、立体几何图细节。

### 2. 本地 Ollama 题库批量清洗脚本
位于 `scripts/clean_with_ollama.py`：
- 扫描 `input_md/` 目录下的 `.md` 试卷文件（自动跳过 `README.md`）。
- 调用本地 Ollama（默认 `http://localhost:11434/api/generate`，默认模型 `qwen2.5vl:7b`）。
- 自动拆分长试卷、复制并传递多模态配图、修复 LLM 输出的 LaTeX JSON 反斜杠转义。
- 按标准 12 字段（`id, subject, type, province, exam_name, tags, difficulty, stem, options, hint, answer, solution`）校验、去重并原子追加写入 `public/data/math_300.json` 或 `public/data/physics_300.json`。

## 在线访问（手机 / 电脑免安装即开即用）

已配置 GitHub Pages 自动部署，手机浏览器、微信或电脑浏览器直接打开即可刷题（进度与错题本自动保存在当前设备浏览器本地）：

- **在线刷题地址**：https://fuuuugui.github.io/dongbei-gaokao-drill/

## 快速开始

### 启动前端项目
确保已安装 [Node.js LTS](https://nodejs.org/)（建议 18+ 或 20+）：

```bash
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5173` 即可开始刷题。

### 使用本地脚本批量清洗题库
1. 确认已安装并启动本地 Ollama，且已拉取视觉语言模型：
   ```bash
   ollama pull qwen2.5vl:7b
   ```
2. 将高三数学或物理试卷 `.md` 文件放入 `input_md/` 目录。
3. 先进行干跑测试（检查切片与配图识别，不写入文件）：
   ```bash
   python scripts/clean_with_ollama.py --dry-run
   ```
4. 正式执行批量清洗与追加写入：
   ```bash
   python scripts/clean_with_ollama.py
   ```
   也可手动指定参数：
   ```bash
   python scripts/clean_with_ollama.py --subject physics --province 辽宁 --model qwen2.5vl:7b
   ```

## 目录结构

```text
dongbei-gaokao-drill/
├── public/
│   ├── data/
│   │   ├── math_300.json          # 数学题库（内置3道示例题）
│   │   └── physics_300.json       # 物理题库（内置3道示例题）
│   └── images/                    # 物理受力图、电路图、几何图等配图
├── input_md/                      # 放入待清洗的试卷 Markdown 文件
├── scripts/
│   └── clean_with_ollama.py       # 本地 Ollama 题库批量清洗入库脚本
└── src/
    ├── components/                # Header, FilterBar, QuestionCard, MathText, ImageLightbox 等
    ├── constants/                 # 双科隔离配置、护眼主题与高三鼓励文案
    ├── hooks/                     # useTheme, useSubjectStore（双科隔离持久化）
    └── utils/                     # mathParser（KaTeX 与 Markdown 图片解析器）
```
