import { client } from "@/lib/prisma";
import { findRecorder, isOwnRecordingPath } from "@/lib/recording-storage";
import { auth } from "@clerk/nextjs/server";
import { BlobNotFoundError, head } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";

// Adds an uploaded recording to the signed-in user's library.
export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth();
  if (!clerkId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const recorder = await findRecorder(clerkId);
  if (!recorder) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const pathname = body?.pathname;
  if (!isOwnRecordingPath(pathname, recorder.userId)) {
    return NextResponse.json({ error: "Invalid recording" }, { status: 400 });
  }

  try {
    // Take the address from storage, never from the request
    const { url } = await head(pathname);

    // The app retries after a lost response, so saving twice must be harmless
    const video = await client.video.upsert({
      where: { source: url },
      update: {},
      create: {
        source: url,
        processing: false,
        userId: recorder.userId,
        workSpaceId: recorder.workspaceId,
      },
      select: { id: true },
    });
    return NextResponse.json({ status: 200, id: video.id });
  } catch (error) {
    if (error instanceof BlobNotFoundError) {
      return NextResponse.json({ error: "Upload not found" }, { status: 404 });
    }
    console.error("🔴 Could not save the recording:", error);
    return NextResponse.json(
      { error: "Could not save the recording" },
      { status: 500 },
    );
  }
}
