import path from 'node:path';

const publicUrl = (projectId: string, filePath: string) => {
  const relativePath = `/generated/${projectId}/audio/${path.basename(filePath)}`;
  const baseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '');
  return baseUrl ? `${baseUrl}${relativePath}` : relativePath;
};

const verifyPublicUrl = async (url: string) => {
  if (!url.startsWith('http')) return;

  const response = await fetch(url, {method: 'HEAD'});
  if (!response.ok) {
    throw new Error(`Public audio URL is not reachable before HeyGen call: ${url} returned HTTP ${response.status}. No HeyGen credits were used.`);
  }
};

export const uploadAudioForHeyGen = async (projectId: string, audioPaths: Record<string, string>) => {
  if (process.env.MOCK_MODE !== 'false' || !process.env.STORAGE_PROVIDER || process.env.STORAGE_PROVIDER === 'local') {
    const urls = Object.fromEntries(
      Object.entries(audioPaths).map(([speaker, filePath]) => [speaker, publicUrl(projectId, filePath)]),
    );
    await Promise.all(Object.values(urls).map(verifyPublicUrl));
    return urls;
  }

  if (process.env.STORAGE_PROVIDER === 'r2') {
    throw new Error('R2 upload is not configured yet. Add an S3-compatible upload here before real HeyGen mode.');
  }

  throw new Error(`Unsupported STORAGE_PROVIDER: ${process.env.STORAGE_PROVIDER}`);
};
