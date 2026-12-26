import 'server-only';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function cfg() {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
  const bucket = process.env.CLOUDFLARE_R2_BUCKET_NAME;
  const publicUrl = (process.env.CLOUDFLARE_R2_PUBLIC_URL ?? '').replace(/\/$/, '');
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

let s3: S3Client | null = null;
function client(c: NonNullable<ReturnType<typeof cfg>>) {
  if (!s3) {
    s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${c.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
  }
  return s3;
}

export function r2Configured(): boolean {
  return cfg() !== null;
}

export function r2PublicUrl(): string {
  return cfg()?.publicUrl ?? '';
}

/** A presigned PUT the browser uploads straight to R2 with. Valid 10 minutes. */
export async function signUpload(key: string, contentType: string) {
  const c = cfg();
  if (!c) throw new Error('Cloudflare R2 is not configured');
  const uploadUrl = await getSignedUrl(
    client(c),
    new PutObjectCommand({ Bucket: c.bucket, Key: key, ContentType: contentType, CacheControl: 'public, max-age=31536000, immutable' }),
    { expiresIn: 600 },
  );
  return { uploadUrl, publicUrl: `${c.publicUrl}/${key}` };
}

/** Key inside the bucket for one of our public URLs, or null if it isn't ours. */
export function keyFromPublicUrl(url: string): string | null {
  const c = cfg();
  if (!c || !url.startsWith(c.publicUrl + '/')) return null;
  const key = decodeURIComponent(url.slice(c.publicUrl.length + 1).split('?')[0]);
  return key.startsWith('auralis/') && !key.includes('..') ? key : null;
}

export async function deleteObject(key: string) {
  const c = cfg();
  if (!c) return;
  await client(c).send(new DeleteObjectCommand({ Bucket: c.bucket, Key: key }));
}
