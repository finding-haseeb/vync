// GitHub redirects these to the files of the newest release, so every release
// must include both, named as in vync-desktop/electron-builder.json5.
const LATEST =
  "https://github.com/finding-haseeb/vync/releases/latest/download";

export const MAC_INSTALLER = `${LATEST}/Vync-Mac-Installer.dmg`;
export const WINDOWS_INSTALLER = `${LATEST}/Vync-Windows-Setup.exe`;
