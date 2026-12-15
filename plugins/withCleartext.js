/**
 * Локальный тест идёт по HTTP (API на ноутбуке в Wi-Fi), поэтому Android
 * должен разрешать cleartext-трафик. Для продакшена поставьте HTTPS.
 */
const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withCleartext(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:usesCleartextTraffic'] = 'true';
    }
    return config;
  });
};
