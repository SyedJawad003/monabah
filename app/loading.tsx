import Image from "next/image";

export default function Loading() {
  return (
    <main className="store-loader" role="status" aria-label="Loading MONABAH">
      <div className="store-loader__content">
        <Image
          className="store-loader__logo"
          src="/monabah-full-logo.png"
          alt="MONABAH — elegance in every detail"
          width={1024}
          height={1024}
          priority
        />
        <p>Thoughtfully yours, in just a moment.</p>
        <span className="store-loader__indicator" aria-hidden="true" />
      </div>
    </main>
  );
}
