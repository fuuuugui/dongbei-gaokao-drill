#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
东三省（辽、吉、黑）高三数理题库本地批量清洗脚本（基于 Ollama）。

功能特性：
1. 扫描 input_md/ 目录下的试卷 Markdown 文件（支持递归子目录）。
2. 自动切分长试卷为单题/小批次文本块，避免本地 7B 模型上下文溢出或截断。
3. 调用本地 Ollama（默认 http://localhost:11434/api/generate，默认模型 qwen2.5vl:7b），
   若题目引用了本地配图，自动复制到 public/images/imported/ 并可选将光栅图传给多模态模型。
4. 内置 LaTeX-in-JSON 转义修复器，自动修复模型偶发输出的未转义 \\frac、\\theta、\\right 等符号。
5. 按标准 12 字段（id, subject, type, province, exam_name, tags, difficulty, stem, options,
   hint, answer, solution）结构化校验，自动去重并原子追加写入
   public/data/math_300.json 或 public/data/physics_300.json。

用法示例：
  python scripts/clean_with_ollama.py
  python scripts/clean_with_ollama.py --subject physics --province 辽宁
  python scripts/clean_with_ollama.py --model qwen2.5vl:7b --chunk-size 1 --dry-run
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

# 确保 Windows 控制台 UTF-8 输出不乱码
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT_DIR = PROJECT_ROOT / "input_md"
DEFAULT_DATA_DIR = PROJECT_ROOT / "public" / "data"
DEFAULT_IMAGE_OUT_DIR = PROJECT_ROOT / "public" / "images" / "imported"
DEFAULT_OLLAMA_URL = "http://localhost:11434/api/generate"
DEFAULT_MODEL = "qwen2.5vl:7b"

REQUIRED_FIELDS = (
    "id",
    "subject",
    "type",
    "province",
    "exam_name",
    "tags",
    "difficulty",
    "stem",
    "options",
    "hint",
    "answer",
    "solution",
)

# 容易被 JSON 误解为控制字符 (\f, \t, \r, \b, \n) 的常见 LaTeX 命令前缀
LATEX_ESCAPE_CONFLICTS = {
    "f": ("frac", "forall", "flat", "frown", "fallingdotseq"),
    "t": ("text", "theta", "times", "tan", "to", "triangle", "tau", "tfrac", "tilde", "top", "therefore", "texttt", "textbf", "textit"),
    "r": ("right", "rho", "rightarrow", "Rightarrow", "rm", "rceil", "rfloor", "rangle", "rbrace"),
    "b": ("begin", "beta", "bar", "big", "Big", "bigg", "Bigg", "binom", "boldsymbol", "bullet", "bot", "boxed", "bmod", "because"),
    "n": ("neq", "ne", "nabla", "nu", "neg", "notin", "natural", "nless", "ngtr", "nparallel", "ni", "nolimits", "normalsize"),
}

IMAGE_MD_PATTERN = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)")
RASTER_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}

