import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {NextResponse} from 'next/server';
import {getProjectDir} from '@/scripts/lib/project';

export const runtime = 'nodejs';

export async function GET(_: Request, {params}: {params: Promise<{projectId: string}>}) {
  const {projectId} = await params;
  const filePath = path.join(getProjectDir(projectId), 'final.mp4');

  try {
    await stat(filePath);
  } catch {
    return NextResponse.json({error: 'Final MP4 not found'}, {status: 404});
  }

  const stream = createReadStream(filePath);
  return new Response(stream as unknown as BodyInit, {
    headers: {
      'content-type': 'video/mp4',
      'content-disposition': `attachment; filename="${projectId}.mp4"`,
    },
  });
}
