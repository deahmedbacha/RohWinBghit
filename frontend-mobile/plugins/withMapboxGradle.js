const { withSettingsGradle } = require("@expo/config-plugins");

/**
 * Custom Expo Config Plugin for Mapbox Gradle Configuration
 * Ensures Mapbox Maven repository is present in settings.gradle
 */

const MAPBOX_URL = "https://api.mapbox.com/downloads/v2/releases/maven";
const MAPBOX_TOKEN =
  "sk.eyJ1IjoibW9oMTMiLCJhIjoiY21tcXVlc3RuMTR5ZjJyczJmcHB3NW8xaiJ9.3KHT7u5uJAKbgA8HcyXqNg";

const withMapboxSettingsGradle = (config) => {
  return withSettingsGradle(config, (config) => {
    // Already injected — skip
    if (config.modResults.contents.includes(MAPBOX_URL)) {
      return config;
    }

    const mapboxMaven = `
        maven {
            url '${MAPBOX_URL}'
            authentication { basic(BasicAuthentication) }
            credentials {
                username = 'mapbox'
                password = '${MAPBOX_TOKEN}'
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
