import { redirectTo } from "@/lib/demo/app-url";
import { DEMO_COOKIE } from "@/lib/demo/config";

/** `GET /demo/exit`: leaves the demo and lands on the landing page. */
export function GET() {
  const response = redirectTo("/home");
  response.cookies.delete(DEMO_COOKIE);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