SYSTEM_PROMPT = """你是一位精通中国新高考（尤其是东三省：辽宁、吉林、黑龙江联考与高考真题）的高三数学与物理题库结构化专家。
请严格把用户提供的试卷 Markdown 片段拆解为标准 JSON 对象，不要输出任何额外解释、寒暄或 Markdown 代码块之外的文字。

输出必须是合法 JSON，顶层结构固定为：
{
  "questions": [
    {
      "id": "临时编号，如 math-001 或 physics-001（脚本会自动重编）",
      "subject": "math 或 physics",
      "type": "单选题 | 多选题 | 填空题 | 解答题 | 实验题",
      "province": "辽宁 | 吉林 | 黑龙江 | 东三省联考",
      "exam_name": "试卷名称",
      "tags": ["考点标签1", "考点标签2"],
      "difficulty": "基础 | 中档 | 拔高",
      "stem": "完整题干（行内公式用 $...$，独立公式用 $$...$$，保留原文中的 ![说明](路径) 配图语法）",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "hint": [
        "第一步思路提示（不要直接剧透最终答案）",
        "第二步关键公式或突破口",
        "第三步收尾计算方向"
      ],
      "answer": "标准答案（选择题仅写字母如 B 或 ACD；填空/解答题给出精炼结果，公式用 $...$）",
      "solution": "条理清晰、适合高三学生自学的完整解析（支持 Markdown 加粗与 $...$ / $$...$$ KaTeX 公式）"
    }
  ]
}

严格要求：
1. 非选择题（填空题、解答题、实验题）的 options 必须是空数组 []。
2. 所有数学与物理公式统一使用 KaTeX 兼容 LaTeX，JSON 字符串中所有反斜杠必须双写（例如 \\\\frac、\\\\theta、\\\\text{kg}、\\\\sqrt{2}）。
3. 如果原文没有给出提示，请结合高三备考经验编写 2~3 条由浅入深的渐进式提示（hint 数组）。
4. 如果原文缺少答案或解析，请认真推导并补全准确可靠的 answer 与 solution；若原文已有答案与解析，请整理润色使其格式规范。
5. 如果片段只是试卷标题、注意事项、分卷说明而不包含任何实质题目，请返回 {"questions": []}。
"""


def infer_subject(text: str, filename: str, cli_subject: str | None) -> str:
    if cli_subject in ("math", "physics"):
        return cli_subject

    lower_name = filename.lower()
    if any(k in lower_name for k in ("physics", "phy", "物理", "力学", "电磁", "电路")):
        return "physics"
    if any(k in lower_name for k in ("math", "数学", "导数", "数列", "立体几何", "圆锥曲线")):
        return "math"

    sample = text[:1500]
    physics_score = sum(
        sample.count(w)
        for w in ("物理", "牛顿", "加速度", "滑轮", "电阻", "电容器", "磁感应强度", "安培力", "电动势", "匀强磁场", "重力加速度")
    )
    math_score = sum(
        sample.count(w)
        for w in ("数学", "函数", "导数", "等差数列", "等比数列", "抛物线", "双曲线", "椭圆", "三棱柱", "正弦定理", "概率分布")
    )
    return "physics" if physics_score > math_score else "math"


def infer_province(text: str, filename: str, cli_province: str | None) -> str:
    if cli_province:
        return cli_province

    combined = f"{filename}\n{text[:800]}"
    lower = combined.lower()
    if "辽宁" in combined or "liaoning" in lower or "沈阳" in combined or "大连" in combined:
        return "辽宁"
    if "吉林" in combined or "jilin" in lower or "长春" in combined or "东北师大附中" in combined:
        return "吉林"
    if "黑龙江" in combined or "heilongjiang" in lower or "哈尔滨" in combined or "哈三中" in combined or "大庆" in combined:
        return "黑龙江"
    return "东三省联考"


def infer_exam_name(text: str, md_path: Path, cli_exam_name: str | None) -> str:
    if cli_exam_name:
        return cli_exam_name

    for line in text.splitlines()[:12]:
        stripped = line.strip()
        if stripped.startswith("#"):
            title = stripped.lstrip("#").strip()
            if len(title) >= 4:
                return title
    return md_path.stem.replace("_", " ").strip()


