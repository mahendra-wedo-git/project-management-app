export function stripHtml(htmlText?: string | null): string {
  if (!htmlText) return '';
  let text = htmlText
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '');

  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isInteger(code) && code > 0 ? String.fromCodePoint(code) : _m;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isInteger(code) && code > 0 ? String.fromCodePoint(code) : _m;
    })
    .replace(/&amp;/gi, '&');
  return text.trim();
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function wrapHtml(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) return '';
  return trimmed
    .split('\n')
    .map(line => {
      const escaped = escapeHtml(line);
      return escaped.length === 0 ? '<p><br></p>' : `<p>${escaped}</p>`;
    })
    .join('');
}

export function formatReactionEmoji(rawEmoji: string): string {
  const trimmed = rawEmoji.trim();
  if (!trimmed) return '';
  const singleCode = Number(trimmed);
  if (!Number.isNaN(singleCode) && Number.isInteger(singleCode) && singleCode > 127) {
    try {
      return String.fromCodePoint(singleCode);
    } catch {
      return trimmed;
    }
  }
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-').map(p => Number(p));
    if (parts.every(c => !Number.isNaN(c) && Number.isInteger(c) && c > 127)) {
      try {
        return String.fromCodePoint(...parts);
      } catch {
        return trimmed;
      }
    }
  }
  return trimmed;
}

export function toReactionCodepoint(emoji: string): string {
  const trimmed = emoji.trim();
  if (!trimmed) return '';
  if (/^\d+$/.test(trimmed)) return trimmed;
  const cp = trimmed.codePointAt(0);
  return cp !== undefined ? String(cp) : trimmed;
}
