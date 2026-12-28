import { client } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

// Matches workspaces the given Clerk user owns or is a member of.
export const accessibleWorkspace = (clerkId: string) =>
  ({
    OR: [
      { User: { clerkid: clerkId } },
      { members: { some: { User: { clerkid: clerkId } } } },
    ],
  }) satisfies Prisma.WorkSpaceWhereInput;

export const canAccessWorkspace = async (
  clerkId: string,
  workspaceId: string,
) =>
  !!(await client.workSpace.findFirst({
    where: { id: workspaceId, ...accessibleWorkspace(clerkId) },
    select: { id: true },
  }));

// A video can be changed by whoever recorded it or by the workspace owner.
export const canEditVideo = async (clerkId: string, videoId: string) =>
  !!(await client.video.findFirst({
    where: {
      id: videoId,
      OR: [
        { User: { clerkid: clerkId } },
        { WorkSpace: { User: { clerkid: clerkId } } },
      ],
    },
    select: { id: true },
  }));
