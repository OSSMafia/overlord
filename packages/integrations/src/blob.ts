import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * Blob storage for contract PDFs. Uses Azure Blob (Managed Identity) when
 * `AZURE_STORAGE_ACCOUNT` is set; otherwise a local-filesystem backend for dev.
 * Callers reference blobs by an opaque `key` (e.g. `documents/<id>/<vid>.pdf`).
 */

export interface BlobRef {
  key: string;
  contentType: string;
  sizeBytes: number;
}

function container(): string {
  return process.env.AZURE_STORAGE_CONTAINER ?? 'documents';
}

function azureConfigured(): boolean {
  return !!process.env.AZURE_STORAGE_ACCOUNT;
}

function localRoot(): string {
  return resolve(process.env.OVERLORD_BLOB_DIR ?? '.overlord-blobs');
}

async function azureContainerClient() {
  const account = process.env.AZURE_STORAGE_ACCOUNT!;
  const { BlobServiceClient } = await import('@azure/storage-blob');
  const { DefaultAzureCredential } = await import('@azure/identity');
  const service = new BlobServiceClient(
    `https://${account}.blob.core.windows.net`,
    new DefaultAzureCredential(),
  );
  return service.getContainerClient(container());
}

export async function putBlob(
  key: string,
  data: Buffer,
  contentType = 'application/pdf',
): Promise<BlobRef> {
  if (azureConfigured()) {
    const cc = await azureContainerClient();
    await cc.getBlockBlobClient(key).uploadData(data, {
      blobHTTPHeaders: { blobContentType: contentType },
    });
  } else {
    const path = join(localRoot(), key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
    await writeFile(`${path}.meta`, contentType);
  }
  return { key, contentType, sizeBytes: data.byteLength };
}

export async function getBlob(key: string): Promise<{ data: Buffer; contentType: string }> {
  if (azureConfigured()) {
    const cc = await azureContainerClient();
    const client = cc.getBlockBlobClient(key);
    const data = await client.downloadToBuffer();
    const props = await client.getProperties();
    return { data, contentType: props.contentType ?? 'application/octet-stream' };
  }
  const path = join(localRoot(), key);
  const data = await readFile(path);
  const contentType = await readFile(`${path}.meta`, 'utf8').catch(() => 'application/pdf');
  return { data, contentType };
}
