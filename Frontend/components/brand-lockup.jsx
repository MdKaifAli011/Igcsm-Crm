import Link from "next/link";
import Image from "next/image";

export function BrandLockup({ className = "" }) {
  return (
    <Link href="/login" className={`brand-lockup ${className}`} aria-label="IGCSM Foundation">
      <Image
        src="/images/igcsm-foundation-logo.png"
        alt="IGCSM Foundation logo"
        width={1541}
        height={1020}
        className="brand-lockup-image"
      />
    </Link>
  );
}
