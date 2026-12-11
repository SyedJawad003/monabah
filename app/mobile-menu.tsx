"use client";

import Link from "next/link";
import { useId, useState } from "react";

export type MobileMenuItem = {
  label: string;
  href: string;
  onClick?: () => void;
};

export default function MobileMenu({ items }: { items: readonly MobileMenuItem[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();

  return (
    <div className="mobile-menu">
      <button
        className="mobile-menu__toggle icon-button"
        type="button"
        aria-label={isOpen ? "Close menu" : "Open menu"}
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <svg
          aria-hidden="true"
          focusable="false"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d={isOpen ? "m6 6 12 12M18 6 6 18" : "M4 6h16M4 12h16M4 18h16"} />
        </svg>
      </button>
      <nav
        id={menuId}
        className="mobile-menu__panel"
        aria-label="Mobile navigation"
        hidden={!isOpen}
      >
        {items.map((item) => (
          <Link
            href={item.href}
            key={item.label}
            onClick={() => {
              item.onClick?.();
              setIsOpen(false);
            }}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
