import { clientFetch } from "@app/lib/egress/client";
import type { UserMetadataType } from "@app/types/user";

export async function setUserMetadataFromClient(metadata: UserMetadataType) {
  const res = await clientFetch(
    `/api/user/metadata/${encodeURIComponent(metadata.key)}`,
    {
      method: "POST",
      body: JSON.stringify({ value: metadata.value }),
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  if (!res.ok) {
    const err = await res.json();
    console.error("setUserMetadata error", err);
    throw new Error(`Error setting user metadata: ${err.message}`);
  }

  return;
}

/**
 * Soft HTML escaping that prevents HTML tag injection while preserving
 * apostrophes and other common characters. Only escapes < and > which are
 * the minimal characters needed to prevent HTML tag injection.
 */
export const softHtmlEscape = (str: string): string => {
  return str.replace(/</g, "&lt;").replace(/>/g, "&gt;");
};

export const guessFirstAndLastNameFromFullName = (
  fullName: string
): { firstName: string; lastName: string | null } => {
  const [prefixPart] = fullName.split("@"); // Ignore everything after '@'.
  const nameParts = prefixPart.split(/[\s.]+/); // Split on spaces and dots.

  const [firstName = prefixPart, ...lastName] = nameParts;

  return { firstName, lastName: lastName.join(" ") || null };
};
