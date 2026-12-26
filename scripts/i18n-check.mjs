/**
 * Checks the translation resources against the source code.
 *
 *   node scripts/i18n-check.mjs          Report problems (exit code 1 if any)
 *   node scripts/i18n-check.mjs --keys   Print all the translation keys as JSON
 *
 * What is checked:
 *   1. Untranslated keys:  `t('...')` whose key is not in src/i18n/locales/ja.ts
 *   2. Unused keys:        keys in ja.ts that are no longer used (= the upstream changed the text)
 *   3. Placeholders:       `%{name}` in the key and the translation must match
 *   4. Hard-coded texts:   string literals passed to UI functions without `t()` (= the upstream added a text)
 *   5. styles.css:         Style Settings items without `title.ja` / `description.ja`
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');

/** Module-level constants whose values are translated at runtime by `tRecord()` or `t(CONSTANT[...])`. */
const DYNAMIC_CONSTANTS = new Set([
	'SELECTION_BACKLINK_VISUALIZE_STYLE', 'HOVER_HIGHLIGHT_ACTIONS', 'PANE_TYPE', 'AUTO_FOCUS_TARGETS',
	'NEW_FILE_LOCATIONS', 'NEW_ATTACHMENT_LOCATIONS', 'ACTION_ON_CITATION_HOVER', 'MOBILE_COPY_ACTIONS',
	'PAGE_LABEL_UPDATE_METHODS', 'DEFAULT_NAMES', 'DEFAULT_COLOR_NAMES',
]);
/** Other keys computed at runtime: highlight styles and Vim modes. */
const DYNAMIC_KEYS = ['highlight', 'underline', 'normal', 'visual', 'outline'];

