import fs from 'node:fs';
import path from 'node:path';

import envPaths from 'env-paths';

const appPaths = envPaths('blox', { suffix: '' });
const configFilePath = path.join(appPaths.config, 'config.json');
const registriesDataPath = path.join(appPaths.data, 'registries');

const defaultConfig = {
    registries: ['https://tfs.aas.com.sa/Medad/BLOX/_git/default-registry'],
};

function getLocalConfig() {
    try {
        return JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
    } catch {
        return defaultConfig;
    }
}

/**
 * Same cache-dir naming the BLOX CLI uses in src/services/registry.ts.
 * @param {string} registry
 */
const cacheDirNameForRegistry = (registry) => encodeURIComponent(registry).replace(/%/g, '_');

/**
 * Resolve each configured registry to the directory that holds its data,
 * matching getConfiguredRegistryDirs in src/services/registry.ts:
 * absolute paths are local registries used in place; anything else is a
 * cloned cache dir under registriesDataPath.
 */
function getConfiguredRegistryDirs() {
    const config = getLocalConfig();

    return (config.registries || []).map((registry) => ({
        registry,
        dir: path.isAbsolute(registry)
            ? registry
            : path.join(registriesDataPath, cacheDirNameForRegistry(registry)),
    }));
}

export { getLocalConfig, getConfiguredRegistryDirs, cacheDirNameForRegistry, registriesDataPath };
