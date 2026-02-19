module.exports = function (api) {
    api.cache(true);
    return {
        presets: [
            ['babel-preset-expo', {
                unstable_transformImportMeta: true,
            }],
        ],
        plugins: [
            'react-native-reanimated/plugin',
            ['transform-define', {
                'import.meta.env': 'process.env',
            }],
        ],
    };
};
