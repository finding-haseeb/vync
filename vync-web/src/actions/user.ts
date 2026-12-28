"use server";

import { client } from "@/lib/prisma";
import { currentUser } from "@clerk/nextjs/server";
import { canAccessWorkspace } from "@/lib/access";
import { sendEmail } from "@/lib/mailer";
import Stripe from "stripe";

// Comments are visible to anyone with the video link, so no email or Clerk id.
const publicUser = {
  select: { id: true, firstname: true, lastname: true, image: true },
} as const;

export const onAuthenticateUser = async () => {
  try {
    const user = await currentUser();
    if (!user) {
      return { status: 403 };
    }

    const userExist = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      include: {
        workspace: {
          where: {
            User: {
              clerkid: user.id,
            },
          },
        },
      },
    });
    if (userExist) {
      return { status: 200, user: userExist };
    }

    const newUser = await client.user.create({
      data: {
        clerkid: user.id,
        email: user.emailAddresses[0].emailAddress,
        firstname: user.firstName,
        lastname: user.lastName,
        image: user.imageUrl,
        studio: {
          create: {},
        },
        subscription: {
          create: {},
        },
        workspace: {
          create: {
            name: `${user.firstName}'s Workspace`,
            type: "PERSONAL",
          },
        },
      },
      include: {
        workspace: {
          where: {
            User: {
              clerkid: user.id,
            },
          },
        },
        subscription: {
          select: {
            plan: true,
          },
        },
      },
    });
    if (newUser) {
      return { status: 201, user: newUser };
    }
    return { status: 400 };
  } catch (error) {
    console.log("🔴 ERROR", error);
    return { status: 500 };
  }
};

export const getNotifications = async () => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const notifications = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        notification: {
          orderBy: {
            createdAt: "desc",
          },
        },
        _count: {
          select: {
            notification: true,
          },
        },
      },
    });

    if (notifications && notifications.notification.length > 0)
      return { status: 200, data: notifications };
    return { status: 404, data: [] };
  } catch (error) {
    return { status: 400, data: [] };
  }
};

export const searchUsers = async (query: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };

    const users = await client.user.findMany({
      where: {
        OR: [
          { firstname: { contains: query } },
          { email: { contains: query } },
          { lastname: { contains: query } },
        ],
        NOT: [{ clerkid: user.id }],
      },
      select: {
        id: true,
        subscription: {
          select: {
            plan: true,
          },
        },
        firstname: true,
        lastname: true,
        image: true,
        email: true,
      },
    });

    if (users && users.length > 0) {
      return { status: 200, data: users };
    }

    return { status: 404, data: undefined };
  } catch (error) {
    return { status: 500, data: undefined };
  }
};

export const getPaymentInfo = async () => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };

    const payment = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        subscription: {
          select: { plan: true },
        },
      },
    });
    if (payment) {
      return { status: 200, data: payment };
    }
  } catch (error) {
    return { status: 400 };
  }
};

export const enableFirstView = async (state: boolean) => {
  try {
    const user = await currentUser();

    if (!user) return { status: 404 };

    const view = await client.user.update({
      where: {
        clerkid: user.id,
      },
      data: {
        firstView: state,
      },
    });

    if (view) {
      return { status: 200, data: "Setting updated" };
    }
  } catch (error) {
    return { status: 400 };
  }
};

export const getFirstView = async () => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const userData = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        firstView: true,
      },
    });
    if (userData) {
      return { status: 200, data: userData.firstView };
    }
    return { status: 400, data: false };
  } catch (error) {
    return { status: 400 };
  }
};

export const createCommentAndReply = async (
  comment: string,
  videoId: string,
  commentId?: string | undefined,
) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 403, data: "Please sign in to comment" };
    const author = await client.user.findUnique({
      where: { clerkid: user.id },
      select: { id: true },
    });
    if (!author) return { status: 404, data: "User not found" };
    const userId = author.id;

    if (commentId) {
      const reply = await client.comment.update({
        where: {
          id: commentId,
        },
        data: {
          reply: {
            create: {
              comment,
              userId,
              videoId,
            },
          },
        },
      });
      if (reply) {
        return { status: 200, data: "Reply posted" };
      }
    }

    const newComment = await client.video.update({
      where: {
        id: videoId,
      },
      data: {
        Comment: {
          create: {
            comment,
            userId,
          },
        },
      },
    });
    if (newComment) return { status: 200, data: "New comment added" };
  } catch (error) {
    return { status: 400 };
  }
};

export const getUserProfile = async () => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const profileIdAndImage = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        image: true,
        id: true,
      },
    });

    if (profileIdAndImage) return { status: 200, data: profileIdAndImage };
    return { status: 404 };
  } catch (error) {
    return { status: 400 };
  }
};

export const getVideoComments = async (Id: string) => {
  try {
    const comments = await client.comment.findMany({
      where: {
        OR: [{ videoId: Id }, { commentId: Id }],
        commentId: null,
      },
      include: {
        reply: {
          include: {
            User: publicUser,
          },
        },
        User: publicUser,
      },
    });

    return { status: 200, data: comments };
  } catch (error) {
    return { status: 400 };
  }
};

