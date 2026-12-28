type GitHubAsset = { name: string; browser_download_url: string };

export type DesktopRelease = { mac?: string; windows?: string };

// Installer links from the latest GitHub release. Empty until one is published.
export const getDesktopRelease = async (): Promise<DesktopRelease> => {
  try {
    const res = await fetch(
      "https://api.github.com/repos/finding-haseeb/vync/releases/latest",
      { next: { revalidate: 600 } },
    );
    if (!res.ok) return {};
    const { assets = [] } = (await res.json()) as { assets?: GitHubAsset[] };
    const link = (extension: string) =>
      assets.find((asset) => asset.name.endsWith(extension))
        ?.browser_download_url;
    return { mac: link(".dmg"), windows: link(".exe") };
  } catch (error) {
    console.error("Could not load the desktop release:", error);
    return {};
  }
};
