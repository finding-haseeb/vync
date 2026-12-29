"use server";

import { client } from "@/lib/prisma";
import { currentUser } from "@clerk/nextjs/server";
import {
  accessibleWorkspace,
  canAccessWorkspace,
  canEditVideo,
} from "@/lib/access";
import { analyzeVideo } from "@/lib/gemini";
import { sendEmail } from "@/lib/mailer";
// import { createClient, OAuthStrategy } from '@wix/sdk'
// import { items } from '@wix/data'
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";
import { del } from "@vercel/blob";
import { isBlobUrl } from "@/lib/recording-storage";

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const verifyAccessToWorkspace = async (workspaceId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403 };

    const isUserInWorkspace = await client.workSpace.findUnique({
      where: {
        id: workspaceId,
        OR: [
          {
            User: {
              clerkid: user.id,
            },
          },
          {
            members: {
              some: {
                User: {
                  clerkid: user.id,
                },
              },
            },
          },
        ],
      },
    });
    if (!isUserInWorkspace) return { status: 403, data: { workspace: null } };
    return {
      status: 200,
      data: { workspace: isUserInWorkspace },
    };
  } catch (error) {
    return {
      status: 403,
      data: { workspace: null },
    };
  }
};

export const getWorkspaceFolders = async (workSpaceId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: [] };
    const isFolders = await client.folder.findMany({
      where: {
        workSpaceId,
        WorkSpace: accessibleWorkspace(user.id),
      },
      include: {
        _count: {
          select: {
            videos: true,
          },
        },
      },
    });
    if (isFolders && isFolders.length > 0) {
      return { status: 200, data: isFolders };
    }
    return { status: 404, data: [] };
  } catch (error) {
    return { status: 403, data: [] };
  }
};

export const getAllUserVideos = async (workSpaceId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const videos = await client.video.findMany({
      where: {
        OR: [{ workSpaceId }, { folderId: workSpaceId }],
        WorkSpace: accessibleWorkspace(user.id),
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
        source: true,
        processing: true,
        Folder: {
          select: {
            id: true,
            name: true,
          },
        },
        User: {
          select: {
            firstname: true,
            lastname: true,
            image: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (videos && videos.length > 0) {
      return { status: 200, data: videos };
    }

    return { status: 404 };
  } catch (error) {
    return { status: 400 };
  }
};

export const getWorkSpaces = async () => {
  try {
    const user = await currentUser();

    if (!user) return { status: 404 };

    const workspaces = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        subscription: {
          select: {
            plan: true,
          },
        },
        workspace: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        members: {
          select: {
            WorkSpace: {
              select: {
                id: true,
                name: true,
                type: true,
              },
            },
          },
        },
      },
    });

    if (workspaces) {
      return { status: 200, data: workspaces };
    }
  } catch (error) {
    return { status: 400 };
  }
};

export const createWorkspace = async (name: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const authorized = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        subscription: {
          select: {
            plan: true,
          },
        },
      },
    });

    if (authorized?.subscription?.plan === "PRO") {
      const workspace = await client.user.update({
        where: {
          clerkid: user.id,
        },
        data: {
          workspace: {
            create: {
              name,
              type: "PUBLIC",
            },
          },
        },
      });
      if (workspace) {
        return { status: 201, data: "Workspace Created" };
      }
    }
    return {
      status: 401,
      data: "You are not authorized to create a workspace.",
    };
  } catch (error) {
    return { status: 400 };
  }
};

export const renameFolders = async (folderId: string, name: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Unauthorized" };
    const folder = await client.folder.update({
      where: {
        id: folderId,
        WorkSpace: accessibleWorkspace(user.id),
      },
      data: {
        name,
      },
    });
    if (folder) {
      return { status: 200, data: "Folder Renamed" };
    }
    return { status: 400, data: "Folder does not exist" };
  } catch (error) {
    return { status: 500, data: "Opps! something went wrong" };
  }
};

export const createFolder = async (workspaceId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, message: "Unauthorized" };
    const isNewFolder = await client.workSpace.update({
      where: {
        id: workspaceId,
        ...accessibleWorkspace(user.id),
      },
      data: {
        folders: {
          create: { name: "Untitled" },
        },
      },
    });
    if (isNewFolder) {
      return { status: 200, message: "New Folder Created" };
    }
  } catch (error) {
    return { status: 500, message: "Oppse something went wrong" };
  }
};

