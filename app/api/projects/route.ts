import {NextResponse} from 'next/server';
import {listRecentStatuses} from '@/scripts/lib/project';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {projects: await listRecentStatuses(12)},
    {
      headers: {'cache-control': 'no-store'},
    },
  );
}
