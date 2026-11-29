import { Injectable, signal } from '@angular/core';

/**
 * Estado del paywall. Lo abre el interceptor ante un 402 PREMIUM_REQUIRED.
 * El componente PaywallSheet (en el layout) lo muestra. Pagos: próximamente.
 */
@Injectable({ providedIn: 'root' })
export class PaywallService {
  readonly reason = signal<string | null>(null);
  readonly isOpen = signal(false);

  open(reason: string | null): void {
    this.reason.set(reason);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
