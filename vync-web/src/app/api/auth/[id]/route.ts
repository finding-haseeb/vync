import { client } from '@/lib/prisma'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  // Users can only load their own profile
  const { userId } = await auth()
  if (userId !== id) {
    return NextResponse.json({ status: 401, error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const userProfile = await client.user.findUnique({
      where: {
        clerkid: id,
      },
      include: {
        studio: true,
        subscription: {
          select: {
            plan: true,
          },
        },
      },
    })

    if (userProfile) {
      return NextResponse.json({
        status: 200,
        user: userProfile,
      })
    }

    const clerk = await clerkClient()

    const clerkUserInstance = await clerk.users.getUser(id)

    const createUser = await client.user.create({
      data: {
        clerkid: id,
        email: clerkUserInstance.emailAddresses[0].emailAddress,
        firstname: clerkUserInstance.firstName,
        lastname: clerkUserInstance.lastName,
        image: clerkUserInstance.imageUrl,

        studio: {
          create: {},
        },

        workspace: {
          create: {
            name: `${clerkUserInstance.firstName}'s Workspace`,
            type: 'PERSONAL',
          },
        },

        subscription: {
          create: {},
        },
      },

      include: {
        studio: true,
        subscription: {
          select: {
            plan: true,
          },
        },
      },
    })

    return NextResponse.json({
      status: 201,
      user: createUser,
    })
  } catch (error) {
    console.error('ERROR:', error)

    return NextResponse.json(
      {
        status: 500,
        error: 'Internal Server Error',
      },
      {
        status: 500,
      }
    )
  }
}