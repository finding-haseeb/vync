import { client } from '@/lib/prisma'
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ status: 401, message: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params

  // Users can only change their own studio settings
  const owner = await client.user.findFirst({
    where: { id, clerkid: userId },
    select: { id: true },
  })
  if (!owner) {
    return NextResponse.json({ status: 403, message: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()

  const studio = await client.user.update({
    where: {
      id,
    },
    data: {
      studio: {
        update: {
          screen: body.screen,
          mic: body.audio,
          preset: body.preset,
        },
      },
    },
  })

  if (studio)
    return NextResponse.json({ status: 200, message: 'Studio updated!' })

  return NextResponse.json({
    status: '400',
    message: 'Oops! something went wrong',
  })
}
