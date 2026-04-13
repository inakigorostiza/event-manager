export function enforceSnakeCase(input: string): string {
  return input
    .replace(/[A-Z]/g, (ch) => '_' + ch.toLowerCase())
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^_+/, '')
    .replace(/_+/g, '_');
}