def split_markdown_into_question_chunks(content: str, chunk_size: int = 1, max_chars: int = 4500) -> list[str]:
    """
    将整套试卷 Markdown 智能切分为按题聚合的片段：
    - 识别常见顶级题号（如 '1. '、'1、'、'### 1.'、'**1.**'、'第1题'）
    - 忽略子问号如 '（1）'、'(1)' 与选项 'A.'
    - 若无法匹配标准题号，回退到按空行与最大字符数分段
    """
    text = content.replace("\r\n", "\n").strip()
    if not text:
        return []

    question_start_re = re.compile(
        r"^(?:#{1,4}\s*)?(?:\*\*)?(?:第\s*\d{1,2}\s*题|\d{1,2}\s*[.、．])\s*(?:\*\*)?"
    )
    section_header_re = re.compile(r"^(?:#{1,3}\s*)?[一二三四五六七八九十]+[、.．]\s*")

    lines = text.split("\n")
    questions: list[str] = []
    current_lines: list[str] = []
    in_question = False
    current_section_hint = ""

    for line in lines:
        stripped = line.strip()

        # 记录大题类型标题（如“一、单选题”），附带在每题前有助于模型判断 type
        if section_header_re.match(stripped):
            current_section_hint = stripped.lstrip("#").strip()
            if in_question and current_lines:
                questions.append("\n".join(current_lines).strip())
                current_lines = []
                in_question = False
            continue

        # 避免把年份（如 2025.）误识别为题号：限制 1~99
        if question_start_re.match(stripped) and not re.match(r"^(?:19|20)\d{2}", stripped):
            if in_question and current_lines:
                questions.append("\n".join(current_lines).strip())
                current_lines = []
            if current_section_hint:
                current_lines.append(f"[所属大题：{current_section_hint}]")
            current_lines.append(line)
            in_question = True
        else:
            if in_question:
                current_lines.append(line)

    if in_question and current_lines:
        questions.append("\n".join(current_lines).strip())

    # 如果没有识别出标准题号，回退按段落长度切分
    if not questions:
        paragraphs = re.split(r"\n{2,}", text)
        fallback_chunks: list[str] = []
        buf = ""
        for para in paragraphs:
            if buf and len(buf) + len(para) + 2 > max_chars:
                fallback_chunks.append(buf.strip())
                buf = para
            else:
                buf = f"{buf}\n\n{para}" if buf else para
        if buf.strip():
            fallback_chunks.append(buf.strip())
        return fallback_chunks

    # 按 chunk_size 合并，同时遵守 max_chars 上限
    grouped: list[str] = []
    batch: list[str] = []
    batch_len = 0
    for q in questions:
        if batch and (len(batch) >= chunk_size or batch_len + len(q) > max_chars):
            grouped.append("\n\n---\n\n".join(batch))
            batch = []
            batch_len = 0
        batch.append(q)
        batch_len += len(q)
    if batch:
        grouped.append("\n\n---\n\n".join(batch))

    return grouped


def extract_and_stage_images(
    chunk_text: str,
    md_path: Path,
    image_out_dir: Path,
    copy_images: bool,
    dry_run: bool,
) -> tuple[str, list[Path]]:
    """
    扫描 Markdown 片段中的本地图片引用：
    1. 将本地图片复制到 public/images/imported/（除非 dry_run 或禁用复制）
    2. 将文本中的路径重写为前端可访问的 /images/imported/...
    3. 返回用于多模态模型推理的本地光栅图片路径列表
    """
    raster_paths: list[Path] = []
    seen_paths: set[Path] = set()

    def _replace(match: re.Match[str]) -> str:
        alt = match.group(1)
        raw_src = match.group(2).strip()

        if re.match(r"^(https?:|data:|/images/)", raw_src, flags=re.IGNORECASE):
            # 已经是站内 /images/ 或外链
            if raw_src.startswith("/images/"):
                candidate = PROJECT_ROOT / "public" / raw_src.lstrip("/")
                if candidate.is_file() and candidate.suffix.lower() in RASTER_IMAGE_EXTS:
                    if candidate not in seen_paths:
                        seen_paths.add(candidate)
                        raster_paths.append(candidate)
            return match.group(0)

        local_file = (md_path.parent / raw_src).resolve()
        if not local_file.is_file():
            # 兜底尝试相对于项目根目录或 public 目录
            alt_candidate = (PROJECT_ROOT / "public" / raw_src.lstrip("/")).resolve()
            if alt_candidate.is_file():
                local_file = alt_candidate
            else:
                return match.group(0)

        if local_file.suffix.lower() in RASTER_IMAGE_EXTS and local_file not in seen_paths:
            seen_paths.add(local_file)
            raster_paths.append(local_file)

        if not copy_images:
            return match.group(0)

        safe_prefix = re.sub(r"[^a-zA-Z0-9_\-]+", "_", md_path.stem)[:32]
        target_name = f"{safe_prefix}_{local_file.name}"
        target_path = image_out_dir / target_name
        if not dry_run:
            image_out_dir.mkdir(parents=True, exist_ok=True)
            if not target_path.exists():
                shutil.copy2(local_file, target_path)

        return f"![{alt}](/images/imported/{target_name})"

    rewritten = IMAGE_MD_PATTERN.sub(_replace, chunk_text)
    return rewritten, raster_paths


