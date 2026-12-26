/**
 * Features that exist only in PDF++ Enhanced.
 * They are gathered in this file so that the diff from the upstream (RyotaUshio/obsidian-pdf-plus) is kept small.
 */
import { Notice, normalizePath, setTooltip } from 'obsidian';

import PDFPlus from 'main';
import type { PDFPlusSettings, PDFPlusSettingTab } from 'settings';
import { LANGUAGES, setLanguage, t } from 'i18n';


/** The plugin ID of the original PDF++. */
export const ORIGINAL_PLUGIN_ID = 'pdf-plus';
/** The repository where the releases of PDF++ Enhanced are published. */
export const ENHANCED_REPO = 'cozy51/obsidian-pdf-plus-enhanced';

/** Read the settings of the original PDF++. Returns `null` if it does not exist or is broken. This never modifies the original file. */
export async function readOriginalSettings(plugin: PDFPlus): Promise<Partial<PDFPlusSettings> | null> {
	const { adapter, configDir } = plugin.app.vault;
	const path = normalizePath(`${configDir}/plugins/${ORIGINAL_PLUGIN_ID}/data.json`);
	try {
		if (!(await adapter.exists(path))) return null;
		const data = JSON.parse(await adapter.read(path));
		if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

		// The AnyStyle path is not in data.json but in the local storage
		const anystylePath = plugin.app.loadLocalStorage(`${ORIGINAL_PLUGIN_ID}-anystylePath`);
		if (!data.anystylePath && typeof anystylePath === 'string') data.anystylePath = anystylePath;

		return data;
	} catch (err) {
		console.error(`${plugin.manifest.name}: Failed to read the settings of the original PDF++.`, err);
		return null;
	}
}

/**
 * Load the settings data of this plugin.
 * If there is no data yet (i.e. right after the installation), take over the settings of the original PDF++ if any.
 */
export async function loadOwnOrOriginalSettings(plugin: PDFPlus): Promise<Partial<PDFPlusSettings> | null> {
	const data = await plugin.loadData();
	if (data) return data;

	const originalData = await readOriginalSettings(plugin);
	if (originalData) {
		new Notice(`${plugin.manifest.name}: ${t('The settings of the original PDF++ have been imported.')}`, 8000);
	}
	return originalData;
}

/** Overwrite the current settings with the ones of the original PDF++. The display language is kept. */
export async function importOriginalSettings(plugin: PDFPlus): Promise<boolean> {
	const originalData = await readOriginalSettings(plugin);
	if (!originalData) return false;
	await plugin.saveData({ ...originalData, language: plugin.settings.language });
	await plugin.loadSettings();
	await plugin.saveSettings();
	plugin.loadStyle();
	return true;
}

/**
 * Both plugins patch the same internals of Obsidian and register the same `obsidian://pdf-plus` handler,
 * so the one loaded later fails to load halfway. To avoid leaving Obsidian in such a state, PDF++ Enhanced
 * tells the user what to do and does not start while the original is enabled.
 */
export function refuseToLoadIfOriginalIsEnabled(plugin: PDFPlus): boolean {
	const { enabledPlugins, manifests, plugins } = plugin.app.plugins;
	const isEnabled = !!plugins[ORIGINAL_PLUGIN_ID] || (enabledPlugins.has(ORIGINAL_PLUGIN_ID) && !!manifests[ORIGINAL_PLUGIN_ID]);
	if (isEnabled) {
		new Notice(`${plugin.manifest.name}: ${t('PDF++ Enhanced has not been started because the original PDF++ is enabled. They cannot be used at the same time. Please disable the original PDF++ and restart Obsidian.')}`, 0);
	}
	return isEnabled;
}

/** Reflect the language setting to the UI without reloading the plugin. */
export function applyLanguage(plugin: PDFPlus) {
	setLanguage(plugin.settings.language);

	const { name } = plugin.manifest;
	plugin.lib.commands.localizeCommandNames();
	plugin.registerHoverLinkSources();
	const ribbonIcons: [HTMLElement | null | undefined, string][] = [
		[plugin.autoCopyMode.iconEl, t('Toggle auto-copy')],
		[plugin.autoFocusToggleIconEl, t('Toggle auto-focus')],
		[plugin.autoPasteToggleIconEl, t('Toggle auto-paste')],
	];
	for (const [iconEl, tooltip] of ribbonIcons) {
		if (iconEl) setTooltip(iconEl, `${name}: ${tooltip}`, { placement: 'right' });
	}
	// Re-render the toolbars of the opened PDF viewers
	plugin.loadStyle();
}

export function addEnhancedSettings(tab: PDFPlusSettingTab) {
	const { plugin } = tab;

	tab.addHeading(t('Language'), 'language', 'lucide-languages');
	tab.addDropdownSetting('language', LANGUAGES, () => {
		applyLanguage(plugin);
		tab.redisplay();
	})
		.setName('表示言語 / Display language')
		.setDesc(t('The language used in the settings, menus, commands and messages of this plugin. Your PDF files, notes, links and templates are not affected.'));

	const importSetting = tab.addSetting()
		.setName(t('Import the settings of the original PDF++'))
		.setDesc(t('Overwrites the current settings of this plugin with the settings of the original PDF++. The settings of the original are not changed.'))
		.addButton((button) => {
			button
				.setButtonText(t('Import'))
				.onClick(async () => {
					const success = await importOriginalSettings(plugin);
					new Notice(`${plugin.manifest.name}: ${success
						? t('The settings of the original PDF++ have been imported.')
						: t('Failed to import the settings of the original PDF++.')}`);
					if (success) tab.redisplay();
				});
		});
	// Shown only if the original PDF++ has been used in this vault
	importSetting.settingEl.hide();
	readOriginalSettings(plugin).then((originalSettings) => {
		importSetting.settingEl.toggle(!!originalSettings);
	});

	tab.addHeading(t('Getting started: how to highlight'), 'getting-started', 'lucide-help-circle')
		.then((setting) => {
			tab.renderMarkdown([
				t('There are two ways to highlight a PDF. Choose one depending on whether you want to keep the PDF file unchanged.'),
				'',
				t('**A. Highlight without changing the PDF file (default)**'),
				t('1. Select text in the PDF, and click a color in the toolbar. A link to the selection is copied.'),
				t('2. Paste the link into a note. The linked text is now highlighted in the PDF viewer.'),
				'',
				t('The highlight is a "backlink" from your note, so it is visible only in Obsidian. To remove it, delete the link from the note. To change its color, right-click the highlight, or edit `&color=...` in the link.'),
				'',
				t('**B. Write highlights into the PDF file**'),
				t('1. Turn on "Enable PDF editing" below, and enter your name in "Annotation author".'),
				t('2. Turn on the pencil icon in the PDF toolbar, select text, and click a color.'),
				'',
				t('The highlight is also visible in other PDF apps such as Adobe Acrobat. <span style="color: var(--text-warning);">The original PDF file is modified, so please back it up beforehand.</span> To delete it or change its color, click or right-click the highlight, and choose the edit or delete button.'),
			], setting.descEl);
		});
}
