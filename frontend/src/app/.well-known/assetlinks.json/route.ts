import { androidAssetLinks } from "@/lib/android-asset-links";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(androidAssetLinks(process.env.ANDROID_APP_CERT_SHA256), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
