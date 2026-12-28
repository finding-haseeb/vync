import { getUserProfile, getVideoComments } from "@/actions/user";
import { getPreviewVideo } from "@/actions/workspace";
import VideoPreview from "@/components/global/videos/preview";

import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import React from "react";

// AI generation runs as a server action on this page and needs the extra time.
export const maxDuration = 60

type Props = {
  params: Promise<{
    videoId: string;
  }>;
};

const VideoPage = async ({ params }: Props) => {
  const {videoId} = await params
  const query = new QueryClient();

  await query.prefetchQuery({
    queryKey: ["preview-video"],
    queryFn: () => getPreviewVideo(videoId),
  });
  await query.prefetchQuery({
    queryKey: ["user-profile"],
    queryFn: getUserProfile,
  });

  await query.prefetchQuery({
    queryKey: ["video-comments"],
    queryFn: () => getVideoComments(videoId),
  });

  return (
    <HydrationBoundary state={dehydrate(query)}>
      <div className="px-10">
        <VideoPreview videoId={videoId} />
      </div>
    </HydrationBoundary>
  );
};

export default VideoPage;