export const getFolderInfo = async (folderId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: null };
    const folder = await client.folder.findUnique({
      where: {
        id: folderId,
        WorkSpace: accessibleWorkspace(user.id),
      },
      select: {
        name: true,
        _count: {
          select: {
            videos: true,
          },
        },
      },
    });
    if (folder)
      return {
        status: 200,
        data: folder,
      };
    return {
      status: 400,
      data: null,
    };
  } catch (error) {
    return {
      status: 500,
      data: null,
    };
  }
};

export const moveVideoLocation = async (
  videoId: string,
  workSpaceId: string,
  folderId: string,
) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Unauthorized" };
    if (
      !(await canEditVideo(user.id, videoId)) ||
      !(await canAccessWorkspace(user.id, workSpaceId))
    ) {
      return { status: 403, data: "You don't have permission to move this video" };
    }
    if (folderId) {
      const folder = await client.folder.findFirst({
        where: { id: folderId, workSpaceId },
        select: { id: true },
      });
      if (!folder) return { status: 404, data: "workspace/folder not found" };
    }
    const location = await client.video.update({
      where: {
        id: videoId,
      },
      data: {
        folderId: folderId || null,
        workSpaceId,
      },
    });
    if (location) return { status: 200, data: "folder changed successfully" };
    return { status: 404, data: "workspace/folder not found" };
  } catch (error) {
    return { status: 500, data: "Oops! something went wrong" };
  }
};

export const getPreviewVideo = async (videoId: string) => {
  try {
    // Anyone with the link can watch, so signing in is optional here.
    const user = await currentUser();
    const video = await client.video.findUnique({
      where: {
        id: videoId,
      },
      select: {
        title: true,
        createdAt: true,
        source: true,
        description: true,
        processing: true,
        views: true,
        summery: true,
        User: {
          select: {
            firstname: true,
            lastname: true,
            image: true,
            clerkid: true,
            trial: true,
            subscription: {
              select: {
                plan: true,
              },
            },
          },
        },
      },
    });
    if (video) {
      // Keep the owner's Clerk id on the server.
      const { clerkid, ...owner } = video.User ?? { clerkid: null };
      return {
        status: 200,
        data: { ...video, User: video.User ? owner : null },
        author: !!user && user.id === clerkid,
      };
    }

    return { status: 404 };
  } catch (error) {
    return { status: 400 };
  }
};

export const sendEmailForFirstView = async (videoId: string) => {
  try {
    const user = await currentUser();
    const video = await client.video.findUnique({
      where: { id: videoId },
      select: {
        title: true,
        User: {
          select: { id: true, clerkid: true, email: true, firstView: true },
        },
      },
    });
    const owner = video?.User;
    if (!owner || owner.clerkid === user?.id) return;

    // Only the request that moves views from 0 to 1 sends the notification.
    const firstView = await client.video.updateMany({
      where: { id: videoId, views: 0 },
      data: { views: 1 },
    });
    if (firstView.count === 0 || !owner.firstView) return;

    const content = `Your video ${video.title} just got its first viewer`;
    await client.notification.create({ data: { userId: owner.id, content } });
    await sendEmail(owner.email, "You got a viewer", content);
  } catch (error) {
    console.log(error);
  }
};

export const editVideoInfo = async (
  videoId: string,
  title: string,
  description: string,
) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Unauthorized" };
    if (!(await canEditVideo(user.id, videoId))) {
      return { status: 403, data: "You don't have permission to edit this video" };
    }
    const video = await client.video.update({
      where: { id: videoId },
      data: {
        title,
        description,
      },
    });
    if (video) return { status: 200, data: "Video successfully updated" };
    return { status: 404, data: "Video not found" };
  } catch (error) {
    return { status: 400 };
  }
};

// export const getWixContent = async () => {
//   try {
//     const myWixClient = createClient({
//       modules: { items },
//       auth: OAuthStrategy({
//         clientId: process.env.WIX_OAUTH_KEY as string,
//       }),
//     })

//     const videos = await myWixClient.items
//       .queryDataItems({
//         dataCollectionId: 'vync-videos',
//       })
//       .find()

//     const videoIds = videos.items.map((v) => v.data?.title)

//     const video = await client.video.findMany({
//       where: {
//         id: {
//           in: videoIds,
//         },
//       },
//       select: {
//         id: true,
//         createdAt: true,
//         title: true,
//         source: true,
//         processing: true,
//         workSpaceId: true,
//         User: {
//           select: {
//             firstname: true,
//             lastname: true,
//             image: true,
//           },
//         },
//         Folder: {
//           select: {
//             id: true,
//             name: true,
//           },
//         },
//       },
//     })

