import {
  findRecorder,
  isOwnRecordingPath,
  MAX_RECORDING_BYTES,
} from "@/lib/recording-storage";
import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextRequest, NextResponse } from "next/server";

// Gives the desktop app a short-lived token to upload one recording straight
// to Vercel Blob. The file never passes through this server.
export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth();
  if (!clerkId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const recorder = await findRecorder(clerkId);
  if (!recorder) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as HandleUploadBody;
    if (
      body.type !== "blob.generate-client-token" ||
      !isOwnRecordingPath(body.payload?.pathname, recorder.userId)
    ) {
      return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
    }

    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ["video/webm"],
        maximumSizeInBytes: MAX_RECORDING_BYTES,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("🔴 Could not start the upload:", error);
    return NextResponse.json(
      { error: "Could not start the upload" },
      { status: 500 },
    );
  }
}
