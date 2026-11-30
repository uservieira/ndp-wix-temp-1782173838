// Returns the visitor's city from Vercel's free IP-geo header, only if it is on
// the 30-mile whitelist. No browser location prompt, nothing stored server-side.
import { whitelistedCity } from '@/lib/geo';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const city = whitelistedCity(req.headers.get('x-vercel-ip-city'));
  return Response.json({ city }, { headers: { 'Cache-Control': 'private, no-store' } });
}
