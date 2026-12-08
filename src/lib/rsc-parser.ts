import { ConflitoRsc, RelatorioRscMetadata, StatusConflitoRsc, PrioridadeRsc } from '@/types/rsc';
import {
  parseDateToISO,
  formatDateBR,
  normalizeStatusRsc,
  normalizePrioridadeRsc,
  normalizeTipoConflitoRsc,
  cleanRscPdfText,
  cleanDescriptionText,
  cleanFieldText,
  extractDescriptionFromPdfItems,
} from '@/lib/rsc-utils';

// Inicializador seguro do worker do PDF.js para ambientes Browser e Node.js (Vercel / Local)
async function ensurePdfWorkerInitialized() {
  if (typeof window !== 'undefined') {
    try {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }
    } catch (e) {
      console.warn('Aviso: Configuração de worker no browser:', e);
    }
    return;
  }

  // Ambiente Node.js (Servidor)
  if (typeof globalThis !== 'undefined' && !('pdfjsWorker' in globalThis)) {
    try {
      // @ts-expect-error - legacy worker import
      const worker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      // @ts-expect-error - assign to globalThis for pdfjs-dist
      globalThis.pdfjsWorker = worker;
    } catch (e) {
      console.warn('Aviso: Carregamento direto de worker do pdfjs:', e);
    }
  }
}

function toCleanUint8Array(input: Buffer | Uint8Array | ArrayBuffer): Uint8Array {
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (typeof Buffer !== 'undefined' && input instanceof Buffer) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

export interface ExtractedPdfPage {
  text: string;
  imageFile?: File | null;
  imageUrl?: string | null;
  textItems?: any[];
}

/**
 * Converte dados de imagem brutos do PDF (RGB/RGBA) para WebP otimizado no navegador via Canvas.
 */
export async function convertPdfImageToWebp(
  img: any,
  fileName: string
): Promise<{ file: File; dataUrl: string } | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !img) return null;

  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }

      // 1. ImageBitmap ou objeto contendo bitmap
      const isBitmap =
        (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) ||
        (img.bitmap && typeof ImageBitmap !== 'undefined' && img.bitmap instanceof ImageBitmap);

      if (isBitmap) {
        const bmp: ImageBitmap = img instanceof ImageBitmap ? img : img.bitmap;
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        ctx.drawImage(bmp, 0, 0);
      } else if (
        (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) ||
        (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement)
      ) {
        // 2. Elemento Canvas ou Imagem DOM
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
      } else if (img.data && img.width && img.height) {
        // 3. Array de Pixels brutos (RGB / RGBA / Grayscale)
        canvas.width = img.width;
        canvas.height = img.height;
        const imgData = ctx.createImageData(img.width, img.height);
        const src = img.data;
        const dst = imgData.data;

        if (img.kind === 2 || src.length === img.width * img.height * 3) {
          // RGB (3 bytes por pixel) -> RGBA (4 bytes)
          let j = 0;
          for (let i = 0; i < src.length; i += 3) {
            dst[j] = src[i];
            dst[j + 1] = src[i + 1];
            dst[j + 2] = src[i + 2];
            dst[j + 3] = 255;
            j += 4;
          }
        } else if (img.kind === 3 || src.length === img.width * img.height * 4) {
          dst.set(src);
        } else if (img.kind === 1 || src.length === img.width * img.height) {
          let j = 0;
          for (let i = 0; i < src.length; i++) {
            dst[j] = src[i];
            dst[j + 1] = src[i];
            dst[j + 2] = src[i];
            dst[j + 3] = 255;
            j += 4;
          }
        } else {
          dst.set(src.subarray(0, dst.length));
        }

        ctx.putImageData(imgData, 0, 0);
      } else {
        resolve(null);
        return;
      }

      // Redimensionar suavemente se for excessivamente grande (> 1920px) mantendo resolução Full HD e nitidez
      let finalCanvas = canvas;
      if (canvas.width > 1920 || canvas.height > 1920) {
        const scale = Math.min(1920 / canvas.width, 1920 / canvas.height);
        const scaledWidth = Math.round(canvas.width * scale);
        const scaledHeight = Math.round(canvas.height * scale);
        const resizedCanvas = document.createElement('canvas');
        resizedCanvas.width = scaledWidth;
        resizedCanvas.height = scaledHeight;
        const rCtx = resizedCanvas.getContext('2d');
        if (rCtx) {
          rCtx.imageSmoothingEnabled = true;
          rCtx.imageSmoothingQuality = 'high';
          rCtx.drawImage(canvas, 0, 0, scaledWidth, scaledHeight);
          finalCanvas = resizedCanvas;
        }
      }

      const dataUrl = finalCanvas.toDataURL('image/webp', 0.85);

      finalCanvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({
              file: new File([], `${fileName}.webp`, { type: 'image/webp' }),
              dataUrl,
            });
            return;
          }
          const file = new File([blob], `${fileName}.webp`, {
            type: 'image/webp',
            lastModified: Date.now(),
          });
          resolve({ file, dataUrl });
        },
        'image/webp',
        0.85
      );
    } catch (err) {
      console.warn('Erro ao processar imagem do PDF para WebP:', err);
      resolve(null);
    }
  });
}

