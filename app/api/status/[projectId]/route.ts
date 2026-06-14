import {NextResponse} from 'next/server';
import {readStatus} from '@/scripts/lib/project';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_: Request, {params}: {params: Promise<{projectId: string}>}) {
  const {projectId} = await params;

  try {
    return NextResponse.json(await readStatus(projectId), {
      headers: {'cache-control': 'no-store'},
    });
  } catch {
    return NextResponse.json({error: 'Project not found'}, {status: 404, headers: {'cache-control': 'no-store'}});
  }
}
