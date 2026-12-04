import { apiHandler, ok } from '@/lib/api/response';
import { APP_NAME } from '@/lib/config/constants';
import { checkDatabaseHealth } from '@/lib/db/mongoose';

export interface HealthStatusPayload {
  service: string;
  status: 'healthy' | 'degraded';
  timestamp: string;
  database: {
    status: 'connected' | 'disconnected' | 'error';
    latencyMs: number | null;
  };
}

export const GET = apiHandler(async () => {
  const dbHealth = await checkDatabaseHealth();
  const isHealthy = dbHealth.status === 'connected';

  const payload: HealthStatusPayload = {
    service: APP_NAME,
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    database: {
      status: dbHealth.status,
      latencyMs: dbHealth.latencyMs,
    },
  };

  return ok(payload);
});
