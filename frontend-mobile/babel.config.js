/** Console output may contain personal data: none of it in released apps. */
function removeConsolePlugin() {
    try {
        return [require.resolve('babel-plugin-transform-remove-console')];
    } catch {
        console.warn('babel-plugin-transform-remove-console is missing: run npm install before a release build.');
        return [];
    }
}

module.exports = function (api) {
    // Metro tells babel whether this is a development bundle. Reading it also
    // makes babel cache both variants separately.
    const isDev = api.caller((caller) => caller?.isDev ?? process.env.NODE_ENV !== 'production');

    return {
        presets: [
            ['babel-preset-expo', {
                unstable_transformImportMeta: true,
            }],
        ],
        plugins: [
            ...(isDev ? [] : removeConsolePlugin()),
            ['transform-define', {
                'import.meta.env': 'process.env',
            }],
            // Reanimated has to stay last
            'react-native-reanimated/plugin',
        ],
    };
};
