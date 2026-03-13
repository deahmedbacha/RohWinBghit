const { withProjectBuildGradle, withSettingsGradle } = require("@expo/config-plugins");

/**
 * Custom Expo Config Plugin for Mapbox Gradle Configuration
 * Fixes Jitpack timeouts and ensures proper Maven repository ordering.
 */

const MAPBOX_MAVEN_REPO = `
        maven {
            url 'https://api.mapbox.com/downloads/v2/releases/maven'
            authentication { basic(BasicAuthentication) }
            credentials {
                username = 'mapbox'
                password = 'sk.eyJ1IjoiYmVsYm9ybWFiZW5kaW5lIiwiYSI6ImNtYjg1Z3Q4bDA5M24yanM4YzZmd2Z3ZzUifQ.VoIBGQHxXnfvVhEFGMH7Kw'
            }
            content {
                includeGroup "com.mapbox.maps"
                includeGroup "com.mapbox.plugin"
                includeGroup "com.mapbox.common"
                includeGroup "com.mapbox.base"
                includeGroup "com.mapbox.navigation"
            }
        }
`;

const JITPACK_EXCLUDE = `
        maven { 
            url 'https://www.jitpack.io' 
            content {
                excludeGroupByRegex("com\\\\.mapbox.*")
            }
        }
`;

const withMapboxSettingsGradle = (config) => {
  return withSettingsGradle(config, (config) => {
    if (config.modResults.contents.includes("MAPBOX_PLUGIN_INJECTED")) {
      return config;
    }

    const injection = `
// MAPBOX_PLUGIN_INJECTED
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.PREFER_SETTINGS)
    repositories {
        google()
        mavenCentral()
${MAPBOX_MAVEN_REPO}
${JITPACK_EXCLUDE}
    }
}
`;
    // Inject at the top or after existing pluginManagement
    if (config.modResults.contents.includes("dependencyResolutionManagement")) {
        // Replace existing if found to avoid conflicts
        config.modResults.contents = config.modResults.contents.replace(/dependencyResolutionManagement\s*\{[\s\S]*?\}/, injection);
    } else {
        config.modResults.contents = injection + config.modResults.contents;
    }

    return config;
  });
};

const withMapboxProjectBuildGradle = (config) => {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.contents.includes("MAPBOX_PLUGIN_INJECTED")) {
      return config;
    }

    const mavenRepoInjection = `
        // MAPBOX_PLUGIN_INJECTED
${MAPBOX_MAVEN_REPO}
`;

    // Add to allprojects repositories
    const allProjectsRegex = /allprojects\s*\{\s*repositories\s*\{/;
    if (allProjectsRegex.test(config.modResults.contents)) {
        config.modResults.contents = config.modResults.contents.replace(
            allProjectsRegex,
            `allprojects {
    repositories {
${mavenRepoInjection}`
        );
    }

    return config;
  });
};

module.exports = (config) => {
  config = withMapboxSettingsGradle(config);
  config = withMapboxProjectBuildGradle(config);
  return config;
};