def encode_images_base64(image_paths: list[Path]) -> list[str]:
    encoded: list[str] = []
    for path in image_paths:
        try:
            data = path.read_bytes()
            encoded.append(base64.b64encode(data).decode("ascii"))
        except OSError as exc:
            print(f"  [警告] 读取配图失败 {path}: {exc}")
    return encoded


def strip_code_fences(raw_text: str) -> str:
    text = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()

    # 提取最外层 JSON 对象或数组
    obj_start = text.find("{")
    arr_start = text.find("[")
    starts = [idx for idx in (obj_start, arr_start) if idx != -1]
    if not starts:
        return text

    start = min(starts)
    open_ch = text[start]
    close_ch = "}" if open_ch == "{" else "]"
    end = text.rfind(close_ch)
    if end > start:
        return text[start : end + 1]
    return text[start:]


def repair_latex_json_escapes(json_str: str) -> str:
    """
    在 JSON 字符串字面量内部修复本地 LLM 常见的未转义 LaTeX 反斜杠：
    - 保留合法的 \\\\、\\"、\\/、\\uXXXX
    - 将诸如 \\frac、\\theta、\\right、\\begin、\\neq 等误写为单反斜杠的命令自动补全为双反斜杠
    - 将非法 JSON 转义（如 \\l、\\s、\\c、\\d、\\p 等）自动补全为双反斜杠
    """
    out: list[str] = []
    in_string = False
    i = 0
    n = len(json_str)

    while i < n:
        ch = json_str[i]

        if not in_string:
            if ch == '"':
                in_string = True
            out.append(ch)
            i += 1
            continue

        # 字符串内部
        if ch == '"':
            in_string = False
            out.append(ch)
            i += 1
            continue

        # 原始未转义换行符直接替换为 \n
        if ch == "\n":
            out.append("\\n")
            i += 1
            continue
        if ch == "\r":
            i += 1
            continue

        if ch == "\\" and i + 1 < n:
            nxt = json_str[i + 1]

            # 已经是双反斜杠，完整保留
            if nxt == "\\":
                out.append("\\\\")
                i += 2
                continue

            # 合法的 \" 或 \/
            if nxt in ('"', "/"):
                out.append("\\" + nxt)
                i += 2
                continue

            # 合法的 \uXXXX
            if nxt == "u" and i + 5 < n and re.match(r"^[0-9a-fA-F]{4}$", json_str[i + 2 : i + 6]):
                out.append(json_str[i : i + 6])
                i += 6
                continue

            # 可能是控制字符，也可能是 LaTeX 命令（如 \frac, \theta, \right, \begin, \neq）
            if nxt in LATEX_ESCAPE_CONFLICTS:
                tail = json_str[i + 1 : i + 20]
                is_latex_cmd = any(
                    tail.startswith(cmd) and (len(tail) == len(cmd) or not tail[len(cmd)].isalpha())
                    for cmd in LATEX_ESCAPE_CONFLICTS[nxt]
                )
                if is_latex_cmd:
                    out.append("\\\\" + nxt)
                else:
                    out.append("\\" + nxt)
                i += 2
                continue

            # 其他任何反斜杠转义在标准 JSON 中均非法，必定是 LaTeX 命令（如 \ln, \sin, \cos, \left, \cdot）
            out.append("\\\\" + nxt)
            i += 2
            continue

        out.append(ch)
        i += 1

    repaired = "".join(out)
    # 去除对象或数组末尾多余逗号
    repaired = re.sub(r",\s*([}\]])", r"\1", repaired)
    return repaired


