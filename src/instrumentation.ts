import type { Instrumentation } from "next";
import { captureError } from "@/lib/telemetry";

/**
 * Reports server-side errors (render, route handlers, actions) to the
 * telemetry seam. Only the path and route type are passed on: never request
 * headers or cookies. The digest joins this with the client boundary's report.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  const digest =
    typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;
  await captureError(err, {
    source: `server:${context.routeType}`,
    digest,
    // The route template (/patterns/[id]), not the URL: no ids reach the provider.
    route: context.routePath,
  });
};
