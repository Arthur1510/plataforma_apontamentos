import { compressImage } from '@/lib/image-compression';

/**
 * Otimiza a imagem no navegador (WebP, até 1920px) e envia para o storage configurado
 * no servidor (Supabase, S3 ou disco local). Retorna a URL pública da imagem.
 * URLs http(s) já hospedadas são devolvidas sem novo upload.
 */
export async function uploadImage(fileOrDataUrl: File | string, prefix = 'img'): Promise<string> {
  let file: File;

  if (typeof fileOrDataUrl === 'string') {
    if (/^(https?:)?\/\//.test(fileOrDataUrl) || fileOrDataUrl.startsWith('/api/files/')) {
      return fileOrDataUrl;
    }
    if (!fileOrDataUrl.startsWith('data:')) throw new Error('Formato de imagem inválido.');
    const blob = await (await fetch(fileOrDataUrl)).blob();
    file = new File([blob], `${prefix}_${Date.now()}.webp`, { type: blob.type || 'image/webp' });
  } else {
    file = fileOrDataUrl;
  }

  const optimized = await compressImage(file, {
    maxWidth: 1920,
    maxHeight: 1920,
    quality: 0.82,
    format: 'image/webp',
  });

  const form = new FormData();
  form.append('file', optimized);
  form.append('prefix', prefix);

  const res = await fetch('/api/upload', { method: 'POST', body: form });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) {
    throw new Error(body.error || `Falha no upload da imagem (HTTP ${res.status}).`);
  }
  return body.url;
}
