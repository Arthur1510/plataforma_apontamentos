import 'server-only';
import { resolveBackendConfig, type BackendConfig } from './resolve';

let cached: BackendConfig | null = null;

export function getBackendConfig(): BackendConfig {
  if (!cached) cached = resolveBackendConfig(process.env);
  return cached;
}
