import { can } from '@overlord/core';
import { getBlob } from '@overlord/integrations/blob';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb, schema } from '@/lib/db';
import { getCurrentUser } from '@/lib/session';

/** Auth-gated streaming of a document version's PDF. */
export async function GET(_req: Request, { params }: { params: Promise<{ vid: string }> }) {
  // getCurrentUser re-checks the allowlist, so a deactivated user is rejected here too.
  const user = await getCurrentUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  if (!can(user.role, 'read')) return new NextResponse('Forbidden', { status: 403 });

  const { vid } = await params;
  const db = getDb();
  const [version] = await db
    .select({
      blobKey: schema.documentVersions.blobKey,
      contentType: schema.documentVersions.contentType,
    })
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.id, vid))
    .limit(1);
  if (!version) return new NextResponse('Not found', { status: 404 });

  try {
    const blob = await getBlob(version.blobKey);
    return new NextResponse(new Uint8Array(blob.data), {
      headers: {
        'content-type': version.contentType ?? blob.contentType,
        'content-disposition': 'inline',
        'cache-control': 'private, max-age=60',
      },
    });
  } catch {
    return new NextResponse('Blob unavailable', { status: 502 });
  }
}
