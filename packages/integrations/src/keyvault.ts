import { DefaultAzureCredential } from '@azure/identity';
import { SecretClient } from '@azure/keyvault-secrets';

/**
 * Azure Key Vault secret access via Managed Identity (DefaultAzureCredential).
 * Used as the `key_vault` backend for integration secrets (e.g. the Temporal
 * API key). Only reachable when `AZURE_KEY_VAULT_NAME` is configured.
 */

let client: SecretClient | null = null;

function getClient(): SecretClient {
  const name = process.env.AZURE_KEY_VAULT_NAME;
  if (!name) throw new Error('AZURE_KEY_VAULT_NAME is not set');
  client ??= new SecretClient(`https://${name}.vault.azure.net`, new DefaultAzureCredential());
  return client;
}

export function keyVaultConfigured(): boolean {
  return !!process.env.AZURE_KEY_VAULT_NAME;
}

export async function setKeyVaultSecret(name: string, value: string): Promise<void> {
  await getClient().setSecret(name, value);
}

export async function getKeyVaultSecret(name: string): Promise<string | undefined> {
  const secret = await getClient().getSecret(name);
  return secret.value;
}
