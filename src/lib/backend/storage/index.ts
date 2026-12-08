import 'server-only';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getBackendConfig } from '../config';
import { getSupabaseDataClient } from '../supabase/server';

export interface StoredFile {
  body: Uint8Array;
  contentType: string;
}

export interface StorageProvider {
  readonly kind: string;
  /** Grava o arquivo e devolve a URL pela qual ele pode ser exibido. */
  put(key: string, body: Uint8Array, contentType: string): Promise<string>;
  /** Leitura para provedores servidos pela rota /api/files (local e S3 privado). */
  get(key: string): Promise<StoredFile | null>;
}

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
};

const KEY_PATTERN = /^uploads\/[A-Za-z0-9._-]+$/;

export function isValidStorageKey(key: string): boolean {
  return KEY_PATTERN.test(key) && !key.includes('..');
}

export function newStorageKey(contentType: string, prefix = 'img'): string {
  const ext = ALLOWED_IMAGE_TYPES[contentType] ?? 'bin';
  const safePrefix = prefix.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
  return `uploads/${Date.now()}_${safePrefix}_${randomBytes(6).toString('hex')}.${ext}`;
}

const filesRouteUrl = (key: string) => `/api/files/${key}`;

function contentTypeFromKey(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase();
  const entry = Object.entries(ALLOWED_IMAGE_TYPES).find(([, e]) => e === ext);
  return entry?.[0] ?? 'application/octet-stream';
}

class SupabaseStorage implements StorageProvider {
  readonly kind = 'supabase';
  private bucket = process.env.SUPABASE_STORAGE_BUCKET || 'clashes';

  async put(key: string, body: Uint8Array, contentType: string): Promise<string> {
    const supabase = await getSupabaseDataClient();
    const { error } = await supabase.storage.from(this.bucket).upload(key, body, {
      cacheControl: '31536000',
      upsert: true,
      contentType,
    });
    if (error) {
      throw new Error(
        `Falha no upload para o bucket '${this.bucket}': ${error.message}. Verifique se o bucket existe e as políticas de acesso.`
      );
    }
    return supabase.storage.from(this.bucket).getPublicUrl(key).data.publicUrl;
  }

  async get(): Promise<StoredFile | null> {
    // Arquivos do Supabase são servidos diretamente pela URL pública do bucket.
    return null;
  }
}

class LocalStorage implements StorageProvider {
  readonly kind = 'local';
  private dir = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_LOCAL_DIR || path.join(process.cwd(), '.data'));

  private resolve(key: string): string {
    const full = path.resolve(/*turbopackIgnore: true*/ this.dir, key);
    if (!full.startsWith(this.dir + path.sep)) throw new Error('Caminho de arquivo inválido.');
    return full;
  }

  async put(key: string, body: Uint8Array): Promise<string> {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
    return filesRouteUrl(key);
  }

  async get(key: string): Promise<StoredFile | null> {
    try {
      const body = await readFile(this.resolve(key));
      return { body: new Uint8Array(body), contentType: contentTypeFromKey(key) };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  }
}

class S3Storage implements StorageProvider {
  readonly kind = 's3';
  private bucket: string;
  private publicBaseUrl = (process.env.S3_PUBLIC_URL || '').replace(/\/$/, '');
  private clientPromise: Promise<import('@aws-sdk/client-s3').S3Client> | null = null;

  constructor() {
    const bucket = process.env.S3_BUCKET;
    if (!bucket) throw new Error('S3_BUCKET não definido para STORAGE_PROVIDER=s3.');
    this.bucket = bucket;
  }

  private client() {
    this.clientPromise ??= import('@aws-sdk/client-s3').then(
      ({ S3Client }) =>
        new S3Client({
          region: process.env.S3_REGION || 'us-east-1',
          endpoint: process.env.S3_ENDPOINT || undefined,
          forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
          credentials:
            process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
              ? {
                  accessKeyId: process.env.S3_ACCESS_KEY_ID,
                  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
                }
              : undefined,
        })
    );
    return this.clientPromise;
  }

  async put(key: string, body: Uint8Array, contentType: string): Promise<string> {
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    await (await this.client()).send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    return this.publicBaseUrl ? `${this.publicBaseUrl}/${key}` : filesRouteUrl(key);
  }

  async get(key: string): Promise<StoredFile | null> {
    const { GetObjectCommand, NoSuchKey } = await import('@aws-sdk/client-s3');
    try {
      const res = await (await this.client()).send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      if (!res.Body) return null;
      return {
        body: await res.Body.transformToByteArray(),
        contentType: res.ContentType || contentTypeFromKey(key),
      };
    } catch (err) {
      if (err instanceof NoSuchKey) return null;
      throw err;
    }
  }
}

let instance: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (!instance) {
    switch (getBackendConfig().storage) {
      case 'supabase':
        instance = new SupabaseStorage();
        break;
      case 's3':
        instance = new S3Storage();
        break;
      case 'local':
        instance = new LocalStorage();
        break;
    }
  }
  return instance;
}
