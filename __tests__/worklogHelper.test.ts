import {
  WORKLOG_TYPE_CHOICES,
  countWorklogWords,
  enumerateDateRange,
  extractWorklogDescriptionText,
  formatTotalWorkingTime,
  formatWorklogClock,
  formatWorklogDate,
  formatWorklogDuration,
  generateWorklogLink,
  getWorklogMinutes,
  getWorklogTypeMeta,
  hasActiveWorklogFilters,
  normalizeWorklogFilterValues,
  resolveTimeDisplayMode,
  validateWorklogDescription,
  worklogPageCursor,
} from '../src/utils/worklogHelper';

describe('worklogHelper', () => {
  it('formats cursor pagination strings matching timely-fronted', () => {
    expect(worklogPageCursor(0)).toBe('20:0:1');
    expect(worklogPageCursor(1)).toBe('20:1:0');
    expect(worklogPageCursor(3)).toBe('20:3:0');
  });

  it('computes minutes and formats durations accurately', () => {
    expect(getWorklogMinutes({ hours: 2, minutes: 35 })).toBe(155);
    expect(getWorklogMinutes({ hours: 0, minutes: 0 })).toBe(0);
    expect(getWorklogMinutes(undefined)).toBe(0);

    expect(formatWorklogDuration(2, 30)).toBe('2h 30m');
    expect(formatWorklogDuration(3, 0)).toBe('3h');
    expect(formatWorklogDuration(0, 45)).toBe('45m');
    expect(formatWorklogDuration(0, 0)).toBe('None');
    expect(formatWorklogDuration(0, 0, '0m')).toBe('0m');

    expect(formatWorklogClock(1, 5)).toBe('01:05');
    expect(formatWorklogClock(12, 30)).toBe('12:30');
    expect(formatWorklogClock(0, 0)).toBe('00:00');
  });

  it('resolves total working time display modes matching WorklogFooter thresholds', () => {
    expect(resolveTimeDisplayMode(60 * 10, 'auto')).toBe('hours');
    expect(resolveTimeDisplayMode(60 * 50, 'auto')).toBe('days');
    expect(resolveTimeDisplayMode(60 * 60, 'auto')).toBe('weeks');
    expect(resolveTimeDisplayMode(60 * 200, 'auto')).toBe('months');
    expect(resolveTimeDisplayMode(60 * 200, 'hours')).toBe('hours');

    expect(formatTotalWorkingTime(135, 'hours')).toBe('2h 15m');
    expect(formatTotalWorkingTime(60 * 8, 'days')).toBe('1.0 day');
    expect(formatTotalWorkingTime(60 * 16, 'days')).toBe('2.0 days');
    expect(formatTotalWorkingTime(60 * 40, 'weeks')).toBe('1.0 week');
    expect(formatTotalWorkingTime(60 * 80, 'weeks')).toBe('2.0 weeks');
    expect(formatTotalWorkingTime(60 * 176, 'months')).toBe('1.0 month');
    expect(formatTotalWorkingTime(60 * 352, 'months')).toBe('2.0 months');
  });

  it('formats YYYY-MM-DD dates safely without timezone drift', () => {
    expect(formatWorklogDate('2026-12-24')).toBe('Dec 24, 2026');
    expect(formatWorklogDate('2026-01-05')).toBe('Jan 05, 2026');
    expect(formatWorklogDate(null)).toBe('-');
  });

  it('extracts text from HTML, plain text, and ProseMirror JSON docs', () => {
    expect(extractWorklogDescriptionText('<p>Built the <b>worklog</b> module</p>')).toBe(
      'Built the worklog module',
    );
    expect(
      extractWorklogDescriptionText(
        JSON.stringify({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'First paragraph line' }],
            },
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Second paragraph line' }],
            },
          ],
        }),
      ),
    ).toBe('First paragraph line\nSecond paragraph line');
    expect(extractWorklogDescriptionText('')).toBe('');
  });

  it('validates description word count and max length rules', () => {
    expect(countWorklogWords('<p>One two three four</p>')).toBe(4);
    expect(countWorklogWords('<p>One two three four five</p>')).toBe(5);

    expect(validateWorklogDescription('')).toBe('Description is required');
    expect(validateWorklogDescription('<p>Only three words</p>')).toBe(
      'Description must have at least 5 words',
    );
    expect(
      validateWorklogDescription('<p>Implemented complete worklog list view</p>'),
    ).toBeNull();
    expect(validateWorklogDescription('a '.repeat(501), 1000)).toBe(
      'Description must be 1000 characters or fewer',
    );
  });

  it('resolves worklog types, links, filters, and date ranges', () => {
    expect(WORKLOG_TYPE_CHOICES.length).toBe(9);
    expect(getWorklogTypeMeta('r&d').title).toBe('Research & Development');
    expect(getWorklogTypeMeta('custom_type').title).toBe('custom type');

    expect(generateWorklogLink('https://timely.app/', 'acme', 'wl-1')).toBe(
      'https://timely.app/acme/worklog/wl-1',
    );

    expect(normalizeWorklogFilterValues(['a,b', 'b', ' c '])).toEqual([
      'a',
      'b',
      'c',
    ]);

    expect(
      hasActiveWorklogFilters({
        project: [],
        user: [],
        teams: [],
        worklog_type: [],
        start_date: '',
        end_date: '',
      }),
    ).toBe(false);
    expect(
      hasActiveWorklogFilters({
        project: ['p1'],
        user: [],
        teams: [],
        worklog_type: [],
        start_date: '',
        end_date: '',
      }),
    ).toBe(true);

    expect(enumerateDateRange('2026-12-20', '2026-12-23')).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ]);
    expect(enumerateDateRange('2026-12-25', '2026-12-20')).toEqual([]);
  });
});
