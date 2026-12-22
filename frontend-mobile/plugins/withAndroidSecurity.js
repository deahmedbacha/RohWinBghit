const { withAndroidManifest, AndroidConfig } = require("@expo/config-plugins");

/**
 * Locks down the release manifest:
 *   - allowBackup=false: app data can't be copied off the phone (adb / cloud)
 *   - usesCleartextTraffic=false: HTTPS only
 *
 * Expo's debug manifest re-enables cleartext, so Metro keeps working in dev.
 */
module.exports = (config) =>
  withAndroidManifest(config, (config) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    application.$["android:allowBackup"] = "false";
    application.$["android:usesCleartextTraffic"] = "false";
    return config;
  });
