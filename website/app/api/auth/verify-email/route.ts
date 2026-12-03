// Compatibility alias. The verification page posts to /api/auth/verify; this
// route keeps the documented `/api/auth/verify-email` contract working for
// integrations and older links.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export { POST } from "../verify/route";
