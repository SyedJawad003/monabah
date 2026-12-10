import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SitePageLayout from "../site-page-layout";

export const metadata: Metadata = {
  title: "About us",
  description:
    "Get to know MONABAH: thoughtful everyday bags, considered details, and a focused collection.",
};

export default function AboutPage() {
  return (
    <SitePageLayout>
      <main className="info-page">
        <section className="info-hero about-hero">
          <div className="info-hero__copy">
            <p className="eyebrow">A little about MONABAH</p>
            <h1>Carry what <em>matters.</em></h1>
            <p>
              We believe the best everyday things earn their place. MONABAH
              brings together useful bags and thoughtful details for the
              moments, plans, and places that make up your day.
            </p>
            <Link className="button button--outline" href="/#shop">
              Explore the collection
            </Link>
          </div>
          <div className="about-hero__mark">
            <Image
              src="/monabah-full-logo.png"
              alt="MONABAH — elegance in every detail"
              width={1024}
              height={1024}
              sizes="(max-width: 760px) 55vw, 320px"
            />
          </div>
        </section>

        <section className="about-values">
          <p className="eyebrow">The MONABAH approach</p>
          <h2>Less fuss. <em>More feeling.</em></h2>
          <div className="about-values__grid">
            <article>
              <span>01</span>
              <h3>Made for the everyday</h3>
              <p>
                A focused collection of bags designed to fit naturally into
                everyday routines and the little plans in between.
              </p>
            </article>
            <article>
              <span>02</span>
              <h3>Details that feel just right</h3>
              <p>
                We look for thoughtful shapes, considered accents, and pieces
                that feel personal to carry.
              </p>
            </article>
            <article>
              <span>03</span>
              <h3>Here when you need us</h3>
              <p>
                Have a question about a piece or an order? Our team is happy to
                help.
              </p>
              <Link className="text-link" href="/contact">Get in touch</Link>
            </article>
          </div>
        </section>
      </main>
    </SitePageLayout>
  );
}
