# Overlord Infrastructure (Azure)

Infrastructure-as-code for the production environment. Provisions the resources
the CI/CD pipeline (`.github/workflows/deploy.yml`) deploys into.

## Resources (`main.bicep`)

- **Virtual Network** (`overlord-vnet`, 10.20.0.0/16) — all resources run inside it:
  subnets for VNet-injected Container Apps, delegated private-access Postgres, and
  private endpoints. Private DNS zones + private endpoints for **Key Vault, Storage
  (blob), and ACR**, with public network access **disabled** on each. Postgres has
  no public IP (private access into the `postgres` subnet).
- **Azure Container Registry** (Premium — required for private endpoints) — hosts
  `overlord-web` / `overlord-worker` images.
- **Key Vault** (RBAC mode) — single runtime source of truth for secrets. The
  deploy pipeline's **Sync Secrets** job writes GitHub Secrets here; the running
  Container Apps read them via Managed Identity.
- **Log Analytics + Container Apps Environment** — hosts the two apps.
- **PostgreSQL Flexible Server** (v17) + `overlord` database.

## One-time setup

1. **Resource group**

   ```bash
   az group create -n overlord-prod -l eastus
   ```

2. **Deploy infrastructure**

   ```bash
   az deployment group create -g overlord-prod -f infra/main.bicep \
     -p adminObjectId=$(az ad signed-in-user show --query id -o tsv) \
     -p postgresAdminPassword=<strong-password>
   ```

3. **Create the two Container Apps** (web + worker) against the environment
   output by the deployment, each with a system-assigned Managed Identity, then
   grant roles:
   - **web + worker** → **Key Vault Secrets User** on the vault (read synced
     secrets + the Temporal API key the app writes there).
   - **web** → **Storage Blob Data Contributor** on the storage account (contract
     PDFs via Managed Identity — no connection string).
   - **web** → a role permitting revision restart on the **worker** Container App
     (e.g. **Container Apps Contributor** scoped to the worker app) so saving
     Temporal settings can restart the worker.

4. **OIDC federation for GitHub Actions** — create an app registration /
   user-assigned identity with a federated credential for this repo's
   `production` environment, and set repo secrets `AZURE_CLIENT_ID`,
   `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`. No cloud password is stored.

5. **Enable Microsoft Defender for Cloud** (Containers plan) on the subscription
   so ACR images are scanned; findings are ingested by the worker's
   `syncContainerFindings` workflow via Azure Resource Graph.

## Secrets synced to Key Vault (by the deploy pipeline)

`database-url`, `auth-secret`, `entra-client-secret`, `github-app-private-key`,
`github-app-webhook-secret`, `temporal-api-key`, `storage-connection-string`.