/** Envia a imagem para o storage configurado (Supabase, S3 ou disco local). Só roda no servidor. */
async function uploadWebpBuffer(buffer: Buffer, fileNamePrefix: string): Promise<string | null> {
  try {
    const { getStorage, newStorageKey } = await import('@/lib/backend/storage');
    return await getStorage().put(newStorageKey('image/webp', fileNamePrefix), new Uint8Array(buffer), 'image/webp');
  } catch (err) {
    console.warn('Erro no upload da imagem extraída do PDF:', err);
    return null;
  }
}

async function processServerPdfImage(
  img: { width: number; height: number; kind: number; data: Uint8Array | Uint8ClampedArray },
  fileNamePrefix: string
): Promise<{ imageUrl: string } | null> {
  try {
    const sharp = (await import('sharp')).default;
    const expectedChannels = Math.round(img.data.length / (img.width * img.height));
    const channels = (expectedChannels === 1 || expectedChannels === 3 || expectedChannels === 4)
      ? (expectedChannels as 1 | 3 | 4)
      : (img.kind === 2 ? 3 : 4);

    let sharpInstance = sharp(Buffer.from(img.data), {
      raw: {
        width: img.width,
        height: img.height,
        channels: channels,
      },
    });

    if (img.width > 1920 || img.height > 1920) {
      sharpInstance = sharpInstance.resize(1920, 1920, { fit: 'inside' });
    }

    const webpBuffer = await sharpInstance.webp({ quality: 82 }).toBuffer();

    // 1. Tentar upload para o storage configurado
    const uploadedUrl = await uploadWebpBuffer(webpBuffer, fileNamePrefix);
    if (uploadedUrl) {
      return { imageUrl: uploadedUrl };
    }

    // 2. Fallback para base64 WebP
    return { imageUrl: `data:image/webp;base64,${webpBuffer.toString('base64')}` };
  } catch (err) {
    console.warn('Erro ao processar imagem no servidor com sharp:', err);
    return null;
  }
}

/**
 * Extração de páginas e imagens de PDF universal (Browser e Servidor).
 * - No browser: extrai texto e imagens WebP diretamente no cliente via Canvas.
 * - No servidor: extrai texto e comprime imagens WebP via Sharp enviando para o storage configurado.
 */