def parse_llm_json(raw_text: str) -> list[dict[str, Any]]:
    candidate = strip_code_fences(raw_text)
    parsed: Any = None

    try:
        parsed = json.loads(candidate)
    except json.JSONDecodeError:
        repaired = repair_latex_json_escapes(candidate)
        parsed = json.loads(repaired)

    if isinstance(parsed, dict):
        if isinstance(parsed.get("questions"), list):
            return [q for q in parsed["questions"] if isinstance(q, dict)]
        if "stem" in parsed:
            return [parsed]
        return []
    if isinstance(parsed, list):
        return [q for q in parsed if isinstance(q, dict)]
    return []


def call_ollama(
    ollama_url: str,
    model: str,
    prompt: str,
    images_b64: list[str] | None = None,
    timeout: int = 180,
    retries: int = 2,
) -> str:
    payload: dict[str, Any] = {
        "model": model,
        "system": SYSTEM_PROMPT,
        "prompt": prompt,
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.15,
            "num_ctx": 8192,
        },
    }
    if images_b64:
        payload["images"] = images_b64

    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    last_err: Exception | None = None
    for attempt in range(retries + 1):
        req = urllib.request.Request(
            ollama_url,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                return str(resp_data.get("response", "")).strip()
        except urllib.error.URLError as exc:
            last_err = exc
            if attempt < retries:
                wait_sec = 2 * (attempt + 1)
                print(f"  [重试 {attempt + 1}/{retries}] 调用 Ollama 失败 ({exc})，{wait_sec}s 后重试...")
                time.sleep(wait_sec)
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(2)

    raise RuntimeError(
        f"无法连接到本地 Ollama ({ollama_url}) 或模型 {model} 调用失败: {last_err}\n"
        f"请确认已启动 Ollama 服务，并已拉取模型：ollama pull {model}"
    )


def normalize_type(raw_type: Any, options: list[str], answer: str) -> str:
    text = str(raw_type or "").strip()
    if "多选" in text:
        return "多选题"
    if "单选" in text or ("选择" in text and len(re.sub(r"[^A-H]", "", answer.upper())) <= 1):
        return "单选题"
    if "选择" in text:
        return "多选题"
    if "填空" in text:
        return "填空题"
    if "实验" in text:
        return "实验题"
    if "解答" in text or "计算" in text or "大题" in text or "证明" in text:
        return "解答题"

    if options:
        letters = re.sub(r"[^A-H]", "", answer.upper())
        return "多选题" if len(letters) > 1 else "单选题"
    return "解答题"


def normalize_difficulty(raw_diff: Any) -> str:
    text = str(raw_diff or "").strip()
    if any(k in text for k in ("易", "简单", "基础")):
        return "基础"
    if any(k in text for k in ("难", "压轴", "拔高", "较难")):
        return "拔高"
    return "中档"


def normalize_province(raw_prov: Any, default_province: str) -> str:
    text = str(raw_prov or "").strip()
    for p in ("辽宁", "吉林", "黑龙江", "东三省联考"):
        if p in text:
            return p
    return default_province


def normalize_hint(raw_hint: Any) -> list[str]:
    if isinstance(raw_hint, list):
        items = [str(x).strip() for x in raw_hint if str(x).strip()]
        return items
    if isinstance(raw_hint, str) and raw_hint.strip():
        parts = [p.strip() for p in re.split(r"\n+", raw_hint.strip()) if p.strip()]
        return parts
    return ["先圈出题干中的已知量、未知量与隐藏条件，画出草图或写出核心公式再切入。"]


def normalize_question(
    raw: dict[str, Any],
    default_subject: str,
    default_province: str,
    default_exam_name: str,
    next_id: str,
) -> dict[str, Any] | None:
    stem = str(raw.get("stem", "")).strip()
    if len(stem) < 6:
        return None

    subject_raw = str(raw.get("subject", "")).strip().lower()
    if subject_raw in ("math", "数学"):
        subject = "math"
    elif subject_raw in ("physics", "物理"):
        subject = "physics"
    else:
        subject = default_subject

    raw_options = raw.get("options")
    options: list[str] = []
    if isinstance(raw_options, list):
        options = [str(o).strip() for o in raw_options if str(o).strip()]

    answer = str(raw.get("answer", "")).strip()
    q_type = normalize_type(raw.get("type"), options, answer)

    # 非选择题强制清空 options
    if q_type not in ("单选题", "多选题"):
        options = []

    raw_tags = raw.get("tags")
    if isinstance(raw_tags, list):
        tags = [str(t).strip() for t in raw_tags if str(t).strip()]
    elif isinstance(raw_tags, str) and raw_tags.strip():
        tags = [t.strip() for t in re.split(r"[,，、;；\s]+", raw_tags.strip()) if t.strip()]
    else:
        tags = []

    return {
        "id": next_id,
        "subject": subject,
        "type": q_type,
        "province": normalize_province(raw.get("province"), default_province),
        "exam_name": str(raw.get("exam_name") or default_exam_name).strip(),
        "tags": tags[:6],
        "difficulty": normalize_difficulty(raw.get("difficulty")),
        "stem": stem,
        "options": options,
        "hint": normalize_hint(raw.get("hint")),
        "answer": answer or "见解析",
        "solution": str(raw.get("solution", "")).strip() or "暂无详细解析，请结合提示自行核对推导。",
    }


def stem_fingerprint(stem: str) -> str:
    normalized = re.sub(r"\s+", "", stem)
    return hashlib.sha1(normalized.encode("utf-8")).hexdigest()


def load_existing_bank(json_path: Path) -> list[dict[str, Any]]:
    if not json_path.exists():
        return []
    with json_path.open("r", encoding="utf-8") as f:
        data = json.load(f)
        if not isinstance(data, list):
            raise ValueError(f"{json_path} 格式异常：根节点应为数组")
        return data


def atomic_write_json(json_path: Path, data: list[dict[str, Any]]) -> None:
    json_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = json_path.with_suffix(json_path.suffix + ".tmp")
    with tmp_path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp_path, json_path)


