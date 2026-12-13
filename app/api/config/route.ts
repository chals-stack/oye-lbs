export function GET() {
  const realtimeUrl = process.env.REALTIME_URL ?? null;
  return Response.json({realtimeUrl, persisted: Boolean(process.env.DATABASE_URL)});
}
