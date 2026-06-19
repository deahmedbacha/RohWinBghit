const { withSettingsGradle } = require("@expo/config-plugins");

/**
 * Custom Expo Config Plugin for Mapbox Gradle Configuration
 * Ensures Mapbox Maven repository is present in settings.gradle
 */

const MAPBOX_URL = "https://api.mapbox.com/downloads/v2/releases/maven";
const MAPBOX_TOKEN = process.env.MAPBOX_DOWNLOADS_TOKEN;

const withMapboxSettingsGradle = (config) => {
  return withSettingsGradle(config, (config) => {
    // Already injected (e.g. by @rnmapbox prebuild) — skip
    if (config.modResults.contents.includes(MAPBOX_URL)) {
      return config;
    }

    // Mapbox no longer requires a download token for the v2 releases maven.
    // Inject credentials only when a token is provided; otherwise add the
    // repo unauthenticated instead of failing the build.
    const auth = MAPBOX_TOKEN
      ? `
            authentication { basic(BasicAuthentication) }
            credentials {
                username = 'mapbox'
                password = '${MAPBOX_TOKEN}'
            }`
      : '';

    const mapboxMaven = `
        maven {
            url '${MAPBOX_URL}'${auth}
        }`;

    // Inject Mapbox repo inside the repositories block of dependencyResolutionManagement
    config.modResults.contents = config.modResults.contents.replace(
      /dependencyResolutionManagement\s*\{[\s\S]*?repositories\s*\{/,
      (match) => match + mapboxMaven
    );

    return config;
  });
};

module.exports = (config) => {
  config = withMapboxSettingsGradle(config);
  return config;
};
