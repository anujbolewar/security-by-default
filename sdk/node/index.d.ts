import type { IncomingMessage, ServerResponse } from 'node:http';

export interface SecurityEvent {
  readonly rule: 'rate-limit' | 'csrf' | 'xss' | 'sql-injection' | 'path-traversal' | 'inspection-limit' | 'malformed-path';
  readonly risk: number;
  readonly retryAfter?: number;
  readonly blocked: boolean;
}

export interface SecurityOptions {
  rateLimit?: false | { max?: number; windowMs?: number };
  csrfOrigins?: string[];
  csrfToken?: (request: IncomingMessage) => string | undefined;
  mode?: 'monitor' | 'protect';
  riskThreshold?: number;
  onEvent?: (event: SecurityEvent) => void | Promise<void>;
}

export class SecurityEngine {
  constructor(options?: SecurityOptions);
  middleware(): (
    req: IncomingMessage & { originalUrl?: string; body?: unknown; query?: unknown },
    res: ServerResponse,
    next: () => void
  ) => void;
}
