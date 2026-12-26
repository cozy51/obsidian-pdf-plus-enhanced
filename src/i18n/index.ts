/**
 * Lightweight i18n layer of PDF++ Enhanced.
 *
 * The original English text itself is used as the translation key (gettext-style), so that
 *   - the diff from the upstream (RyotaUshio/obsidian-pdf-plus) is kept as small as `'text'` -> `t('text')`,
 *   - the English UI is always identical to the upstream, and
 *   - a text changed or added by the upstream is detected by `pnpm i18n:check`.
 *
 * Placeholders are written as `%{name}`.
 */
import { ja } from './locales/ja';


export const LANGUAGES = {
	'ja': '日本語（既定）',
	'en': 'English',
} as const;

export type Language = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: Language = 'ja';

/** English is the source language, so it doesn't need a dictionary. */
const dictionaries: Partial<Record<Language, Record<string, string>>> = { ja };

let currentLanguage: Language = DEFAULT_LANGUAGE;

export function isLanguage(value: unknown): value is Language {
	return typeof value === 'string' && LANGUAGES.hasOwnProperty(value);
}

/** Set the UI language. Falls back to the default language if the value is invalid. */
export function setLanguage(value: unknown) {
	currentLanguage = isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

export function getLanguage(): Language {
	return currentLanguage;
}

/** Translate a text into the current language. The key itself is returned if there is no translation. */
export function t(key: string, params?: Record<string, unknown>): string {
	const dictionary = dictionaries[currentLanguage];
	const text = dictionary?.hasOwnProperty(key) ? dictionary[key] : key;
	if (!params) return text;
	return text.replace(/%\{(\w+)\}/g, (match, name) => params.hasOwnProperty(name) ? String(params[name]) : match);
}

/** The width of a text in half-width characters. Used for the `size` of the input elements. */
export function displayWidth(text: string): number {
	return Array.from(text).reduce((width, char) => width + (char > '\u00ff' ? 2 : 1), 0);
}

/** Translate all the values of an object defined at the module level (i.e. before the language setting is loaded). */
export function tRecord<K extends string>(record: Readonly<Record<K, string>>): Record<K, string> {
	return Object.fromEntries(Object.entries<string>(record).map(([key, value]) => [key, t(value)])) as Record<K, string>;
}

/**
 * The names of the copy formats, display text formats and colors in the default settings.
 * They are stored in data.json in English (color names are even written into links: `&color=yellow`),
 * so we translate them only when displaying them.
 */
const DEFAULT_NAMES = [
	'Title & page', 'Page', 'Text', 'Emoji', 'None', 'Custom',
	'Quote', 'Link', 'Embed', 'Callout', 'Quote in callout',
];
const DEFAULT_COLOR_NAMES = ['Yellow', 'Red', 'Note', 'Important'];

/** Get the name to display for a copy format or a display text format. User-defined names are returned as they are. */
export function tFormatName(name: string): string {
	return DEFAULT_NAMES.includes(name) ? t(name) : name;
}

/** Get the name to display for a color. User-defined names are returned as they are. */
export function tColorName(name: string): string {
	const defaultName = DEFAULT_COLOR_NAMES.find((defaultName) => defaultName.toLowerCase() === name.toLowerCase());
	const translated = defaultName && t(defaultName);
	return translated && translated !== defaultName ? translated : name;
}
