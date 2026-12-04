import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DownloadAccess } from "@/components/DownloadAccess";
import { getSessionUser } from "@/lib/auth";
import {
  DOWNLOAD_INVALID_COPY,
  downloadFailureCopy,
  findDownloadToken,
  isDownloadTokenFormat,
  strictAccountLockEnabled,
  tokenState,
} from "@/lib/downloadTokens";
import { maskEmail } from "@/lib/mask";
import { getUserById } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure download",
  description: "Confirm the purchasing account to download WhizPoint ID.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function Unavailable({ copy }: { copy: typeof DOWNLOAD_INVALID_COPY }) {
  return (
    <DownloadAccess mode="unavailable" copy={copy} accountHref="/account" />
  );
}

export default async function UnlockPage({
  searchParams,
}: {
  searchParams: { token?: string | string[] };
}) {
  const tokenValue = Array.isArray(searchParams.token)
    ? searchParams.token[0]
    : searchParams.token || "";

  if (!tokenValue || !isDownloadTokenFormat(tokenValue)) {
    return <Unavailable copy={DOWNLOAD_INVALID_COPY} />;
  }

  const token = await findDownloadToken(tokenValue);
  if (!token) {
    return <Unavailable copy={DOWNLOAD_INVALID_COPY} />;
  }

  const state = tokenState(token);
  const lockEnabled = await strictAccountLockEnabled();
  const user = await getSessionUser();

  if (state.valid && (!lockEnabled || (user && user.id === token.user_id))) {
    redirect(`/api/download/${encodeURIComponent(tokenValue)}`);
  }

  if (state.reason !== "ok") {
    return <Unavailable copy={downloadFailureCopy(state.reason)} />;
  }

  const owner = await getUserById(token.user_id);
  if (!owner) {
    return <Unavailable copy={DOWNLOAD_INVALID_COPY} />;
  }

  return (
    <DownloadAccess
      mode="unlock"
      token={tokenValue}
      ownerEmailMasked={maskEmail(owner.email)}
      currentEmail={user?.email ?? null}
      releaseLabel={`WhizPoint ID ${token.release_version}`}
      filename={token.release_filename}
    />
  );
}
