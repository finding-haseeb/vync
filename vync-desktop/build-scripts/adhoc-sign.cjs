const { execFileSync } = require("node:child_process");
const path = require("node:path");

// Packaging changes the app after Electron was signed, and macOS reports a
// downloaded app with a broken signature as "damaged". An ad-hoc signature
// fixes that; users still have to allow the app once in Privacy & Security.
exports.default = async ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== "darwin") return;
  const app = path.join(appOutDir, `${packager.appInfo.productFilename}.app`);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], {
    stdio: "inherit",
  });
};
