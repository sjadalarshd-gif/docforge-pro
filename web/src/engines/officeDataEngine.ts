import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { marked } from 'marked';
import yaml from 'js-yaml';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { stripExtension } from '../utils/download';

export type SpreadsheetTarget = 'xlsx' | 'csv' | 'json' | 'html' | 'md';

export async function convertSpreadsheet(
  file: File,
  target: SpreadsheetTarget
): Promise<{ blob: Blob; filename: string; previewRows: string[][] }> {
  const base = stripExtension(file.name);
  let ws: XLSX.WorkSheet;

  if (file.name.toLowerCase().endsWith('.json')) {
    const parsed = JSON.parse(await file.text());
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    ws = XLSX.utils.json_to_sheet(arr);
  } else {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    ws = wb.Sheets[wb.SheetNames[0]];
  }

  const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 }).map((r) =>
    r.map((cell) => (cell == null ? '' : String(cell)))
  );
  const previewRows = aoa.slice(0, 12);

  if (target === 'xlsx') {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return {
      blob: new Blob([out], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename: `${base}.xlsx`,
      previewRows,
    };
  }

  if (target === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return {
      blob: new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
      filename: `${base}.csv`,
      previewRows,
    };
  }

  if (target === 'json') {
    const json = XLSX.utils.sheet_to_json(ws);
    return {
      blob: new Blob([JSON.stringify(json, null, 2)], { type: 'application/json;charset=utf-8' }),
      filename: `${base}.json`,
      previewRows,
    };
  }

  if (target === 'html') {
    const tableHtml = XLSX.utils.sheet_to_html(ws);
    return {
      blob: new Blob([tableHtml], { type: 'text/html;charset=utf-8' }),
      filename: `${base}.html`,
      previewRows,
    };
  }

  // Markdown table
  const header = aoa[0] || [];
  const divider = header.map(() => '---');
  const body = aoa.slice(1);
  const mdLines = [
    `| ${header.join(' | ')} |`,
    `| ${divider.join(' | ')} |`,
    ...body.map((r) => `| ${header.map((_, i) => r[i] ?? '').join(' | ')} |`),
  ];
  return {
    blob: new Blob([mdLines.join('\n')], { type: 'text/markdown;charset=utf-8' }),
    filename: `${base}.md`,
    previewRows,
  };
}

export type DocTarget = 'html' | 'md' | 'txt' | 'docx';

function htmlToPlainText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || div.innerText || '').trim();
}

