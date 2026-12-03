import Link from "next/link";

export default function NotFound() {
  return (
    <div className="border-b border-line bg-paper">
      <div className="container-site flex min-h-[52vh] flex-col justify-center py-14">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
          404 · Not found
        </p>
        <h1 className="mt-2 max-w-[22ch] text-[32px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[40px]">
          This page is not in the vault.
        </h1>
        <p className="mt-3 max-w-[54ch] text-[13.5px] leading-7 text-body">
          The address may be mistyped, or the page may have moved. Product facts,
          documentation and downloads all start from the pages below.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/" className="btn-primary">
            Return home
          </Link>
          <Link href="/docs" className="btn-secondary">
            Documentation
          </Link>
          <Link href="/contact" className="btn-ghost">
            Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
