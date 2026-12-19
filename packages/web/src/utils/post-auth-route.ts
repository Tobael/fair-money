export function postAuthRoute(pathname: string, search: string, hash: string): string {
    if (pathname === '/join' || pathname.startsWith('/invite/')) return pathname + search + hash;
    return '/dashboard';
}
