import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helper.mjs';

const i18n = await load(`export * from 'i18n'; export { ja } from 'i18n/locales/ja';`);
const { t, tRecord, tColorName, tFormatName, setLanguage, getLanguage, displayWidth, ja } = i18n;

test('Japanese is the default language, and an invalid value falls back to it', () => {
    assert.equal(getLanguage(), 'ja');
    for (const value of [undefined, null, 'fr', 'toString', 1]) {
        setLanguage('en');
        setLanguage(value);
        assert.equal(getLanguage(), 'ja');
    }
});

test('texts follow the current language', () => {
    setLanguage('ja');
    assert.equal(t('Copy link'), 'リンクをコピー');
    assert.deepEqual(tRecord({ a: 'Highlight', b: 'Underline' }), { a: 'ハイライト', b: '下線' });
    setLanguage('en');
    assert.equal(t('Copy link'), 'Copy link');
    assert.deepEqual(tRecord({ a: 'Highlight' }), { a: 'Highlight' });
});

test('untranslated texts are displayed in English', () => {
    setLanguage('ja');
    assert.equal(t('A text added by the upstream'), 'A text added by the upstream');
    assert.equal(t('constructor'), 'constructor');
});

test('placeholders are filled, and template variables are left as they are', () => {
    setLanguage('en');
    assert.equal(t('%{a} of %{b}, {{a}}, %{c}', { a: 1, b: '$&' }), '1 of $&, {{a}}, %{c}');
});

test('only the default names are translated for display', () => {
    setLanguage('ja');
    assert.equal(tColorName('yellow'), '黄');
    assert.equal(tColorName('Teal'), 'Teal');
    assert.equal(tFormatName('Quote'), '引用');
    assert.equal(tFormatName('My format'), 'My format');
    setLanguage('en');
    assert.equal(tColorName('yellow'), 'yellow');
});

test('displayWidth counts Japanese characters as two columns', () => {
    assert.equal(displayWidth('abc'), 3);
    assert.equal(displayWidth('PDF編集'), 7);
});

test('identifiers and markup are kept in the Japanese texts', () => {
    const collect = (text, regex) => [...new Set(text.match(regex) ?? [])].sort();
    // Links to the MDN are replaced with the ones to its Japanese edition
    const urls = (text) => collect(text, /(?:https?|obsidian):\/\/[!#-(*-~]+/g).filter((url) => !url.includes('developer.mozilla.org'));
    for (const [en, text] of Object.entries(ja)) {
        for (const regex of [/%\{\w+\}/g, /\{\{.*?\}\}/g]) assert.deepEqual(collect(text, regex), collect(en, regex), en);
        for (const tag of collect(en, /<(?:span|a|br)\b/g)) assert.ok(text.includes(tag), en);
        assert.deepEqual(urls(text), urls(en), en);
    }
});

test('texts that explain features writing to the PDF file say that the original file is modified', () => {
    const en = Object.keys(ja).filter((key) => key.startsWith('PDF++ will not modify PDF files themselves unless')
        || key === 'You can turn this on and off with the toggle button in the PDF viewer toolbar.');
    assert.equal(en.length, 2);
    for (const key of en) assert.match(ja[key], /PDF原本が変更されます/);
});
