/**
 * Resume un error para los logs SIN su mensaje: los mensajes de Prisma, Stripe o del SDK
 * de Anthropic pueden incluir emails, valores de columnas u otros datos personales.
 * Se conservan el tipo, el código y las líneas de la traza (que solo contienen rutas de código).
 */
export function describeError(err: unknown): string {
  if (!(err instanceof Error)) return `non-error thrown (${typeof err})`;
  const code = (err as { code?: unknown }).code;
  const status = (err as { status?: unknown }).status;
  const parts = [err.name];
  if (typeof code === 'string' || typeof code === 'number') parts.push(`code=${code}`);
  if (typeof status === 'number') parts.push(`status=${status}`);
  const frames = (err.stack ?? '')
    .split('\n')
    .filter((l) => l.trimStart().startsWith('at '))
    .slice(0, 8)
    .join('\n');
  return frames ? `${parts.join(' ')}\n${frames}` : parts.join(' ');
}
