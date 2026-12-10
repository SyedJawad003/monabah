import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "./contact-form";
import SitePageLayout from "../site-page-layout";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Contact MONABAH by WhatsApp or email for help with products and orders.",
};

export default function ContactPage() {
  return (
    <SitePageLayout>
      <main className="info-page">
        <section className="contact-heading">
          <p className="eyebrow">We’re happy to help</p>
          <h1>Let’s talk.</h1>
          <p>
            Questions about a bag or an order? Send us a message on WhatsApp or
            email us directly.
          </p>
        </section>
        <section className="contact-content">
          <div className="contact-details">
            <div>
              <p className="eyebrow">WhatsApp</p>
              <h2>Message us directly</h2>
              <a href="https://wa.me/923312474293">03312474293</a>
              <p>Use the form and we’ll prepare your message in WhatsApp.</p>
            </div>
            <div>
              <p className="eyebrow">Email</p>
              <h2>Prefer email?</h2>
              <a href="mailto:help@monabah.com">help@monabah.com</a>
            </div>
            <Link className="text-link" href="/about">More about MONABAH</Link>
          </div>
          <ContactForm />
        </section>
      </main>
    </SitePageLayout>
  );
}
