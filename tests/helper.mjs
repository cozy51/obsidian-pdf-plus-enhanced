import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

/** The messages passed to `new Notice()` */
export const notices = [];

const obsidianStub = {
    Notice: class { constructor(message) { notices.push(message); } },
    normalizePath: (path) => path,
    setTooltip: () => { },
};

/** Bundle a TypeScript module and evaluate it with a stub of the `obsidian` module. */
export async function load(contents) {
    const { outputFiles } = await build({
        stdin: { contents, resolveDir: resolve(root, 'src'), loader: 'ts' },
        tsconfig: resolve(root, 'tsconfig.json'),
        bundle: true,
        write: false,
        format: 'cjs',
        platform: 'node',
        external: ['obsidian'],
        logLevel: 'error',
    });
    const module = { exports: {} };
    new Function('module', 'exports', 'require', outputFiles[0].text)(
        module, module.exports, (id) => id === 'obsidian' ? obsidianStub : require(id),
    );
    return module.exports;
}