//     if (video && video.length > 0) {
//       return { status: 200, data: video }
//     }
//     return { status: 404 }
//   } catch (error) {
//     console.log(error)
//     return { status: 400 }
//   }
// }

export const deleteVideo = async (videoId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Unauthorized" };

    // Get the video with its source URL
    const video = await client.video.findUnique({
      where: {
        id: videoId,
      },
      select: {
        source: true,
        User: {
          select: {
            clerkid: true,
          },
        },
      },
    });

    if (!video) {
      return { status: 404, data: "Video not found" };
    }

    if (video.User?.clerkid !== user.id) {
      return {
        status: 403,
        data: "You don't have permission to delete this video",
      };
    }

    if (isBlobUrl(video.source)) {
      try {
        await del(video.source);
      } catch (blobError) {
        // Same as Cloudinary below: the library entry is removed either way
        console.error("❌ Error deleting from Vercel Blob:", blobError);
      }
    } else if (video.source) {
      // Delete from Cloudinary
      try {
        console.log(
          "🔍 Attempting to delete from Cloudinary. URL:",
          video.source,
        );

        // Extract public ID from Cloudinary URL
        // URL format: https://res.cloudinary.com/{cloud_name}/video/upload/v{version}/{folder}/{public_id}.{ext}
        let publicId: string | null = null;

        try {
          const url = new URL(video.source);
          const pathname = url.pathname;

          // Extract everything after /video/upload/
          const uploadMatch = pathname.match(/\/video\/upload\/(.+)$/);
          if (uploadMatch) {
            let idPath = uploadMatch[1];

            // Remove query parameters if any
            idPath = idPath.split("?")[0];

            // Skip version number if present (e.g., v1782387115/)
            idPath = idPath.replace(/^v\d+\//, "");

            // Remove ONLY the last extension (handle double extensions like .webm.webm)
            // Keep everything including nested extensions, remove only the last one
            publicId = idPath.replace(/\.[^.]+$/, "");

            console.log("📝 Extracted public ID:", publicId);
          }
        } catch (e) {
          console.log("⚠️ URL parsing failed:", e);
        }

        if (publicId) {
          console.log(
            "🗑️ Deleting video from Cloudinary with public ID:",
            publicId,
          );

          // Delete from Cloudinary
          const result = await cloudinary.api.delete_resources([publicId], {
            resource_type: "video",
          });

          console.log("✅ Cloudinary deletion result:", result);

          if (result.deleted[publicId] === "deleted") {
            console.log("✨ Video successfully deleted from Cloudinary!");
          } else {
            console.warn(
              "⚠️ Video not found in Cloudinary (may have been deleted already)",
            );
          }
        } else {
          console.warn(
            "⚠️ Could not extract public ID from URL:",
            video.source,
          );
        }
      } catch (cloudinaryError) {
        console.error("❌ Error deleting from Cloudinary:", cloudinaryError);
        // Continue with database deletion even if Cloudinary deletion fails
      }
    }

    // Delete from database
    await client.video.delete({
      where: {
        id: videoId,
      },
    });

    return {
      status: 200,
      data: "Video deleted successfully from database and Cloudinary",
    };
  } catch (error) {
    console.error("Delete video error:", error);
    return { status: 500, data: "Failed to delete video" };
  }
};

export const howToPost = async () => {
  try {
    const response = await axios.get(process.env.CLOUD_WAYS_POST as string);
    if (response.data) {
      return {
        title: response.data[0].title.rendered,
        content: response.data[0].content.rendered,
      };
    }
  } catch (error) {
    return { status: 400 };
  }
};
export const generateAiVideoSummary = async (videoId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Unauthorized" };
    if (!(await canEditVideo(user.id, videoId))) {
      return { status: 403, data: "Only the video owner can generate AI content" };
    }

    const video = await client.video.findUnique({
      where: { id: videoId },
      select: { source: true, processing: true },
    });
    if (!video) return { status: 404, data: "Video not found" };
    if (video.processing) {
      return { status: 409, data: "Video is still processing, try again soon" };
    }

    const analysis = await analyzeVideo(video.source);
    await client.video.update({
      where: { id: videoId },
      data: {
        title: analysis.title,
        description: analysis.description,
        summery: JSON.stringify(analysis.transcript),
      },
    });

    return { status: 200, data: "AI content generated" };
  } catch (error) {
    console.error("Error generating AI video summary:", error);
    return { status: 500, data: "Could not analyze this video. Please try again." };
  }
};
