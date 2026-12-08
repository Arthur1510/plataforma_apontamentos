import { NextResponse, type NextRequest } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/backend/auth';
import { ALLOWED_IMAGE_TYPES, getStorage, newStorageKey } from '@/lib/backend/storage';

export const dynamic = 'force-dynamic';

const MAX_BYTES = Number(process.env.STORAGE_MAX_UPLOAD_MB || 15) * 1024 * 1024;

/** Identifica o tipo real da imagem pelos bytes iniciais, sem confiar no cabeçalho do cliente. */
function sniffImageType(bytes: Uint8Array): string | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(0, 4) === 'GIF8') return 'image/gif';
  return null;
}

export async function POST(req: NextRequest) {
  try {
    await requireUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: err.message }, { status: 401 });
    throw err;
  }

  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Imagem maior que o limite permitido.' }, { status: 413 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = sniffImageType(bytes);
    if (!contentType || !ALLOWED_IMAGE_TYPES[contentType]) {
      return NextResponse.json({ error: 'Formato de imagem não suportado (use WebP, PNG, JPEG ou GIF).' }, { status: 415 });
    }

    const prefix = String(form.get('prefix') || 'img');
    const url = await getStorage().put(newStorageKey(contentType, prefix), bytes, contentType);
    return NextResponse.json({ url });
  } catch (err) {
    console.error('Erro no upload de imagem:', err);
    const message = err instanceof Error ? err.message : 'Falha no upload da imagem.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
