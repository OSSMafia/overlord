import 'server-only';
import { asc, desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { DocumentReview, DocumentVersion } from '@overlord/db';

export interface DocumentListRow {
  id: string;
  title: string;
  entityType: string | null;
  docType: string;
  versionCount: number;
  latestReviewStatus: string | null;
}

export async function listDocuments(): Promise<DocumentListRow[]> {
  const db = getDb();
  const docs = await db.select().from(schema.documents).orderBy(desc(schema.documents.createdAt));

  const rows: DocumentListRow[] = [];
  for (const d of docs) {
    const versions = await db
      .select({ id: schema.documentVersions.id })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, d.id));
    const review = await db
      .select({ status: schema.documentReviews.status })
      .from(schema.documentReviews)
      .where(eq(schema.documentReviews.documentId, d.id))
      .orderBy(desc(schema.documentReviews.createdAt))
      .limit(1);
    rows.push({
      id: d.id,
      title: d.title,
      entityType: d.entityType,
      docType: d.docType,
      versionCount: versions.length,
      latestReviewStatus: review[0]?.status ?? null,
    });
  }
  return rows;
}

export interface DocumentDetail {
  id: string;
  title: string;
  entityType: string | null;
  docType: string;
  effectiveDate: string | null;
  expiryDate: string | null;
  valueMinor: number | null;
  currency: string;
  versions: (DocumentVersion & { review: DocumentReview | null })[];
}

export async function getDocument(id: string): Promise<DocumentDetail | null> {
  const db = getDb();
  const [doc] = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, id))
    .limit(1);
  if (!doc) return null;

  const versions = await db
    .select()
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.documentId, id))
    .orderBy(asc(schema.documentVersions.versionNumber));

  const reviews = await db
    .select()
    .from(schema.documentReviews)
    .where(eq(schema.documentReviews.documentId, id));
  const byVersion = new Map(reviews.map((r) => [r.documentVersionId, r]));

  return {
    id: doc.id,
    title: doc.title,
    entityType: doc.entityType,
    docType: doc.docType,
    effectiveDate: doc.effectiveDate,
    expiryDate: doc.expiryDate,
    valueMinor: doc.valueMinor,
    currency: doc.currency,
    versions: versions.map((v) => ({ ...v, review: byVersion.get(v.id) ?? null })),
  };
}