async function extractPdfPages(buffer: Buffer | Uint8Array | ArrayBuffer): Promise<ExtractedPdfPage[]> {
  await ensurePdfWorkerInitialized();

  const data = toCleanUint8Array(buffer);

  // Estratégia 1: pdfjs-dist direto (funciona no Browser e no Node.js)
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    }

    const loadingTask = pdfjs.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
    });

    const doc = await loadingTask.promise;
    const pages: ExtractedPdfPage[] = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => (typeof item === 'object' && item !== null && 'str' in item ? String((item as { str: unknown }).str) : ''))
        .join('\n');

      let imageFile: File | null = null;
      let imageUrl: string | null = null;

      // Extração de imagens técnicas de conflitos (suporta Servidor com Sharp e Navegador com Canvas)
      if (i > 1) {
        try {
          const ops = await page.getOperatorList();
          for (let j = 0; j < ops.fnArray.length; j++) {
            if (
              ops.fnArray[j] === pdfjs.OPS.paintImageXObject ||
              ops.fnArray[j] === pdfjs.OPS.paintInlineImageXObject
            ) {
              const objId = ops.argsArray[j][0];
              const img = await new Promise<any>((resolve) => {
                const timer = setTimeout(() => resolve(null), 3500);
                try {
                  if (page.objs.has(objId)) {
                    clearTimeout(timer);
                    resolve(page.objs.get(objId));
                    return;
                  }
                  page.objs.get(objId, (imgData: any) => {
                    clearTimeout(timer);
                    resolve(imgData);
                  });
                } catch {
                  clearTimeout(timer);
                  resolve(null);
                }
              });

              const imgWidth = img?.width || (img?.bitmap ? img.bitmap.width : 0);
              const imgHeight = img?.height || (img?.bitmap ? img.bitmap.height : 0);

              if (img && (imgWidth > 80 || imgHeight > 80 || img.data)) {
                if (typeof window === 'undefined') {
                  // Ambiente Node.js (Servidor / API Route) -> Sharp + storage configurado
                  if (img.data) {
                    const sRes = await processServerPdfImage(img, `conflito_rsc_p${i}`);
                    if (sRes) {
                      imageUrl = sRes.imageUrl;
                      break;
                    }
                  }
                } else {
                  // Ambiente Browser (Navegador) -> Canvas WebP
                  const cRes = await convertPdfImageToWebp(img, `conflito_rsc_p${i}`);
                  if (cRes && cRes.dataUrl) {
                    imageFile = cRes.file;
                    imageUrl = cRes.dataUrl;
                    break;
                  }
                }
              }
            }
          }
        } catch (imgErr) {
          console.warn(`Aviso na extração de imagem da prancha ${i}:`, imgErr);
        }
      }

      pages.push({ text: pageText, imageFile, imageUrl, textItems: textContent.items });
    }

    if (pages.length > 0) {
      return pages;
    }
  } catch (err) {
    console.warn('Extração via pdfjs-dist falhou, tentando alternativa:', err);
  }

  // Estratégia 2: Fallback via pdf-parse (apenas em ambiente Node.js / servidor)
  if (typeof window === 'undefined') {
    try {
      const { PDFParse } = await import('pdf-parse');
      const parser = new PDFParse(data);
      const res = await parser.getText();
      if (res && res.pages && res.pages.length > 0) {
        return res.pages.map((p) => ({ text: p.text }));
      }
    } catch (err) {
      console.error('Fallback com pdf-parse também falhou no servidor:', err);
    }
  }

  throw new Error('Não foi possível extrair páginas legíveis do arquivo PDF.');
}

export function cleanPdfText(text: string): string {
  return cleanRscPdfText(text);
}