export async function convertDocumentMarkup(
  input: File | string,
  target: DocTarget
): Promise<{ blob: Blob; filename: string; previewText: string }> {
  const isFile = typeof input !== 'string';
  const base = isFile ? stripExtension(input.name) : 'converted-document';
  const ext = isFile ? input.name.split('.').pop()?.toLowerCase() || 'txt' : 'md';

  let html = '';
  let plain = '';

  if (isFile && ext === 'docx') {
    const res = await mammoth.convertToHtml({ arrayBuffer: await input.arrayBuffer() });
    html = res.value;
    plain = htmlToPlainText(html);
  } else {
    const raw = isFile ? await input.text() : input;
    if (ext === 'html' || ext === 'htm') {
      html = raw;
      plain = htmlToPlainText(raw);
    } else if (ext === 'md' || ext === 'markdown' || !isFile) {
      html = await marked.parse(raw);
      plain = htmlToPlainText(html);
    } else {
      plain = raw;
      html = raw
        .split(/\n{2,}/)
        .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
        .join('\n');
    }
  }

  if (target === 'html') {
    const fullHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${base}</title></head><body>${html}</body></html>`;
    return {
      blob: new Blob([fullHtml], { type: 'text/html;charset=utf-8' }),
      filename: `${base}.html`,
      previewText: fullHtml,
    };
  }

  if (target === 'txt') {
    return {
      blob: new Blob([plain], { type: 'text/plain;charset=utf-8' }),
      filename: `${base}.txt`,
      previewText: plain,
    };
  }

  if (target === 'md') {
    // Clean HTML -> Markdown approximation
    const md = html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return {
      blob: new Blob([md], { type: 'text/markdown;charset=utf-8' }),
      filename: `${base}.md`,
      previewText: md,
    };
  }

  // Target DOCX
  const lines = plain.split(/\n+/).filter(Boolean);
  const doc = new Document({
    sections: [
      {
        children: lines.map(
          (line) =>
            new Paragraph({
              children: [new TextRun({ text: line, size: 24 })],
              spacing: { after: 120 },
            })
        ),
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  return { blob, filename: `${base}.docx`, previewText: plain };
}

export type DataFormat = 'json' | 'yaml' | 'xml' | 'csv' | 'base64';

function objectToXml(obj: unknown, rootName = 'root', indent = ''): string {
  if (obj === null || obj === undefined) return `${indent}<${rootName} />`;
  if (typeof obj !== 'object') {
    const escaped = String(obj)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `${indent}<${rootName}>${escaped}</${rootName}>`;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => objectToXml(item, 'item', indent)).join('\n');
  }
  const children = Object.entries(obj as Record<string, unknown>)
    .map(([k, v]) => {
      const safeKey = k.replace(/[^a-zA-Z0-9_-]/g, '_') || 'field';
      return objectToXml(v, safeKey, indent + '  ');
    })
    .join('\n');
  return `${indent}<${rootName}>\n${children}\n${indent}</${rootName}>`;
}

function xmlNodeToObject(node: Element): unknown {
  const children = Array.from(node.children);
  if (children.length === 0) return node.textContent?.trim() ?? '';
  const result: Record<string, unknown> = {};
  for (const child of children) {
    const key = child.tagName;
    const val = xmlNodeToObject(child);
    if (key in result) {
      if (!Array.isArray(result[key])) result[key] = [result[key]];
      (result[key] as unknown[]).push(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

export async function convertDataFormat(
  rawText: string,
  from: DataFormat,
  to: DataFormat
): Promise<{ output: string; blob: Blob; filename: string }> {
  if (to === 'base64') {
    const encoded = btoa(unescape(encodeURIComponent(rawText)));
    return {
      output: encoded,
      blob: new Blob([encoded], { type: 'text/plain;charset=utf-8' }),
      filename: 'encoded-base64.txt',
    };
  }

  let workingText = rawText;
  if (from === 'base64') {
    workingText = decodeURIComponent(escape(atob(rawText.trim())));
    if (to === 'json') {
      try {
        workingText = JSON.stringify(JSON.parse(workingText), null, 2);
      } catch {
        // leave decoded string
      }
    }
    return {
      output: workingText,
      blob: new Blob([workingText], { type: 'text/plain;charset=utf-8' }),
      filename: `decoded.${to === 'json' ? 'json' : 'txt'}`,
    };
  }

  // Parse source into JS object
  let data: unknown;
  if (from === 'json') {
    data = JSON.parse(workingText);
  } else if (from === 'yaml') {
    data = yaml.load(workingText);
  } else if (from === 'xml') {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(workingText, 'application/xml');
    const err = xmlDoc.querySelector('parsererror');
    if (err) throw new Error('Invalid XML syntax / صيغة XML غير صالحة');
    data = { [xmlDoc.documentElement.tagName]: xmlNodeToObject(xmlDoc.documentElement) };
  } else if (from === 'csv') {
    const wb = XLSX.read(workingText, { type: 'string' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    data = XLSX.utils.sheet_to_json(ws);
  }

  // Serialize to target
  let output = '';
  let mime = 'text/plain;charset=utf-8';
  if (to === 'json') {
    output = JSON.stringify(data, null, 2);
    mime = 'application/json;charset=utf-8';
  } else if (to === 'yaml') {
    output = yaml.dump(data, { indent: 2, lineWidth: 120 });
    mime = 'text/yaml;charset=utf-8';
  } else if (to === 'xml') {
    output = `<?xml version="1.0" encoding="UTF-8"?>\n${objectToXml(data, 'root')}`;
    mime = 'application/xml;charset=utf-8';
  } else if (to === 'csv') {
    const arr = Array.isArray(data) ? data : [data];
    const ws = XLSX.utils.json_to_sheet(arr as Record<string, unknown>[]);
    output = XLSX.utils.sheet_to_csv(ws);
    mime = 'text/csv;charset=utf-8';
  }

  return {
    output,
    blob: new Blob([output], { type: mime }),
    filename: `converted.${to}`,
  };
}
