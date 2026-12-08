import { NextResponse, type NextRequest } from 'next/server';
import { getStorage, isValidStorageKey } from '@/lib/backend/storage';

export const dynamic = 'force-dynamic';

/**
 * Serve imagens gravadas no storage local ou em um bucket S3 privado.
 * A leitura é pública, como no bucket `clashes` do Supabase: os nomes são aleatórios
 * e as imagens precisam abrir em relatórios, impressões e exportações.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const key = path.join('/');
  if (!isValidStorageKey(key)) {
    return NextResponse.json({ error: 'Arquivo não encontrado.' }, { status: 404 });
  }

  const file = await getStorage().get(key);
  if (!file) {
    return NextResponse.json({ error: 'Arquivo não encontrado.' }, { status: 404 });
  }

  return new NextResponse(Buffer.from(file.body), {
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
