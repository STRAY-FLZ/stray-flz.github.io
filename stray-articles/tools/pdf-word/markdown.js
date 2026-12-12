const ocrBase = new URL('vendor/ocr/', import.meta.url).href;

async function startOcr(loadScript) {
  await loadScript('ocr/tesseract.min.js');
  return window.Tesseract.createWorker(['chi_sim', 'eng'], 1, {
    workerPath: ocrBase + 'worker.min.js',
    corePath: ocrBase,
    langPath: ocrBase,
    workerBlobURL: false,
  });
}

// Treat source text as literal Markdown, including any embedded HTML.
function literal(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/([\\*_`[\]])/g, '\\$1')
    .replace(/^([#>+~-])/, '\\$1').replace(/^(\d+)([.)]) /, '$1\\$2 ');
}

function formatLines(lines) {
  const rows = lines.map(parts => ({
    text: parts.map(part => part.text).join('').trim(),
    size: Math.max(...parts.map(part => part.size)),
    bold: parts.every(part => part.bold),
  })).filter(row => row.text);
  const sizes = rows.map(row => row.size).sort((a, b) => a - b);
  const body = sizes[Math.floor((sizes.length - 1) / 2)] || 22;
  return rows.map(({ text, size, bold }) => {
    const content = literal(text);
    if (text.length <= 100 && (size >= body * 1.2 || bold || (rows.length === 1 && size >= 32))) {
      const level = size >= body * 1.6 || rows.length === 1 ? '#' : '##';
      return '\n' + level + ' ' + content + '\n';
    }
    return content;
  }).join('\n').trim();
}

export async function toMarkdown(pdf, { ocr, pdfLines, renderPage, loadScript, progress }) {
  const pages = [];
  let worker;
  let recognized = 0;
  let empty = 0;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      progress(`正在提取文字 · 第 ${n} / ${pdf.numPages} 页`);
      const page = await pdf.getPage(n);
      try {
        let text = formatLines(pdfLines(await page.getTextContent()));
        if (!text && ocr) {
          progress(`正在本机识别第 ${n} 页 · 首次使用需加载中英文识别组件`);
          worker ??= await startOcr(loadScript);
          const { width, height } = page.getViewport({ scale: 1 });
          const scale = Math.min(3, 3600 / Math.max(width, height));
          const canvas = await renderPage(page, scale);
          try {
            const { data } = await worker.recognize(canvas);
            text = data.text.trim().replace(/(\p{Script=Han})[ \t]+(?=\p{Script=Han})/gu, '$1').split('\n').map(literal).join('\n');
            if (text) recognized++;
          } finally { canvas.width = canvas.height = 0; }
        }
        if (!text) {
          empty++;
          text = ocr ? '> 此页未识别出文字，请核对原件。' : '> 此页没有可提取的文字，可选择自动 OCR 后重新转换。';
        }
        pages.push(`<!-- 第 ${n} 页 -->\n\n${text}`);
      } finally { page.cleanup(); }
    }
  } finally { await worker?.terminate(); }
  const summary = [`共 ${pdf.numPages} 页`, recognized && `OCR 识别 ${recognized} 页，请校对`, empty && `${empty} 页未提取到文字`];
  return { text: pages.join('\n\n') + '\n', summary: summary.filter(Boolean).join(' · ') };
}
