import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Resolves the same config/data directories the BLOX CLI gets from
// `env-paths('blox', { suffix: '' })` in src/services/config.ts, inlined so
// this script runs without the CLI's dependencies installed.
function bloxAppPaths() {
    const homedir = os.homedir();
    const { env } = process;

    if (process.platform === 'darwin') {
        const library = path.join(homedir, 'Library');
        return {
            data: path.join(library, 'Application Support', 'blox'),
            config: path.join(library, 'Preferences', 'blox'),
        };
    }

    if (process.platform === 'win32') {
        const appData = env.APPDATA || path.join(homedir, 'AppData', 'Roaming');
        const localAppData = env.LOCALAPPDATA || path.join(homedir, 'AppData', 'Local');
        return {
            data: path.join(localAppData, 'blox', 'Data'),
            config: path.join(appData, 'blox', 'Config'),
        };
    }

    return {
        data: path.join(env.XDG_DATA_HOME || path.join(homedir, '.local', 'share'), 'blox'),
        config: path.join(env.XDG_CONFIG_HOME || path.join(homedir, '.config'), 'blox'),
    };
}

const appPaths = bloxAppPaths();
const configFilePath = path.join(appPaths.config, 'config.json');
const registriesDataPath = path.join(appPaths.data, 'registries');

// Mirrors defaultConfig in src/config/index.ts: used when the local config
// file does not exist yet.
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
