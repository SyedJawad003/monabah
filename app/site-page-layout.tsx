import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import MobileMenu from "./mobile-menu";

export default function SitePageLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="announcement">
        <span>Thoughtful everyday pieces from MONABAH</span>
        <span className="announcement__sparkle" aria-hidden="true">✦</span>
        <Link href="/contact">Get in touch</Link>
      </div>
      <header className="site-header">
        <div className="site-header__inner">
          <Link className="brand-logo" href="/" aria-label="MONABAH home">
            <Image
              className="brand-logo__image"
              src="/monabah-wordmark.png"
              alt="MONABAH"
              width={783}
              height={87}
              priority
              sizes="180px"
              unoptimized
            />
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/#shop">Shop</Link>
            <Link href="/about">About us</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <MobileMenu items={[
            { label: "Shop", href: "/#shop" },
            { label: "About us", href: "/about" },
            { label: "Contact", href: "/contact" },
          ]} />
        </div>
      </header>
      {children}
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Link className="footer-logo" href="/" aria-label="MONABAH home">
              <Image src="/monabah-logo.png" alt="MONABAH" width={112} height={112} sizes="112px" />
            </Link>
            <p>Carry what matters.<br />Leave room for the rest.</p>
          </div>
          <div className="footer-column">
            <h3>Explore</h3>
            <Link href="/#shop">Shop all</Link>
            <Link href="/about">About us</Link>
          </div>
          <div className="footer-column">
            <h3>We can help</h3>
            <Link href="/contact">Contact us</Link>
            <a href="mailto:help@monabah.com">help@monabah.com</a>
          </div>
          <div className="footer-note">
            <span>✦</span>
            <p>Thoughtful things, for wherever.</p>
            <a href="https://wa.me/923312474293">WhatsApp MONABAH</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© MONABAH</span>
          <span>Designed for the everyday.</span>
        </div>
      </footer>
    </>
  );
}
