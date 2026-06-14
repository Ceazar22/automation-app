import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {NextResponse} from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const generatedRoot = path.join(process.cwd(), 'public', 'generated');

const contentTypeFor = (filePath: string) => {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === '.mp3') return 'audio/mpeg';
  if (extension === '.mp4') return 'video/mp4';
  if (extension === '.json') return 'application/json; charset=utf-8';
  if (extension === '.srt') return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
};

export async function GET(_: Request, {params}: {params: Promise<{path: string[]}>}) {
  const {path: fileParts} = await params;
  const filePath = path.join(generatedRoot, ...fileParts);
  const relative = path.relative(generatedRoot, filePath);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return NextResponse.json({error: 'Invalid generated file path'}, {status: 400});
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return NextResponse.json({error: 'Generated file not found'}, {status: 404});
    }

    const file = await readFile(filePath);
    return new NextResponse(file, {
      headers: {
        'cache-control': 'no-store',
        'content-length': String(file.length),
        'content-type': contentTypeFor(filePath),
      },
    });
  } catch {
    return NextResponse.json({error: 'Generated file not found'}, {status: 404});
  }
}
