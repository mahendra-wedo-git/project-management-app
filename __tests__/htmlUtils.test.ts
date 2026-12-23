import {
  formatReactionEmoji,
  stripHtml,
  toReactionCodepoint,
  wrapHtml,
} from '../src/utils/htmlUtils';

describe('htmlUtils', () => {
  it('strips HTML tags and entities cleanly', () => {
    expect(stripHtml('<p>Hello &amp; <b>world</b></p>')).toBe('Hello & world');
    expect(stripHtml('<p>Line 1</p><p>Line 2</p>')).toBe('Line 1\nLine 2');
  });

  it('wraps plain text lines into paragraph HTML safely', () => {
    expect(wrapHtml('A & B\n<script>')).toBe('<p>A &amp; B</p><p>&lt;script&gt;</p>');
    expect(wrapHtml('   ')).toBe('');
  });

  it('converts reaction codepoints and emojis symmetrically', () => {
    expect(formatReactionEmoji('128077')).toBe('👍');
    expect(formatReactionEmoji('127956-65039')).toBe('🏔️');
    expect(toReactionCodepoint('👍')).toBe('128077');
  });
});