export async function parseRscPdfBuffer(buffer: Buffer | Uint8Array | ArrayBuffer, projetoId?: string): Promise<RelatorioRscMetadata> {
  const pages = await extractPdfPages(buffer);

  if (!pages || pages.length === 0) {
    throw new Error('Não foi possível extrair páginas do PDF fornecido.');
  }

  // Página 1: Capa com informações gerais
  const coverText = cleanRscPdfText(pages[0].text);
  
  // Extrair Cliente (ex: NOME CONSTRUTORA)
  const clienteMatch = coverText.match(/([A-Z0-9\s]{3,30}(?:CONSTRUTORA|ENGENHARIA|INCORPORADORA))/i);
  const cliente = clienteMatch ? clienteMatch[1].replace(/^RSC\s*/i, '').trim() : 'Cliente não identificado';

  // Extrair Empreendimento (ex: RESIDENCIAL EXEMPLO)
  const obraMatch = coverText.match(/(?:[A-Z0-9 ]{3,30}(?:CONSTRUTORA|ENGENHARIA|INCORPORADORA)\s*\n\s*|Relatório\s+Serviços\s+de\s+Compatibilização\s+)([^\n\r]+?)(?=\s*(?:Total\s+de|\n|\r|$))/i);
  const empreendimento = obraMatch ? obraMatch[1].trim() : 'Empreendimento não identificado';

  // Extrair Data (ex: 16/08/2026)
  const dataMatch = coverText.match(/(\d{2}\/\d{2}\/\d{4})/);
  const dataRelatorio = dataMatch ? dataMatch[1] : new Date().toLocaleDateString('pt-BR');

  // Extrair Total de Conflitos (ex: 4)
  const totalMatch = coverText.match(/Total\s+de\s+Conflito\(s\):\s*(\d+)/i);
  const totalConflitos = totalMatch ? parseInt(totalMatch[1], 10) : pages.length - 1;

  const conflitos: ConflitoRsc[] = [];

  // Extrair páginas subsequentes (cada página representa 1 conflito)
  for (let i = 1; i < pages.length; i++) {
    const rawPage = cleanRscPdfText(pages[i].text);

    const conflictMatch = rawPage.match(/Conflito\s*#\s*(\d+)\s*-\s*([^\n]+)/i);
    if (!conflictMatch) continue;

    const codigo = parseInt(conflictMatch[1], 10);
    const statusRaw = conflictMatch[2].trim();
    const statusRsc = normalizeStatusRsc(statusRaw);

    const getField = (label: string, nextLabels: string[]): string => {
      const regex = new RegExp(label + '\\s*\\n?([\\s\\S]*?)(?=(' + nextLabels.join('|') + '|$))', 'i');
      const m = rawPage.match(regex);
      return m ? m[1].trim() : '';
    };

    const prioridadeRaw = getField('Prioridade', ['Data de Criação', 'Dt. última alteração', 'Tipo Conflito']);
    const dataCriacao = getField('Data de Criação', ['Dt. última alteração', 'Tipo Conflito', 'Disciplina Principal']);
    const dtUltima = getField('Dt. última alteração', ['Tipo Conflito', 'Disciplina Principal']);
    const tipoConflitoRaw = getField('Tipo Conflito', ['Disciplina Principal', 'Disciplinas Envolvidas', 'Edificação']);
    const tipoConflito = normalizeTipoConflitoRsc(tipoConflitoRaw);
    const discPrincipalRaw = getField('Disciplina Principal', ['Disciplinas Envolvidas', 'Edificação', 'Pavimento']);
    const discPrincipal = discPrincipalRaw.toUpperCase().trim() || 'ARQUITETURA LEGAL';
    const discEnvolvidasRaw = getField('Disciplinas Envolvidas', ['Edificação', 'Pavimento', 'Localização', 'Local Edificação']);
    const edificacao = getField('Edificação', ['Pavimento', 'Local Edificação', 'Localização', 'Descrição']) || 'TORRE';
    const pavimentoRaw = getField('Pavimento', ['Local Edificação', 'Localização', 'Descrição']);
    const localEdificacao = getField('Local Edificação', ['Localização', 'Descrição']);
    const localizacao = getField('Localização', ['Descrição', 'Relatório Serviços']) || localEdificacao || '';
    const descricaoFromCoords = extractDescriptionFromPdfItems(pages[i].textItems || []);
    const descricaoRaw = getField('Descrição', ['Relatório Serviços']);
    const descricao = descricaoFromCoords || cleanDescriptionText(descricaoRaw);

    const pavimentosList = pavimentoRaw
      ? pavimentoRaw
          .split(/,|\n/)
          .map((p) => cleanFieldText(p))
          .filter(Boolean)
      : [];

    const discEnvolvidas = discEnvolvidasRaw
      ? discEnvolvidasRaw
          .split(/,|\n/)
          .map((d) => cleanFieldText(d).toUpperCase())
          .filter(Boolean)
      : [];

    const prioridade: PrioridadeRsc = normalizePrioridadeRsc(prioridadeRaw);

    const cleanStr = (val: string | null | undefined, maxLen: number, fallback = ''): string => {
      if (!val) return fallback;
      return cleanFieldText(val).slice(0, maxLen);
    };

    conflitos.push({
      id: `rsc-conf-${codigo}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      projeto_id: projetoId || null,
      codigo_conflito: codigo,
      status_rsc: cleanStr(statusRsc, 80, 'Aguardando Solução') as any,
      prioridade: cleanStr(prioridade, 30, 'Normal') as any,
      tipo_conflito: cleanStr(tipoConflito, 100, 'Conflito Normativo'),
      disciplina_principal: cleanStr(discPrincipal, 100, 'ARQUITETURA').toUpperCase(),
      disciplinas_envolvidas: discEnvolvidas.map((d) => cleanStr(d, 100).toUpperCase()).filter(Boolean),
      edificacao: cleanStr(edificacao, 100, 'TORRE').toUpperCase(),
      pavimentos: pavimentosList,
      local_edificacao: localEdificacao ? cleanStr(localEdificacao, 255) : null,
      localizacao: localizacao ? cleanStr(localizacao, 255) : null,
      descricao: descricao,
      url_imagem: pages[i].imageUrl || null,
      imagens: pages[i].imageUrl ? [pages[i].imageUrl as string] : [],
      tempImageFile: pages[i].imageFile || null,
      data_criacao_rsc: parseDateToISO(dataCriacao),
      data_ultima_alteracao: parseDateToISO(dtUltima) || parseDateToISO(dataCriacao),
      numero_relatorio: cleanStr(`RSC_${empreendimento.replace(/\s+/g, '_')}`, 50, 'RSC'),
      created_at: new Date().toISOString(),
    });
  }

  return {
    empresa: 'Relatório RSC',
    cliente,
    empreendimento,
    data_relatorio: dataRelatorio,
    total_conflitos: totalConflitos,
    conflitos,
  };
}

export {
  parseDateToISO,
  formatDateBR,
  normalizeStatusRsc,
  normalizePrioridadeRsc,
  normalizeTipoConflitoRsc,
  cleanRscPdfText,
  cleanDescriptionText,
  cleanFieldText,
  extractDescriptionFromPdfItems,
} from '@/lib/rsc-utils';
