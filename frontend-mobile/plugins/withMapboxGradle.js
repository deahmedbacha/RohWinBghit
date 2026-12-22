const { withSettingsGradle } = require("@expo/config-plugins");

/**
 * Custom Expo Config Plugin for Mapbox Gradle Configuration
 * Ensures Mapbox Maven repository is present in settings.gradle
 */

const MAPBOX_URL = "https://api.mapbox.com/downloads/v2/releases/maven";

// Resolved by Gradle at build time: the token itself is never written to disk
const MAPBOX_TOKEN =
  'providers.environmentVariable("MAPBOX_DOWNLOADS_TOKEN").orElse(providers.gradleProperty("MAPBOX_DOWNLOADS_TOKEN")).getOrElse("")';

const withMapboxSettingsGradle = (config) => {
  return withSettingsGradle(config, (config) => {
    // Already injected (e.g. by @rnmapbox prebuild) — skip
    if (config.modResults.contents.includes(MAPBOX_URL)) {
      return config;
    }

    // Mapbox no longer requires a download token for the v2 releases maven.
    // Inject credentials only when a token is provided; otherwise add the
    // repo unauthenticated instead of failing the build.
    const mapboxMaven = `
        maven {
            url '${MAPBOX_URL}'
            def mapboxToken = ${MAPBOX_TOKEN}
            if (mapboxToken) {
                authentication { basic(BasicAuthentication) }
                credentials {
                    username = 'mapbox'
                    password = mapboxToken
                }
            }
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
