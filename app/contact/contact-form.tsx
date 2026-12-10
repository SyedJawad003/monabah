"use client";

import type { FormEvent } from "react";

function sendToWhatsApp(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const text = [
    "Hello MONABAH,",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    "",
    "Message:",
    message,
  ].join("\n");

  window.location.assign(
    `https://wa.me/923312474293?text=${encodeURIComponent(text)}`,
  );
}

export default function ContactForm() {
  return (
    <form
      className="contact-form"
      onSubmit={sendToWhatsApp}
    >
      <label>
        Your name
        <input name="name" type="text" autoComplete="name" required />
      </label>
      <label>
        Email address
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        How can we help?
        <textarea name="message" rows={6} required />
      </label>
      <button className="button button--dark" type="submit">
        Continue to WhatsApp
      </button>
      <p className="contact-form__note">
        WhatsApp will open with your message ready to review and send.
      </p>
    </form>
  );
}
