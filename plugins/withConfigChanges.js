// MainActivity maneja sola los cambios de tamaño de pantalla (igual que la
// plantilla de React Native). Sin "smallestScreenSize", en tablets Android
// recreaba la actividad al cerrarse el diálogo de permiso de ubicación con la
// cámara abierta: el app se reiniciaba y la foto se perdía (18-dic-2026).
const { withAndroidManifest } = require("expo/config-plugins");

const NECESARIOS = ["keyboard", "keyboardHidden", "orientation", "screenLayout", "screenSize", "smallestScreenSize", "uiMode"];

module.exports = function withConfigChanges(config) {
  return withAndroidManifest(config, (config) => {
    const app = config.modResults.manifest.application?.[0];
    const main = app?.activity?.find((a) => a.$["android:name"] === ".MainActivity");
    if (main) {
      const actuales = (main.$["android:configChanges"] ?? "").split("|").filter(Boolean);
      main.$["android:configChanges"] = [...new Set([...actuales, ...NECESARIOS])].join("|");
    }
    return config;
  });
};
