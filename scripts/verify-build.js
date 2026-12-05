#!/usr/bin/env node
/**
 * Verifies the esbuild output in `dist/` before it is packaged or shipped.
 *
 * Usage: node scripts/verify-build.js
 * Runs automatically as part of `npm run build:verify`.
 */

const fs = require('fs');
const Module = require('module');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BUNDLE = path.join(ROOT, 'dist', 'extension.js');
const MANIFEST = path.join(ROOT, 'package.json');

const failures = [];

function check(label, condition, detail) {
    if (condition) {
        console.log(`  ok    ${label}`);
    } else {
        console.log(`  FAIL  ${label}${detail ? ` - ${detail}` : ''}`);
        failures.push(label);
    }
}

console.log('Verifying dist/ build output\n');

const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));

const mainEntry = (manifest.main || '').replace(/^\.\//, '');
check(
    `manifest main points at dist (${manifest.main})`,
    mainEntry === 'dist/extension.js',
    `expected ./dist/extension.js, found ${manifest.main}`
);

const bundleExists = fs.existsSync(BUNDLE);
check('dist/extension.js exists', bundleExists, 'run `npm run build` first');

if (bundleExists) {
    const stats = fs.statSync(BUNDLE);
    const source = fs.readFileSync(BUNDLE, 'utf8');

    check('bundle is not empty', stats.size > 1024, `${stats.size} bytes`);
    check(
        'bundle declares no source map',
        !source.includes('sourceMappingURL'),
        'run `npm run build` (production) instead of `build:dev`'
    );

    // Load the bundle for real, with a stub standing in for the `vscode` module, so we
    // verify the entry point executes and exports the extension API.
    const originalLoad = Module._load;
    Module._load = function (request, parent, isMain) {
        if (request === 'vscode') {
            return createVscodeStub();
        }
        return originalLoad.apply(this, arguments);
    };

    let exported = null;
    let loadError = null;
    try {
        exported = require(BUNDLE);
    } catch (error) {
        loadError = error;
    } finally {
        Module._load = originalLoad;
    }

    check('bundle loads without throwing', loadError === null, loadError && loadError.message);
    check(
        'bundle exports activate()',
        Boolean(exported && typeof exported.activate === 'function'),
        'the entry point must export activate'
    );
    check(
        'bundle exports deactivate()',
        Boolean(exported && typeof exported.deactivate === 'function')
    );

    const kib = (stats.size / 1024).toFixed(1);
    console.log(`\n  bundle: dist/extension.js (${kib} kB)`);
}

/**
 * A callable, chainable stand-in for the VS Code API: every property access, call and
 * construction returns another stub, which is enough for module initialisation.
 */
function createVscodeStub() {
    const stub = function () {
        return createVscodeStub();
    };

    return new Proxy(stub, {
        get(_target, property) {
            if (property === 'then' || property === Symbol.toPrimitive) {
                return undefined;
            }
            return createVscodeStub();
        },
        apply() {
            return createVscodeStub();
        },
        construct() {
            return createVscodeStub();
        },
    });
}

const requiredAssets = [
    'images/icon.png',
    'package.nls.json',
    'package.nls.es.json',
    'README.md',
    'LICENSE',
];

for (const asset of requiredAssets) {
    check(`${asset} present for packaging`, fs.existsSync(path.join(ROOT, asset)));
}

if (failures.length > 0) {
    console.error(`\n${failures.length} check(s) failed.`);
    process.exit(1);
}

console.log('\nAll build checks passed.');