def next_numeric_index(existing: list[dict[str, Any]], subject: str) -> int:
    max_num = 0
    prefix_re = re.compile(rf"^{re.escape(subject)}-(\d+)$")
    for item in existing:
        qid = str(item.get("id", ""))
        m = prefix_re.match(qid)
        if m:
            max_num = max(max_num, int(m.group(1)))
    return max_num + 1


def build_user_prompt(
    chunk: str,
    subject: str,
    province: str,
    exam_name: str,
) -> str:
    subject_cn = "数学" if subject == "math" else "物理"
    return (
        f"请清洗以下中国东三省高三【{subject_cn}】试卷片段，并严格按系统要求的 JSON 结构返回。\n"
        f"- 默认科目 subject: {subject}\n"
        f"- 默认省份 province: {province}\n"
        f"- 默认试卷名 exam_name: {exam_name}\n\n"
        f"=== 待清洗 Markdown 片段开始 ===\n"
        f"{chunk}\n"
        f"=== 待清洗 Markdown 片段结束 ===\n"
    )


def process_markdown_file(
    md_path: Path,
    args: argparse.Namespace,
    banks: dict[str, list[dict[str, Any]]],
    fingerprints: dict[str, set[str]],
    counters: dict[str, int],
) -> int:
    content = md_path.read_text(encoding="utf-8")
    subject = infer_subject(content, md_path.name, args.subject)
    province = infer_province(content, md_path.name, args.province)
    exam_name = infer_exam_name(content, md_path, args.exam_name)

    chunks = split_markdown_into_question_chunks(content, chunk_size=args.chunk_size)
    try:
        display_path = md_path.relative_to(PROJECT_ROOT)
    except ValueError:
        display_path = md_path
    print(
        f"\n[处理文件] {display_path} | "
        f"识别科目={subject} | 省份={province} | 试卷={exam_name} | 共 {len(chunks)} 个片段"
    )

    added_in_file = 0
    for idx, raw_chunk in enumerate(chunks, start=1):
        chunk, raster_images = extract_and_stage_images(
            raw_chunk,
            md_path=md_path,
            image_out_dir=Path(args.image_out_dir),
            copy_images=not args.no_copy_images,
            dry_run=args.dry_run,
        )

        images_b64 = []
        if raster_images and not args.no_vision:
            images_b64 = encode_images_base64(raster_images)

        prompt = build_user_prompt(chunk, subject, province, exam_name)
        print(
            f"  -> 片段 {idx}/{len(chunks)}（字符数 {len(chunk)}"
            f"{f'，附带 {len(images_b64)} 张配图' if images_b64 else ''}）正在调用 {args.model} ..."
        )

        if args.dry_run:
            print("     [dry-run] 跳过 Ollama 网络请求与文件写入。")
            continue

        raw_response = call_ollama(
            ollama_url=args.ollama_url,
            model=args.model,
            prompt=prompt,
            images_b64=images_b64 or None,
            timeout=args.timeout,
        )

        try:
            parsed_items = parse_llm_json(raw_response)
        except json.JSONDecodeError as exc:
            print(f"  [错误] 片段 {idx} JSON 解析失败: {exc}")
            print(f"  [原始返回前300字]: {raw_response[:300]}")
            continue

        for raw_q in parsed_items:
            target_subject = subject
            raw_subj = str(raw_q.get("subject", "")).strip().lower()
            if args.subject is None and raw_subj in ("math", "physics"):
                target_subject = raw_subj

            qid = f"{target_subject}-{counters[target_subject]:03d}"
            normalized = normalize_question(
                raw_q,
                default_subject=target_subject,
                default_province=province,
                default_exam_name=exam_name,
                next_id=qid,
            )
            if not normalized:
                continue

            fp = stem_fingerprint(normalized["stem"])
            if not args.allow_duplicates and fp in fingerprints[target_subject]:
                print(f"  [去重跳过] 题库中已存在相同题干：{normalized['stem'][:28]}...")
                continue

            banks[target_subject].append(normalized)
            fingerprints[target_subject].add(fp)
            counters[target_subject] += 1
            added_in_file += 1
            print(
                f"  [✓ 新增] {normalized['id']} | {normalized['province']} | "
                f"{normalized['type']} | {normalized['difficulty']} | 标签={normalized['tags']}"
            )

    return added_in_file


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="读取 input_md/ 下的高三试卷 Markdown，调用本地 Ollama 清洗并追加写入数学/物理 JSON 题库。"
    )
    parser.add_argument(
        "--input-dir",
        default=str(DEFAULT_INPUT_DIR),
        help=f"待清洗 Markdown 试卷目录（默认：{DEFAULT_INPUT_DIR}）",
    )
    parser.add_argument(
        "--data-dir",
        default=str(DEFAULT_DATA_DIR),
        help=f"输出 JSON 题库目录（默认：{DEFAULT_DATA_DIR}）",
    )
    parser.add_argument(
        "--image-out-dir",
        default=str(DEFAULT_IMAGE_OUT_DIR),
        help=f"自动复制试卷配图的目标目录（默认：{DEFAULT_IMAGE_OUT_DIR}）",
    )
    parser.add_argument(
        "--ollama-url",
        default=DEFAULT_OLLAMA_URL,
        help=f"本地 Ollama generate 接口地址（默认：{DEFAULT_OLLAMA_URL}）",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL,
        help=f"本地 Ollama 模型名称（默认：{DEFAULT_MODEL}）",
    )
    parser.add_argument(
        "--subject",
        choices=("math", "physics"),
        default=None,
        help="强制指定科目（不指定则按文件名和内容自动识别 math/physics）",
    )
    parser.add_argument(
        "--province",
        default=None,
        help="强制指定省份（如 辽宁 / 吉林 / 黑龙江 / 东三省联考）",
    )
    parser.add_argument(
        "--exam-name",
        default=None,
        help="强制指定试卷名称（默认从 Markdown 标题或文件名推断）",
    )
    parser.add_argument(
        "--chunk-size",
        type=int,
        default=1,
        help="每次请求发送的题目数量，推荐 1~2 题以保证 7B 模型高准确率（默认：1）",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=180,
        help="单次调用 Ollama 超时时间（秒，默认：180）",
    )
    parser.add_argument(
        "--no-vision",
        action="store_true",
        help="禁用将配图传给多模态模型（仅发送纯文本）",
    )
    parser.add_argument(
        "--no-copy-images",
        action="store_true",
        help="不自动复制 Markdown 中引用的本地配图到 public/images/imported/",
    )
    parser.add_argument(
        "--allow-duplicates",
        action="store_true",
        help="允许写入重复题干（默认自动按题干去重）",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="仅测试文件扫描、分题切片与配图路径识别，不调用 Ollama 也不修改 JSON",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    input_dir = Path(args.input_dir)
    data_dir = Path(args.data_dir)

    if not input_dir.exists():
        print(f"[提示] 未找到输入目录 {input_dir}，已为你自动创建。请放入试卷 .md 文件后重试。")
        input_dir.mkdir(parents=True, exist_ok=True)
        return 0

    # 跳过说明文档 README.md
    md_files = sorted(
        p for p in input_dir.rglob("*.md") if p.name.lower() != "readme.md"
    )
    if not md_files:
        print(f"[提示] {input_dir} 目录下暂无可清洗的试卷 .md 文件（已自动忽略 README.md）。")
        return 0

    math_json_path = data_dir / "math_300.json"
    physics_json_path = data_dir / "physics_300.json"

    banks = {
        "math": load_existing_bank(math_json_path),
        "physics": load_existing_bank(physics_json_path),
    }
    fingerprints = {
        subj: {stem_fingerprint(str(q.get("stem", ""))) for q in items}
        for subj, items in banks.items()
    }
    counters = {
        subj: next_numeric_index(items, subj)
        for subj, items in banks.items()
    }

    print(
        f"=== 东三省高三数理题库清洗任务启动 ===\n"
        f"输入目录：{input_dir}（共 {len(md_files)} 个试卷文件）\n"
        f"Ollama ：{args.ollama_url} | 模型：{args.model}\n"
        f"现有题量：数学 {len(banks['math'])} 题，物理 {len(banks['physics'])} 题"
    )

    total_added = 0
    for md_path in md_files:
        added = process_markdown_file(md_path, args, banks, fingerprints, counters)
        if added > 0 and not args.dry_run:
            # 每处理完一个试卷即刻原子落盘，防止中途中断丢失进度
            atomic_write_json(math_json_path, banks["math"])
            atomic_write_json(physics_json_path, banks["physics"])
            total_added += added

    print(
        f"\n=== 清洗完成 ===\n"
        f"本次新增：{total_added} 题\n"
        f"最新题量：数学 {len(banks['math'])} 题 ({math_json_path})\n"
        f"         物理 {len(banks['physics'])} 题 ({physics_json_path})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
