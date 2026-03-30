import { GoogleAuth } from "google-auth-library";

const SCOPES = ["https://www.googleapis.com/auth/webmasters"];

/**
 * Retorna um cliente autenticado via Service Account.
 *
 * Prioridade de credenciais:
 *   1. GOOGLE_SERVICE_ACCOUNT_KEY — JSON da chave embutido como string (ideal para MCP config)
 *   2. GOOGLE_APPLICATION_CREDENTIALS — caminho para o arquivo JSON da chave (padrão Google)
 *   3. Application Default Credentials (ADC) — gcloud auth application-default login
 */
export function getAuthClient(): GoogleAuth {
  const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;

  if (keyJson) {
    return new GoogleAuth({
      credentials: JSON.parse(keyJson),
      scopes: SCOPES,
    });
  }

  // GoogleAuth detecta GOOGLE_APPLICATION_CREDENTIALS ou ADC automaticamente
  return new GoogleAuth({ scopes: SCOPES });
}
