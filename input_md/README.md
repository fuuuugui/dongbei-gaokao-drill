# 试卷 Markdown 放入说明 (`input_md/`)

将待清洗的高三数学或物理试卷 `.md` 文件（例如通过 MinerU、Doc2X、Mathpix 转换得到的试卷 Markdown）直接放入此目录即可。

## 推荐文件命名规范
在文件名中包含**省份**与**科目**关键词，脚本即可自动识别目标题库（`math_300.json` 或 `physics_300.json`）与默认省份：
- `2025_辽宁_数学_一模.md`
- `2025_吉林_物理_三省三校联考.md`
- `2025_黑龙江_数学_哈三中模拟.md`

## 配图处理说明
如果 Markdown 中引用了本地配图（如 `![受力分析图](images/q1.png)`）：
1. 请将对应的图片文件夹放在与 `.md` 文件同级的目录中；
2. 运行 `scripts/clean_with_ollama.py` 时，脚本会自动将图片复制到 `public/images/imported/`，重写路径为 `/images/imported/...`，并在调用 `qwen2.5vl:7b` 时自动附带图片辅助理解电路图与受力图。

> 本目录中的 `README.md` 会被清洗脚本自动忽略。
