export function postAuthRoute(pathname: string, search: string, hash: string): string {
    if (/^\/(join|invite)(\/[^/]+)?\/?$/.test(pathname)) return pathname + search + hash;
    return '/dashboard';
}
