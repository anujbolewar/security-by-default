import type { IncomingMessage, ServerResponse } from 'node:http';

export interface SecurityEvent {
  readonly rule: 'xss' | 'sql-injection' | 'path-traversal' | 'inspection-limit' | 'malformed-path';
  readonly risk: number;
  readonly blocked: boolean;
}

export interface SecurityOptions {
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