export const inviteMembers = async (
  workspaceId: string,
  recieverId: string,
  email: string,
) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    if (!(await canAccessWorkspace(user.id, workspaceId))) {
      return { status: 403, data: "You don't have access to this workspace" };
    }
    const senderInfo = await client.user.findUnique({
      where: {
        clerkid: user.id,
      },
      select: {
        id: true,
        firstname: true,
        lastname: true,
      },
    });
    if (senderInfo?.id) {
      const workspace = await client.workSpace.findUnique({
        where: {
          id: workspaceId,
        },
        select: {
          name: true,
        },
      });
      if (workspace) {
        const recieverUser = await client.user.findUnique({
          where: {
            id: recieverId,
          },
          select: {
            firstname: true,
            lastname: true,
            email: true,
          },
        });
        if (!recieverUser) return { status: 404, data: "recipient not found" };

        const invitation = await client.invite.create({
          data: {
            senderId: senderInfo.id,
            recieverId,
            workSpaceId: workspaceId,
            content: `You are invited to join ${workspace.name} Workspace, click accept to confirm`,
          },
          select: {
            id: true,
          },
        });

        const senderName = senderInfo.lastname
          ? `${senderInfo.firstname} ${senderInfo.lastname}`
          : senderInfo.firstname;
        const receiverName =
          [recieverUser?.firstname, recieverUser?.lastname]
            .filter(Boolean)
            .join(" ") || "a user";

        await client.user.update({
          where: {
            clerkid: user.id,
          },
          data: {
            notification: {
              create: {
                content: `${senderName} invited ${receiverName} into ${workspace.name}`,
              },
            },
          },
        });

        await client.user.update({
          where: {
            id: recieverId,
          },
          data: {
            notification: {
              create: {
                content: `${senderName} invited you to ${workspace.name}`,
                link: `${process.env.NEXT_PUBLIC_HOST_URL}/invite/${invitation.id}`,
              },
            },
          },
        });

        if (invitation) {
          const emailed = await sendEmail(
            recieverUser.email,
            "You got an invitation",
            `You are invited to join ${workspace.name} Workspace, click accept to confirm`,
            `<a href="${process.env.NEXT_PUBLIC_HOST_URL}/invite/${invitation.id}" style="background-color: #000; color: #fff; padding: 5px 10px; border-radius: 10px;">Accept Invite</a>`,
          );
          if (!emailed) {
            return { status: 200, data: "Invited in the app, but the email was not sent" };
          }
          return { status: 200, data: "Invite sent" };
        }
        return { status: 400, data: "invitation failed" };
      }
      return { status: 404, data: "workspace not found" };
    }
    return { status: 404, data: "recipient not found" };
  } catch (error) {
    console.log(error);
    return { status: 400, data: "Oops! something went wrong" };
  }
};

export const acceptInvite = async (inviteId: string) => {
  try {
    const user = await currentUser();
    if (!user)
      return {
        status: 404,
      };
    const invitation = await client.invite.findUnique({
      where: {
        id: inviteId,
      },
      select: {
        workSpaceId: true,
        reciever: {
          select: {
            id: true,
            clerkid: true,
          },
        },
      },
    });

    if (!invitation?.reciever) return { status: 404 };
    if (user.id !== invitation.reciever.clerkid) return { status: 401 };

    const memberExists = await client.member.findFirst({
      where: {
        userId: invitation.reciever.id,
        workSpaceId: invitation.workSpaceId,
      },
    });

    const inviteUpdate = client.invite.update({
      where: {
        id: inviteId,
      },
      data: {
        accepted: true,
      },
    });

    let membersTransaction;

    if (!memberExists) {
      if (!invitation.workSpaceId) return { status: 400 };

      membersTransaction = await client.$transaction([
        inviteUpdate,
        client.user.update({
          where: {
            clerkid: user.id,
          },
          data: {
            members: {
              create: {
                workSpaceId: invitation.workSpaceId,
              },
            },
          },
        }),
      ]);
    } else {
      membersTransaction = await client.$transaction([inviteUpdate]);
    }

    if (membersTransaction) {
      return { status: 200 };
    }
    return { status: 400 };
  } catch (error) {
    return { status: 400 };
  }
};

export const completeSubscription = async (sessionId: string) => {
  try {
    const user = await currentUser();
    if (!user) return { status: 404 };
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) return { status: 503 };

    const session = await new Stripe(secretKey).checkout.sessions.retrieve(
      sessionId,
    );
    // The session must be paid and must belong to the signed-in user.
    if (
      session.payment_status !== "paid" ||
      session.client_reference_id !== user.id
    ) {
      return { status: 400 };
    }

    await client.user.update({
      where: { clerkid: user.id },
      data: {
        subscription: {
          update: { customerId: session.customer as string, plan: "PRO" },
        },
      },
    });
    return { status: 200 };
  } catch (error) {
    console.error("Completing subscription failed:", error);
    return { status: 400 };
  }
};
