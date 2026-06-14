import {NextResponse} from 'next/server';
import {deleteProject} from '@/scripts/lib/project';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(_: Request, {params}: {params: Promise<{projectId: string}>}) {
  const {projectId} = await params;

  try {
    await deleteProject(projectId);
    return NextResponse.json({ok: true}, {headers: {'cache-control': 'no-store'}});
  } catch (error) {
    return NextResponse.json(
      {error: error instanceof Error ? error.message : 'Could not delete project.'},
      {status: 400, headers: {'cache-control': 'no-store'}},
    );
  }
}
