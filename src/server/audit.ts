import 'server-only';
import { withUser } from '@/server/db/client';
import { auditLog } from '@/server/db/schema';

export type AuditEvent =
  | 'account_created' | 'email_verified' | 'signed_in' | 'password_changed' | 'password_reset' | 'password_check_failed'
  | 'two_factor_enabled' | 'two_factor_disabled' | 'backup_codes_renewed' | 'session_revoked' | 'sessions_revoked'
  | 'email_changed' | 'data_exported';

export async function audit(userId: string, event: AuditEvent): Promise<void> {
  await withUser(userId, (tx) => tx.insert(auditLog).values({ userId, event }));
}
