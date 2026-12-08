import type { NextConfig } from "next";
import { resolveBackendConfig } from "./src/lib/backend/resolve";

// Provedores de dados, autenticação e storage (veja README > Backends).
const backend = resolveBackendConfig(process.env);

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist', 'sharp', 'pg'],
  // Expõe ao navegador apenas QUAIS provedores estão ativos (nunca credenciais).
  env: {
    NEXT_PUBLIC_DATA_PROVIDER: backend.data,
    NEXT_PUBLIC_AUTH_PROVIDER: backend.auth,
    NEXT_PUBLIC_STORAGE_PROVIDER: backend.storage,
  },
  experimental: {
    serverActions: {
      // Importações de relatórios RSC e listas de orçamentos podem passar de 1 MB.
      bodySizeLimit: (process.env.SERVER_ACTIONS_BODY_LIMIT || '20mb') as `${number}mb`,
    },
  },
};

export default nextConfig;
