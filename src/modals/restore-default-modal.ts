import { ButtonComponent, Notice } from 'obsidian';

import { PDFPlusModal } from './base-modal';
import { t } from 'i18n';


export class RestoreDefaultModal extends PDFPlusModal {
    onOpen(): void {
        super.onOpen();
        this.containerEl.addClass('pdf-plus-restore-default-modal');
        this.titleEl.setText(`${this.plugin.manifest.name}: ${t('Restore default settings')}`);
        this.contentEl.createEl('p', {
            text: t('This operation will overwrite your PDF++ config file (%{path}). You may want to back up the file before proceeding.', { path: (
                this.plugin.manifest.dir
                ?? (this.app.vault.configDir + '/plugins/' + this.plugin.manifest.id)
            ) + '/data.json' }),
        });

        this.contentEl.createDiv('modal-button-container', (el) => {
            new ButtonComponent(el)
                .setButtonText(t('I understand, restore default settings'))
                .setWarning()
                .onClick(async () => {
                    await this.plugin.restoreDefaultSettings();
                    this.close();
                    new Notice(`${this.plugin.manifest.name}: ${t('Default setting restored. Note that some options require a restart to take effect.')}`, 6000);
                });
            new ButtonComponent(el)
                .setButtonText(t('Cancel'))
                .onClick(() => {
                    this.close();
                });
        });

        setTimeout(() => {
            const activeEl = this.containerEl.doc.activeElement;
            if (activeEl && activeEl.instanceOf(HTMLButtonElement) && this.containerEl.contains(activeEl)) {
                // Avoid an accidental press of the button
                activeEl.blur();
            }
        });
    }
}
