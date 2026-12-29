export const isBlobUrl = (source: string) => {
  try {
    return new URL(source).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
};
