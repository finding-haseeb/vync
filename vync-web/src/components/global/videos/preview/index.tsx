"use client";
import { getPreviewVideo, sendEmailForFirstView } from "@/actions/workspace";
import { useQueryData } from "@/hooks/useQueryData";
import { VideoProps } from "@/types/index.type";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import CopyLink from "../copy-link";
import RichLink from "../rich-link";
import { truncateString } from "@/lib/utils";
import { Download } from "lucide-react";
import { isBlobUrl } from "@/lib/blob-url";
import TabMenu from "../../tabs";
import AiTools from "../../ai-tools";
import VideoTranscript from "../../video-transcript";
import Activities from "../../activities";
import EditVideo from "../edit";

type Props = {
  videoId: string;
};

const VideoPreview = ({ videoId }: Props) => {
  // ==========================================
  // 1. ALL HOOKS GO HERE AT THE VERY TOP
  // ==========================================
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);

  const { data } = useQueryData(["preview-video"], () =>
    getPreviewVideo(videoId),
  );

  // Safely extract data so our hooks don't crash before data arrives
  const videoData = data as VideoProps | undefined;
  const video = videoData?.data;
  const status = videoData?.status;
  const author = videoData?.author;

  // Hook: Handle Hydration
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Hook: Handle unauthorized/bad status redirects
  useEffect(() => {
    if (status && status !== 200) {
      router.push("/");
    }
  }, [status, router]);

  // Hook: Handle first view notification safely
  useEffect(() => {
    if (video && video.views === 0) {
      const notifyFirstView = async () => await sendEmailForFirstView(videoId);
      notifyFirstView();

      return () => {
        notifyFirstView();
      };
    }
  }, [video?.views, videoId]); // safely depend on video?.views

  // ==========================================
  // 2. ALL EARLY RETURNS GO HERE AFTER HOOKS
  // ==========================================
  if (!isMounted) return null;

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center text-white text-xl">
        Loading video details...
      </div>
    );
  }

  if (status && status !== 200) {
    return null;
  }

  if (!video) {
    return (
      <div className="flex h-screen items-center justify-center text-white text-xl">
        Video not found.
      </div>
    );
  }

  // ==========================================
  // 3. RENDER CONTENT
  // ==========================================
  const daysAgo = Math.floor(
    (Date.now() - new Date(video.createdAt).getTime()) / (24 * 60 * 60 * 1000)
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 lg:py-10 overflow-y-auto gap-5">
      <div className="flex flex-col lg:col-span-2 gap-y-10">
        <div>
          <div className="flex gap-x-5 items-start justify-between">
            <h2 className="text-white text-4xl font-bold">{video.title}</h2>
            {author ? (
              <EditVideo
                videoId={videoId}
                title={video.title as string}
                description={video.description as string}
              />
            ) : (
              <></>
            )}
          </div>
          <span className="flex gap-x-3 mt-2">
            <p className="text-[#9D9D9D] capitalize">
              {video.User?.firstname} {video.User?.lastname}
            </p>
            <p className="text-[#707070]">
              {daysAgo === 0 ? "Today" : `${daysAgo}d ago`}
            </p>
          </span>
        </div>
        <video
          preload="metadata"
          className="w-full aspect-video opacity-50 rounded-xl"
          controls
        >
          <source src={video.source} />
        </video>
        <div className="flex flex-col text-2xl gap-y-4">
          <div className="flex gap-x-5 items-center justify-between">
            <p className="text-[#BDBDBD] text-semibold">Video Summary</p>
            {author ? (
              <EditVideo
                videoId={videoId}
                title={video.title as string}
                description={video.description as string}
              />
            ) : (
              <></>
            )}
          </div>
          <div className="text-[#c7c7c7] text-base leading-relaxed whitespace-pre-line bg-[#18181b]/60 border border-white/10 p-5 rounded-xl backdrop-blur-sm font-normal">
            {video.description || "No video summary provided for this recording."}
          </div>
        </div>
      </div>
      <div className="lg:col-span-1 flex flex-col gap-y-16">
        <div className="flex justify-end gap-x-3 items-center">
          <CopyLink
            variant="outline"
            className="rounded-full bg-transparent px-10"
            videoId={videoId}
          />
          <RichLink
            description={truncateString(video.description as string, 150)}
            id={videoId}
            source={video.source}
            title={video.title as string}
          />
          <a
            // Vercel Blob sends the file as a download when asked to
            href={isBlobUrl(video.source) ? `${video.source}?download=1` : video.source}
            download
            aria-label="Download video"
            title="Download video"
            className="text-zinc-400 transition-colors hover:text-white"
          >
            <Download />
          </a>
        </div>
        <div>
          <TabMenu
            defaultValue="Ai tools"
            triggers={["Ai tools", "Transcript", "Activity"]}
          >
            <AiTools
              videoId={videoId}
              trial={video.User?.trial!}
              plan={video.User?.subscription?.plan!}
            />
            <VideoTranscript transcript={video.summery!} />
            <Activities
              author={video.User?.firstname as string}
              videoId={videoId}
            />
          </TabMenu>
        </div>
      </div>
    </div>
  );
};

export default VideoPreview;