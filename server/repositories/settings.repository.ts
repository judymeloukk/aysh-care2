/** Business values read from the settings table, not from code (FR-082, NFR-030). Repository pattern. */
import type { Tx } from "../db";
import { toPiastres } from "../domain/rules";

export class SettingsRepository {
  constructor(private readonly db: Tx) {}

  async get(key: string): Promise<string> {
    const row = await this.db.setting.findUnique({ where: { key } });
    if (!row) throw new Error(`Missing setting ${key}; run the migrations.`);
    return row.value;
  }

  async getInt(key: string): Promise<number> {
    return Number.parseInt(await this.get(key), 10);
  }

  async getPiastres(key: string): Promise<number> {
    return toPiastres(await this.get(key));
  }

  all() {
    return this.db.setting.findMany({ orderBy: { key: "asc" } });
  }

  set(key: string, value: string) {
    return this.db.setting.update({ where: { key }, data: { value, updatedAt: new Date() } });
  }
}
