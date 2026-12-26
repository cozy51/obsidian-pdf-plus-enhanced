import test from 'node:test';
import assert from 'node:assert/strict';
import { load, notices } from './helper.mjs';

const { readOriginalSettings, loadOwnOrOriginalSettings, importOriginalSettings, refuseToLoadIfOriginalIsEnabled } = await load(`export * from 'enhanced';`);

const ORIGINAL_PATH = '.obsidian/plugins/pdf-plus/data.json';

function createPlugin({ own = null, original, enabled = [], manifests = {}, plugins = {} } = {}) {
    const files = original === undefined ? {} : { [ORIGINAL_PATH]: original };
    const plugin = {
        files,
        own,
        manifest: { id: 'pdf-plus-enhanced', name: 'PDF++ Enhanced' },
        settings: { language: 'en' },
        app: {
            vault: {
                configDir: '.obsidian',
                adapter: { exists: async (path) => path in files, read: async (path) => files[path] },
            },
            loadLocalStorage: (key) => key === 'pdf-plus-anystylePath' ? '/bin/anystyle' : null,
            plugins: { enabledPlugins: new Set(enabled), manifests, plugins },
        },
        loadData: async () => plugin.own,
        saveData: async (data) => { plugin.own = data; },
        loadSettings: async () => { plugin.settings = { ...plugin.own }; },
        saveSettings: async () => { plugin.own = { ...plugin.settings }; },
        loadStyle: () => { },
    };
    return plugin;
}

test('the settings of the original are taken over at the first launch', async () => {
    const original = JSON.stringify({ colors: { Teal: '#008080' }, author: 'me' });
    const plugin = createPlugin({ original });
    notices.length = 0;
    assert.deepEqual(await loadOwnOrOriginalSettings(plugin), { colors: { Teal: '#008080' }, author: 'me', anystylePath: '/bin/anystyle' });
    assert.equal(notices.length, 1);
    assert.equal(plugin.files[ORIGINAL_PATH], original);
});

test('existing settings are never overwritten at launch', async () => {
    const plugin = createPlugin({ own: { author: 'own' }, original: '{"author":"original"}' });
    assert.deepEqual(await loadOwnOrOriginalSettings(plugin), { author: 'own' });
});

test('missing or broken settings of the original are ignored', async () => {
    const { error } = console;
    console.error = () => { };
    try {
        for (const original of [undefined, '{broken', 'null', '[]', '"text"']) {
            assert.equal(await readOriginalSettings(createPlugin({ original })), null);
        }
    } finally {
        console.error = error;
    }
});

test('manual import keeps the display language', async () => {
    const plugin = createPlugin({ own: { author: 'own' }, original: '{"author":"original"}' });
    assert.equal(await importOriginalSettings(plugin), true);
    assert.equal(plugin.settings.author, 'original');
    assert.equal(plugin.settings.language, 'en');
    assert.equal(await importOriginalSettings(createPlugin()), false);
});

test('the plugin refuses to load only while the original is enabled', () => {
    const manifests = { 'pdf-plus': {} };
    assert.equal(refuseToLoadIfOriginalIsEnabled(createPlugin()), false);
    assert.equal(refuseToLoadIfOriginalIsEnabled(createPlugin({ manifests })), false);
    // Enabled in the config file but already uninstalled
    assert.equal(refuseToLoadIfOriginalIsEnabled(createPlugin({ enabled: ['pdf-plus'] })), false);
    notices.length = 0;
    assert.equal(refuseToLoadIfOriginalIsEnabled(createPlugin({ enabled: ['pdf-plus'], manifests })), true);
    assert.equal(refuseToLoadIfOriginalIsEnabled(createPlugin({ plugins: { 'pdf-plus': {} } })), true);
    assert.equal(notices.length, 2);
});
