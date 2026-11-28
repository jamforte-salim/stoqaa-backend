import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Provisions an isolated Neon Postgres database for a single store.
 *
 * Each store receives its own database inside a shared Neon project/branch, so
 * that all store-scoped data (products, inventory, sales, …) lives in a
 * dedicated database while store metadata stays in the primary database.
 *
 * Configuration (env):
 *   NEON_API_KEY     – Neon API key (https://console.neon.tech/app/settings/api-keys)
 *   NEON_PROJECT_ID  – Neon project that hosts per-store databases
 *   NEON_BRANCH_ID   – optional; defaults to the project's first branch
 *   NEON_DB_OWNER    – optional role that owns created databases (defaults to the branch owner)
 *   NEON_API_URL     – optional override (default https://console.neon.tech/api/v2)
 *
 * When the API key/project are not configured (e.g. local dev), provisioning is
 * skipped gracefully and `null` is returned.
 */
@Injectable()
export class NeonProvisioningService {
  private readonly logger = new Logger(NeonProvisioningService.name);
  private readonly apiKey?: string;
  private readonly projectId?: string;
  private readonly branchId?: string;
  private readonly ownerName?: string;
  private readonly apiUrl: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('NEON_API_KEY') ?? process.env.NEON_API_KEY;
    this.projectId =
      this.config.get<string>('NEON_PROJECT_ID') ?? process.env.NEON_PROJECT_ID;
    this.branchId =
      this.config.get<string>('NEON_BRANCH_ID') ?? process.env.NEON_BRANCH_ID;
    this.ownerName =
      this.config.get<string>('NEON_DB_OWNER') ?? process.env.NEON_DB_OWNER;
    this.apiUrl =
      this.config.get<string>('NEON_API_URL') ??
      process.env.NEON_API_URL ??
      'https://console.neon.tech/api/v2';
  }

  get enabled(): boolean {
    return Boolean(this.apiKey && this.projectId);
  }

  /**
   * Create (or reuse) the per-store database and return its connection string.
   * Returns `null` when Neon is not configured or provisioning fails.
   */
  async provisionStoreDatabase(
    storeId: string,
    ownerName?: string,
  ): Promise<string | null> {
    if (!this.apiKey || !this.projectId) {
      this.logger.warn(
        'Neon provisioning skipped (NEON_API_KEY / NEON_PROJECT_ID not set).',
      );
      return null;
    }

    try {
      const dbName = this.databaseNameFor(storeId);
      const branchId = this.branchId ?? (await this.resolveDefaultBranch());
      const resolvedOwnerName = this.ownerName ?? this.sanitizeOwnerName(ownerName) ?? 'neondb_owner';

      await this.createDatabase(branchId, dbName, resolvedOwnerName);
      const uri = await this.resolveConnectionUri(branchId, dbName);
      this.logger.log(`Provisioned Neon database "${dbName}" for store ${storeId}`);
      return uri;
    } catch (error) {
      this.logger.error(
        `Failed to provision Neon database for store ${storeId}`,
        error instanceof Error ? error.stack : error,
      );
      return null;
    }
  }

  private databaseNameFor(storeId: string): string {
    const slug = storeId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 40).toLowerCase();
    return `store_${slug}`;
  }

  private sanitizeOwnerName(name: string): string {
    return name
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9]/gi, ''))
      .filter(Boolean)
      .shift()
      ?.toLowerCase() ?? 'neondb_owner';
  }

  private async resolveDefaultBranch(): Promise<string> {
    const res = await this.neonFetch(`/projects/${this.projectId}/branches`);
    const branches = (await res.json()) as { branches?: { id: string }[] };
    const branch = branches.branches?.[0];
    if (!branch) throw new Error('No Neon branches found in project');
    return branch.id;
  }

  private async createDatabase(
    branchId: string,
    name: string,
    ownerName?: string,
  ): Promise<void> {
    const res = await this.neonFetch(
      `/projects/${this.projectId}/branches/${branchId}/databases`,
      {
        method: 'POST',
        body: JSON.stringify({
          database: {
            name,
            ...(ownerName ? { owner_name: ownerName } : {}),
          },
        }),
      },
    );
    // 409/duplicate is fine — the database already exists for this store.
    if (!res.ok && res.status !== 409) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Create database failed (${res.status}): ${detail}`);
    }
  }

  private async resolveConnectionUri(
    branchId: string,
    database: string,
  ): Promise<string> {
    const params = new URLSearchParams({
      database,
      branch_id: branchId,
      ...(this.ownerName ? { role_name: this.ownerName } : {}),
    });
    const res = await this.neonFetch(
      `/projects/${this.projectId}/connection_uri?${params.toString()}`,
    );
    const body = (await res.json()) as { uri?: string };
    if (!res.ok || !body.uri) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Connection URI lookup failed (${res.status}): ${detail}`);
    }
    return body.uri;
  }

  private async neonFetch(path: string, init?: RequestInit): Promise<Response> {
    return fetch(`${this.apiUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  }
}