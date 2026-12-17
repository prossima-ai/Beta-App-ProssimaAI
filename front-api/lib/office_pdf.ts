import type {
  OfficePdfError,
  OfficePdfResult,
} from "@app/lib/api/files/file_system_ops";
import { assertNever } from "@app/types/shared/utils/assert_never";
import { apiError } from "@front-api/middlewares/utils";
import type { Context } from "hono";

/**
 * Maps an Office→PDF conversion failure to its HTTP response. Shared by the
 * path-based and fileId-based files routes' `?preview=pdf` arms.
 */
export function officePdfErrorResponse(
  ctx: Context,
  e: OfficePdfError
): Response {
  switch (e.code) {
    case "not_found":
      return apiError(ctx, {
        status_code: 404,
        api_error: { type: "file_not_found", message: e.message },
      });

    case "too_large":
      return apiError(ctx, {
        status_code: 413,
        api_error: { type: "invalid_request_error", message: e.message },
      });

    case "unsupported_type":
      return apiError(ctx, {
        status_code: 400,
        api_error: { type: "invalid_request_error", message: e.message },
      });

    case "conversion_failed":
    case "internal":
      return apiError(ctx, {
        status_code: 500,
        api_error: { type: "internal_server_error", message: e.message },
      });

    default:
      return assertNever(e.code);
  }
}

/**
 * Serves a successful Office→PDF conversion as an inline PDF response.
 * RFC 5987: filename= must be ASCII-safe; filename*= carries the UTF-8 encoded name.
 */
export function officePdfSuccessResponse({
  pdfBuffer,
  pdfFileName,
}: OfficePdfResult): Response {
  const asciiFallback = pdfFileName.replace(/[^\x20-\x7E]/g, "_");
  const encodedName = encodeURIComponent(pdfFileName);

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
      "Content-Length": String(pdfBuffer.length),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
