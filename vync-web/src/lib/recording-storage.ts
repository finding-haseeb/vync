import { client } from "@/lib/prisma";

export const MAX_RECORDING_BYTES = 500 * 1024 * 1024;

const RECORDING_NAME = /^[0-9a-f-]{36}\.webm$/;

// The signed-in user and the workspace their recordings are saved in.
export const findRecorder = async (clerkId: string) => {
  const user = await client.user.findUnique({
    where: { clerkid: clerkId },
    select: {
      id: true,
      workspace: {
        where: { type: "PERSONAL" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { id: true },
      },
    },
  });
  const workspaceId = user?.workspace[0]?.id;
  return user && workspaceId ? { userId: user.id, workspaceId } : null;
};

// Recordings live at recordings/<user id>/<uuid>.webm, so nobody can write to
// or claim a file in another user's folder.
export const isOwnRecordingPath = (pathname: unknown, userId: string) => {
  const prefix = `recordings/${userId}/`;
  return (
    typeof pathname === "string" &&
    pathname.startsWith(prefix) &&
    RECORDING_NAME.test(pathname.slice(prefix.length))
  );
};

export const isBlobUrl = (source: string) => {
  try {
    return new URL(source).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
};
