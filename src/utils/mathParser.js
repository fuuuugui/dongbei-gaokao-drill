/**
 * 解析包含 LaTeX 公式（$...$, $$...$$, \(...\), \[...\]）、Markdown 图片与常用格式的文本。
 * 采用单遍状态机扫描，避免正则回溯和 Markdown 对 LaTeX 反斜杠的误转义。
 */

export function resolveAssetUrl(src) {
  if (!src) return '';
  const trimmed = src.trim();
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  if (trimmed.startsWith('/')) {
    return `${base}${trimmed}`;
  }
  return `${base}/${trimmed}`;
}

/**
 * 规范化 hint 字段：兼容 string[]（多级渐进式提示）与 string（单条提示）
 */
export function normalizeHints(hint) {
  if (!hint) return [];
  if (Array.isArray(hint)) {
    return hint.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const text = String(hint).trim();
  if (!text) return [];
  // 若单字符串内用换行分了多个步骤，且包含常见步骤序号，则保留为单条或按双换行拆分为渐进提示
  const parts = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function isEscaped(str, index) {
  let backslashes = 0;
  let i = index - 1;
  while (i >= 0 && str[i] === '\\') {
    backslashes += 1;
    i -= 1;
  }
  return backslashes % 2 === 1;
}

/**
 * 块级切分：提取 $$...$$、\[...\]、独立配图行 ![alt](src)、无序列表与段落
 */
export function parseBlocks(rawText) {
  if (!rawText) return [];
  const text = String(rawText).replace(/\r\n/g, '\n');

  // 第一步：切出所有块级数学公式（$$...$$ 与 \[...\]）
  const rawSegments = [];
  let i = 0;
  let buffer = '';

  const flushBuffer = () => {
    if (buffer) {
      rawSegments.push({ type: 'text', content: buffer });
      buffer = '';
    }
  };

  while (i < text.length) {
    // 块级公式 $$...$$
    if (text[i] === '$' && text[i + 1] === '$' && !isEscaped(text, i)) {
      let end = i + 2;
      let found = -1;
      while (end < text.length - 1) {
        if (text[end] === '$' && text[end + 1] === '$' && !isEscaped(text, end)) {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1) {
        flushBuffer();
        const mathContent = text.slice(i + 2, found).trim();
        if (mathContent) {
          rawSegments.push({ type: 'math-block', content: mathContent });
        }
        i = found + 2;
        continue;
      }
    }

    // 块级公式 \[...\]
    if (text[i] === '\\' && text[i + 1] === '[' && !isEscaped(text, i)) {
      let end = i + 2;
      let found = -1;
      while (end < text.length - 1) {
        if (text[end] === '\\' && text[end + 1] === ']' && !isEscaped(text, end)) {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1) {
        flushBuffer();
        const mathContent = text.slice(i + 2, found).trim();
        if (mathContent) {
          rawSegments.push({ type: 'math-block', content: mathContent });
        }
        i = found + 2;
        continue;
      }
    }

    buffer += text[i];
    i += 1;
  }
  flushBuffer();

  // 第二步：将文本段进一步切分为段落、图片块与列表块
  const blocks = [];
  const standaloneImageRe = /^!\[([^\]]*)\]\(([^)]+)\)$/;
  const listItemRe = /^[-*•]\s+(.+)$/;

  for (const seg of rawSegments) {
    if (seg.type === 'math-block') {
      blocks.push(seg);
      continue;
    }

    const paragraphs = seg.content.split(/\n{2,}/);
    for (const para of paragraphs) {
      const trimmedPara = para.trim();
      if (!trimmedPara) continue;

      const lines = trimmedPara.split('\n');
      let pendingTextLines = [];
      let pendingListItems = [];

      const flushTextLines = () => {
        if (pendingTextLines.length > 0) {
          blocks.push({ type: 'paragraph', content: pendingTextLines.join('\n') });
          pendingTextLines = [];
        }
      };

      const flushListItems = () => {
        if (pendingListItems.length > 0) {
          blocks.push({ type: 'list', items: [...pendingListItems] });
          pendingListItems = [];
        }
      };

      for (const line of lines) {
        const trimmedLine = line.trim();
        const imgMatch = trimmedLine.match(standaloneImageRe);
        if (imgMatch) {
          flushTextLines();
          flushListItems();
          blocks.push({
            type: 'image',
            alt: imgMatch[1].trim() || '题目示意图',
            src: imgMatch[2].trim(),
          });
          continue;
        }

        const listMatch = trimmedLine.match(listItemRe);
        if (listMatch) {
          flushTextLines();
          pendingListItems.push(listMatch[1]);
          continue;
        }

        flushListItems();
        pendingTextLines.push(line);
      }

      flushTextLines();
      flushListItems();
    }
  }

  return blocks;
}

/**
 * 行内切分：支持 $...$、\(...\)、**加粗**、`行内代码`、内联图片 ![alt](src)、换行
 */
export function parseInline(text, depth = 0) {
  if (!text) return [];
  const tokens = [];
  let i = 0;
  let plain = '';

  const flushPlain = () => {
    if (plain) {
      tokens.push({ type: 'text', content: plain });
      plain = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // 转义美元符号 \$
    if (ch === '\\' && text[i + 1] === '$') {
      plain += '$';
      i += 2;
      continue;
    }

    // 行内公式 \(...\)
    if (ch === '\\' && text[i + 1] === '(' && !isEscaped(text, i)) {
      let end = i + 2;
      let found = -1;
      while (end < text.length - 1) {
        if (text[end] === '\\' && text[end + 1] === ')' && !isEscaped(text, end)) {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1) {
        flushPlain();
        tokens.push({ type: 'math-inline', content: text.slice(i + 2, found).trim() });
        i = found + 2;
        continue;
      }
    }

    // 若 inline 模式下出现 $$...$$，降级为行内公式渲染避免漏解析
    if (ch === '$' && text[i + 1] === '$' && !isEscaped(text, i)) {
      let end = i + 2;
      let found = -1;
      while (end < text.length - 1) {
        if (text[end] === '$' && text[end + 1] === '$' && !isEscaped(text, end)) {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1 && found > i + 2) {
        flushPlain();
        tokens.push({ type: 'math-inline', content: text.slice(i + 2, found).trim() });
        i = found + 2;
        continue;
      }
    }

    // 行内公式 $...$
    if (ch === '$' && text[i + 1] !== '$' && !isEscaped(text, i)) {
      let end = i + 1;
      let found = -1;
      while (end < text.length) {
        if (text[end] === '$' && !isEscaped(text, end)) {
          // 避免匹配到 $$
          if (text[end + 1] !== '$') {
            found = end;
            break;
          }
        }
        end += 1;
      }
      if (found !== -1 && found > i + 1) {
        flushPlain();
        tokens.push({ type: 'math-inline', content: text.slice(i + 1, found).trim() });
        i = found + 1;
        continue;
      }
    }

    // 内联图片 ![alt](src)
    if (ch === '!' && text[i + 1] === '[') {
      const rest = text.slice(i);
      const match = rest.match(/^!\[([^\]]*)\]\(([^)]+)\)/);
      if (match) {
        flushPlain();
        tokens.push({
          type: 'image-inline',
          alt: match[1].trim() || '配图',
          src: match[2].trim(),
        });
        i += match[0].length;
        continue;
      }
    }

    // 加粗 **...**（允许内部嵌套行内公式）
    if (depth < 2 && ch === '*' && text[i + 1] === '*') {
      const closeIdx = text.indexOf('**', i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        flushPlain();
        const inner = text.slice(i + 2, closeIdx);
        tokens.push({ type: 'bold', children: parseInline(inner, depth + 1) });
        i = closeIdx + 2;
        continue;
      }
    }

    // 行内代码 `...`
    if (ch === '`') {
      const closeIdx = text.indexOf('`', i + 1);
      if (closeIdx !== -1 && closeIdx > i + 1) {
        flushPlain();
        tokens.push({ type: 'code', content: text.slice(i + 1, closeIdx) });
        i = closeIdx + 1;
        continue;
      }
    }

    // 换行
    if (ch === '\n') {
      flushPlain();
      tokens.push({ type: 'br' });
      i += 1;
      continue;
    }

    plain += ch;
    i += 1;
  }

  flushPlain();
  return tokens;
}
