import { describe, expect, it } from 'vitest';
import { App } from 'obsidian-test-mocks/obsidian';
import MonthCalendarPlugin from '../src/main';
import manifest from '../manifest.json';
import { countWords, heatLevels, parseIso, quarterOf, weekdayOrder } from '../src/dates';
import { cleanFolder, colorForTags, dayOfNote, fillTemplate, numberFromProperty, parseTagColors, templatePath } from '../src/notes';
import { normalizeSettings } from '../src/settings';

describe('defensive edge cases', () => {
	it('handles BOM, CRLF, CR-only line endings, and non-string inputs in countWords', () => {
		expect(countWords(null as never)).toBe(0);
		expect(countWords('')).toBe(0);
		expect(countWords('\uFEFF---\nfoo: bar\n---\nhello world')).toBe(2);
		expect(countWords('---\r\nfoo: bar\r\n---\r\none two three')).toBe(3);
		expect(countWords('---\rfoo: bar\r---\ralpha beta')).toBe(2);
	});

	it('guards NaN and non-array inputs in date helpers', () => {
		expect(parseIso(null as never)).toBeNull();
		expect(quarterOf(Number.NaN)).toBe(1);
		expect(quarterOf(0)).toBe(1);
		expect(quarterOf(15)).toBe(4);
		expect(weekdayOrder(Number.NaN)).toEqual([0, 1, 2, 3, 4, 5, 6]);
		expect(weekdayOrder(-1)).toEqual([6, 0, 1, 2, 3, 4, 5]);
		expect(heatLevels(null as never)).toEqual([]);
	});

	it('normalizes Windows backslashes and guards non-string inputs in note path helpers', () => {
		expect(cleanFolder(null as never)).toBe('');
		expect(cleanFolder('\\Daily\\2026\\')).toBe('Daily/2026');
		expect(templatePath(null as never)).toBe('');
		expect(templatePath('\\Templates\\Daily')).toBe('Templates/Daily.md');
		expect(dayOfNote(null as never, { folder: 'Daily', format: 'YYYY-MM-DD', template: '' }, true)).toBeNull();
		expect(dayOfNote('Daily\\2026-11-10.md', { folder: 'Daily', format: 'YYYY-MM-DD', template: '' }, true)).toBe('2026-11-10');
		expect(fillTemplate(null as never, 't', '2026-11-10', new Date(), 'YYYY-MM-DD')).toBe('');
	});

	it('handles BOM, CRLF, CR-only lines, and non-string inputs in tag and property helpers', () => {
		expect(parseTagColors(null as never)).toEqual([]);
		expect(parseTagColors('\uFEFF#work blue\r\n#home green\r#life red')).toEqual([
			{ tag: 'work', color: 'blue' },
			{ tag: 'home', color: 'green' },
			{ tag: 'life', color: 'red' },
		]);
		expect(colorForTags(null as never, [])).toBeNull();
		expect(colorForTags(['#work', null as never], [{ tag: 'work', color: 'blue' }])).toBe('blue');
		expect(numberFromProperty('9'.repeat(400))).toBeNull();
	});

	it('rejects array saved data in normalizeSettings and reads BOM daily-notes.json', async () => {
		const normalized = normalizeSettings(['bad'] as never);
		expect(normalized.locale).toBe('auto');
		expect(normalized.dailySource).toBe('core');

		const app = App.createConfigured__({
			files: {
				'.obsidian/daily-notes.json': '\uFEFF{"folder":"Journal","format":"YYYY-MM-DD","template":"Templates/Day"}',
			},
		});
		const plugin = new MonthCalendarPlugin(app as never, manifest as never);
		const daily = await plugin.readDaily();
		expect(daily).toEqual({ folder: 'Journal', format: 'YYYY-MM-DD', template: 'Templates/Day' });
	});

	it('clears references idempotently on onunload', async () => {
		const app = App.createConfigured__({ files: {} });
		const plugin = new MonthCalendarPlugin(app as never, manifest as never);
		await plugin.onload();
		expect(plugin.pro).not.toBeNull();
		plugin.onunload();
		expect(plugin.pro).toBeNull();
		expect(() => plugin.onunload()).not.toThrow();
	});
});
