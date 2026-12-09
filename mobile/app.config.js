const { mkdir, writeFile } = require("node:fs/promises");
const { isIPv4 } = require("node:net");
const { join } = require("node:path");
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

function getDemoHost(apiUrl) {
  const url = URL.parse(apiUrl);
  const host = url?.hostname ?? "";
  const [first, second] = host.split(".").map(Number);
  const privateAddress = first === 10 || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168);
  if (!url || url.protocol !== "http:" || !isIPv4(host) || !privateAddress
      || url.origin !== url.href.replace(/\/$/, "")) {
    throw new Error("Set EXPO_PUBLIC_API_URL to http://<private LAN IPv4>:3000 for the Android preview");
  }
  return host;
}

function withDemoNetwork(config, host) {
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$["android:networkSecurityConfig"] = "@xml/warrantyhub_demo_network";
    return mod;
  });

  return withDangerousMod(config, ["android", async (mod) => {
    const directory = join(mod.modRequest.platformProjectRoot, "app", "src", "main", "res", "xml");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "warrantyhub_demo_network.xml"), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">${host}</domain>
  </domain-config>
</network-security-config>
`);
    return mod;
  }]);
}

module.exports = ({ config }) => {
  const organization = process.env.SENTRY_ORG;
  const project = process.env.SENTRY_PROJECT;
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  const easPreview = process.env.EAS_BUILD_PROFILE === "preview";
  const preview = easPreview || process.env.EXPO_PUBLIC_APP_ENV === "preview";

  if (easPreview) {
    for (const name of ["EXPO_PUBLIC_API_URL", "EXPO_PUBLIC_SENTRY_DSN", "SENTRY_ORG", "SENTRY_PROJECT", "SENTRY_AUTH_TOKEN"]) {
      if (!process.env[name]?.trim()) throw new Error(`Set ${name} in the EAS preview environment`);
    }
  }

  if (organization && project) {
    config = {
      ...config,
      plugins: [
        ...config.plugins,
        ["@sentry/react-native/expo", { organization, project }],
      ],
    };
  }

  return preview && apiUrl ? withDemoNetwork(config, getDemoHost(apiUrl)) : config;
};