/** UI functions and the indices of their arguments that are displayed to the user. */
const UI_FUNCTIONS = { __proto__: null,
	setName: [0], setDesc: [0], setTitle: [0], setButtonText: [0], setTooltip: [0, 1], setPlaceholder: [0],
	appendText: [0], setText: [0], setStatus: [0], append: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], addHeading: [0], addDesc: [0], setAction: [0],
	createLinkTo: [1], createLinkToHeading: [1], addRibbonIcon: [1], renderMarkdown: [0], addTextSetting: [1],
	addProductMenuSetting: [1], addOption: [1], addOptions: [0], reportError: [0], addNavButton: [1],
	Notice: [0], PDFOutlineTitleModal: [1],
};
const UI_PROPERTIES = new Set(['text', 'placeholder', 'duplicateMessage', 'deleteLastMessage', 'display', 'action', 'description']);
/** Texts that are not translated on purpose: proper nouns, code samples, and option names of Vim. */
const NOT_TRANSLATED = [
	/^(GitHub Sponsors|Buy Me a Coffee|Ko-fi|Google Scholar|Dataview|anystyle|hlsearch|incsearch|Hover Editor|linkedFile|linkedFileProperties)$/,
	/^(PDF\+\+|表示言語 \/ Display language)$/,
	/^https?:\/\/\S+$/,
	/\[\[file\.pdf\]\]$/,
	/^- \[Omnisearch\]/,
	/^(```.*|---|> \[!TIP\]|> \[!\{\{calloutType\}\}.*|> \{\{text\}\}|<%\*.*%?>?|(n|v)?map .*|"\[\[\{\{ file\.path .*)$/,
	/^- `&[a-z-]+=true` or `&[a-z-]+=false`$/,
	/^pdf-plus/,
];

const walk = (dir) => readdirSync(dir, { withFileTypes: true })
	.flatMap((entry) => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const isStr = (node) => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);

const keys = new Map(); // key -> location
const hardCoded = [];

for (const file of walk(srcDir)) {
	if (!file.endsWith('.ts') || file.endsWith('.d.ts') || file.includes(join('i18n', 'locales'))) continue;
	const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
	const at = (node) => `${relative(root, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
	const addKey = (node) => { if (node.text) keys.set(node.text, keys.get(node.text) ?? at(node)); };

	const addValues = (node) => {
		if (ts.isAsExpression(node)) return addValues(node.expression);
		if (ts.isObjectLiteralExpression(node)) return node.properties.forEach((prop) => ts.isPropertyAssignment(prop) && isStr(prop.initializer) && addKey(prop.initializer));
		if (ts.isArrayLiteralExpression(node)) return node.elements.forEach((element) => isStr(element) && addKey(element));
	};

	/** Look for literals displayed as they are. */
	const checkDisplayed = (node) => {
		if (!node) return;
		if (isStr(node)) return report(node, node.text);
		if (ts.isTemplateExpression(node)) {
			report(node, node.head.text + node.templateSpans.map((span) => span.literal.text).join(''));
			return node.templateSpans.forEach((span) => checkDisplayed(span.expression));
		}
		if (ts.isParenthesizedExpression(node)) return checkDisplayed(node.expression);
		if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].forEach(checkDisplayed);
		if (ts.isBinaryExpression(node) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) return [node.left, node.right].forEach(checkDisplayed);
		if (ts.isArrayLiteralExpression(node)) return node.elements.forEach(checkDisplayed);
		if (ts.isObjectLiteralExpression(node)) return node.properties.forEach((prop) => ts.isPropertyAssignment(prop) && checkDisplayed(prop.initializer));
	};
	const report = (node, text) => {
		text = text.trim().replace(/^(: )+/, '');
		if (!/[A-Za-z]{2}/.test(text) || NOT_TRANSLATED.some((regex) => regex.test(text))) return;
		hardCoded.push(`${at(node)}  ${JSON.stringify(text)}`);
	};

	const visit = (node) => {
		if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
			const callee = node.expression;
			const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : callee.getText();
			const args = node.arguments ?? [];
			if (name === 't' && args[0] && isStr(args[0])) addKey(args[0]);
			for (const index of UI_FUNCTIONS[name] ?? []) checkDisplayed(args[index]);
		}
		if (ts.isPropertyAssignment(node) && UI_PROPERTIES.has(node.name.getText())) checkDisplayed(node.initializer);
		if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && /\.(textContent|placeholder)$/.test(node.left.getText())) checkDisplayed(node.right);
		if (ts.isVariableDeclaration(node) && node.initializer) {
			if (DYNAMIC_CONSTANTS.has(node.name.getText())) addValues(node.initializer);
			// The command names are translated by `localizeCommandNames()`
			if (node.name.getText() === 'commandArray') {
				for (const command of node.initializer.elements) {
					for (const prop of command.properties) if (prop.name?.getText() === 'name') addKey(prop.initializer);
				}
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
}
for (const key of DYNAMIC_KEYS) keys.set(key, keys.get(key) ?? 'dynamic');

if (process.argv.includes('--keys')) {
	console.log(JSON.stringify(Object.fromEntries(keys), null, '\t'));
	process.exit(0);
}

// Evaluate the dictionary
const { outputText } = ts.transpileModule(readFileSync(join(srcDir, 'i18n/locales/ja.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { ja } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

const placeholders = (text) => [...new Set(text.match(/%\{\w+\}/g) ?? [])].sort().join();
const problems = {
	'Untranslated keys': [...keys].filter(([key]) => !(key in ja)).map(([key, location]) => `${location}  ${JSON.stringify(key)}`),
	'Unused keys in ja.ts': Object.keys(ja).filter((key) => !keys.has(key)).map((key) => JSON.stringify(key)),
	'Placeholder mismatch': Object.entries(ja).filter(([key, text]) => placeholders(key) !== placeholders(text)).map(([key]) => JSON.stringify(key)),
	'Hard-coded texts (wrap them with `t()`)': hardCoded,
	'Style Settings without Japanese': [...readFileSync(join(root, 'styles.css'), 'utf8').split('*/')[0].matchAll(/^( +(title|description)): (.*)\n(.*)/gm)]
		.filter(([, , name, , next]) => !next.trim().startsWith(`${name}.ja:`)).map(([, , name, text]) => `${name}: ${text}`),
};

let count = 0;
for (const [title, list] of Object.entries(problems)) {
	if (!list.length) continue;
	count += list.length;
	console.log(`\n${title} (${list.length}):`);
	for (const item of list) console.log(`  ${item}`);
}
console.log(count ? `\n${count} problem(s) found.` : `OK: ${keys.size} keys are all translated.`);
process.exit(count ? 1 : 0);
