"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import MobileMenu from "./mobile-menu";
import {
  addToCart as addProductToCart,
  getCartSnapshot,
  getServerCartSnapshot,
  reconcileCartProducts,
  subscribeToCart,
  updateCartQuantity,
} from "./cart-store";
import {
  formatPrice,
  FREE_SHIPPING_THRESHOLD,
  type Category,
  type Product,
} from "./store-catalog";

type Filter = "All" | Category;

const heroSlides = [
  {
    image: "/hero/monabah-editorial-1.webp",
    desktopImage: "/hero/monabah-editorial-1-desktop.webp",
    mobileImageClass: "hero-slider__image--one",
    alt: "Model carrying a light-toned handbag in a warm, neutral setting",
    eyebrow: "Everyday, considered",
    title: "Carry what",
    accent: "matters.",
    description:
      "Thoughtful bags for the places you go and the moments in between.",
  },
  {
    image: "/hero/monabah-editorial-2.webp",
    desktopImage: "/hero/monabah-editorial-2-desktop.webp",
    mobileImageClass: "hero-slider__image--two",
    alt: "Model carrying a blue handbag on a sunlit city street",
    eyebrow: "Your day, your way",
    title: "Find your",
    accent: "everyday.",
    description:
      "A little detail can make the everyday feel entirely your own.",
  },
  {
    image: "/hero/monabah-editorial-3.webp",
    desktopImage: "/hero/monabah-editorial-3-desktop.webp",
    mobileImageClass: "hero-slider__image--three",
    alt: "Model with a soft pink handbag in a relaxed courtyard",
    eyebrow: "A little more you",
    title: "Make room for",
    accent: "your story.",
    description:
      "Meet the considered collection made to go wherever life takes you.",
  },
];

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function getReducedMotionSnapshot() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function subscribeToReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia(reducedMotionQuery);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getServerReducedMotionSnapshot() {
  return false;
}

function Icon({
  name,
  size = 20,
}: {
  name:
    | "search"
    | "heart"
    | "bag"
    | "arrow"
    | "close"
    | "plus"
    | "minus";
  size?: number;
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "search":
      return (
        <svg {...shared}>
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.2 4.2" />
        </svg>
      );
    case "heart":
      return (
        <svg {...shared}>
          <path d="M20.5 8.7c0 4.1-8.5 10-8.5 10s-8.5-5.9-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z" />
        </svg>
      );
    case "bag":
      return (
        <svg {...shared}>
          <path d="M4.5 8.5h15l1 12h-17l1-12Z" />
          <path d="M9 9V6a3 3 0 0 1 6 0v3" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...shared}>
          <path d="M4.5 12h14" />
          <path d="m13 5.5 6.5 6.5-6.5 6.5" />
        </svg>
      );
    case "close":
      return (
        <svg {...shared}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case "plus":
      return (
        <svg {...shared}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "minus":
      return (
        <svg {...shared}>
          <path d="M5 12h14" />
        </svg>
      );
  }
}

export default function Storefront({
  products,
  collections,
}: {
  products: Product[];
  collections: Category[];
}) {
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot,
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!cartOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cartOpen]);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const collectionFilters: Filter[] = [
    "All",
    ...new Set<Category>(["Bags", ...collections, "Hoodies"]),
  ];
  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
  const shippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD + 0.01 - subtotal);
  useEffect(() => {
    reconcileCartProducts(products);
  }, [products]);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      setActiveHeroSlide((current) => (current + 1) % heroSlides.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = filter === "All" || product.category === filter;
      const matchesSearch =
        !term ||
        `${product.name} ${product.category} ${product.description}`
          .toLowerCase()
          .includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [filter, search, products]);

  function addToCart(product: Product) {
    if (!addProductToCart(product, product.colors[0].name)) {
      setToast("You’ve reached the limit for this item.");
      return;
    }
    setToast(`${product.name} added to your bag`);
  }

  function toggleWishlist(product: Product) {
    const isSaved = wishlist.includes(product.id);
    setWishlist((current) =>
      isSaved
        ? current.filter((id) => id !== product.id)
        : [...current, product.id],
    );
    setToast(
      isSaved
        ? `${product.name} removed from your saved items`
        : `${product.name} saved for later`,
    );
  }

  const orderSummary = cart
    .map((item) => `${item.name}${item.optionLabel ? ` (${item.optionLabel})` : ""} x ${item.quantity} — ${formatPrice(item.price * item.quantity)}`)
    .join("\n");
  const checkoutHref = `mailto:help@monabah.com?subject=${encodeURIComponent("MONABAH order request")}&body=${encodeURIComponent(`Hello MONABAH,\n\nI would like to place an order:\n${orderSummary}\n\nSubtotal: ${formatPrice(subtotal)}\n\nPlease confirm shipping and payment options. Orders over ${formatPrice(FREE_SHIPPING_THRESHOLD)} qualify for complimentary shipping.\n\nName:\nShipping address:\nPhone:`)}`;

  return (
    <main>
      <div className="announcement">
        <span>Complimentary shipping on orders over {formatPrice(FREE_SHIPPING_THRESHOLD)}</span>
        <span className="announcement__sparkle" aria-hidden="true">✦</span>
        <Link href="/contact">A little help? Get in touch</Link>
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
            <a href="#shop">Shop all</a>
            <a href="#shop" onClick={() => setFilter("Bags")}>Bags</a>
            <a href="#shop" onClick={() => setFilter("Hoodies")}>Hoodies</a>
            <Link href="/about">About us</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <div className="header-actions">
            <MobileMenu items={[
              { label: "Shop all", href: "#shop", onClick: () => setFilter("All") },
              { label: "Bags", href: "#shop", onClick: () => setFilter("Bags") },
              { label: "Hoodies", href: "#shop", onClick: () => setFilter("Hoodies") },
              { label: "About us", href: "/about" },
              { label: "Contact", href: "/contact" },
            ]} />
            <button
              className="icon-button"
              type="button"
              aria-label={searchOpen ? "Close search" : "Search products"}
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((open) => !open);
                setSearch("");
              }}
            >
              <Icon name={searchOpen ? "close" : "search"} />
            </button>
            <button
              className="icon-button bag-button"
              type="button"
              aria-label={`Open shopping bag, ${cartCount} items`}
              onClick={() => setCartOpen(true)}
            >
              <Icon name="bag" />
              <span className="bag-count">{cartCount}</span>
            </button>
          </div>
        </div>
        {searchOpen && (
          <div className="search-panel">
            <label htmlFor="store-search">Find your everyday</label>
            <div className="search-field">
              <Icon name="search" size={18} />
              <input
                id="store-search"
                autoFocus
                type="search"
                placeholder="Search bags"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setFilter("All");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
                    setSearchOpen(false);
                  }
                }}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
            <p>Search results update as you type.</p>
          </div>
        )}
      </header>

      <section
        className="hero-slider"
        aria-label="MONABAH featured collection"
        aria-roledescription="carousel"
      >
        <div
          className="hero-slider__track"
          style={{ transform: `translateX(-${(activeHeroSlide * 100) / heroSlides.length}%)` }}
        >
          {heroSlides.map((slide, index) => (
            <div
              className={`hero-slider__image ${slide.mobileImageClass}${index === activeHeroSlide ? " is-active" : ""}`}
              key={slide.image}
              aria-hidden={index !== activeHeroSlide}
            >
              <picture className="hero-slider__picture">
                <source media="(min-width: 621px)" srcSet={slide.desktopImage} />
                <Image
                  src={slide.image}
                  alt={slide.alt}
                  fill
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  sizes="100vw"
                  unoptimized
                />
              </picture>
            </div>
          ))}
        </div>
        <div className="hero-slider__shade" />
        <div className="hero-slider__inner">
          <div
            className="hero-slider__copy"
            aria-live="polite"
            key={activeHeroSlide}
          >
            <p className="eyebrow"><span /> {heroSlides[activeHeroSlide].eyebrow}</p>
            <h1 id="hero-title">
              {heroSlides[activeHeroSlide].title}
              <br />
              <em>{heroSlides[activeHeroSlide].accent}</em>
            </h1>
            <p className="hero-slider__description">
              {heroSlides[activeHeroSlide].description}
            </p>
            <a className="button button--dark" href="#shop">
              Shop the collection <Icon name="arrow" size={17} />
            </a>
          </div>
        </div>
        <div className="hero-slider__dots" role="group" aria-label="Choose a slide">
          {heroSlides.map((slide, index) => (
            <button
              className={index === activeHeroSlide ? "is-active" : ""}
              type="button"
              key={slide.image}
              aria-label={`Show slide ${index + 1}: ${slide.eyebrow}`}
              aria-pressed={index === activeHeroSlide}
              onClick={() => setActiveHeroSlide(index)}
            />
          ))}
        </div>
      </section>

      <section className="service-strip" aria-label="Shopping information">
        <div><span className="service-mark">✦</span><p>Thoughtful everyday essentials</p></div>
        <div><span className="service-mark">01</span><p>Complimentary shipping over {formatPrice(FREE_SHIPPING_THRESHOLD)}</p></div>
        <div><span className="service-mark">♡</span><p>Here when you need us</p></div>
      </section>

      <section className="shop-section" id="shop">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Good things, made useful</p>
            <h2>Find your <em>favourite.</em></h2>
          </div>
          <p className="section-intro">A considered collection for the everyday.</p>
        </div>

        <div className="shop-controls">
          <div className="filter-tabs" role="group" aria-label="Filter products">
            {collectionFilters.map((option) => (
              <button
                className={filter === option ? "is-active" : ""}
                type="button"
                key={option}
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <p>{filter === "Hoodies" ? "Coming soon" : `${visibleProducts.length} ${visibleProducts.length === 1 ? "piece" : "pieces"}`}</p>
        </div>

        {filter === "Hoodies" ? (
          <div className="coming-soon">
            <p className="eyebrow">A new collection is on its way</p>
            <h3>Hoodies are <em>coming soon.</em></h3>
            <p>We’re putting the finishing touches on our next collection. In the meantime, explore the MONABAH bag edit.</p>
            <button type="button" className="button button--dark" onClick={() => { setFilter("Bags"); setSearch(""); }}>
              Shop bags <Icon name="arrow" size={17} />
            </button>
          </div>
        ) : visibleProducts.length ? (
          <div className="product-grid">
            {visibleProducts.map((product) => {
              const isSaved = wishlist.includes(product.id);
              return (
                <article className="product-card" key={product.id}>
                  <div className="product-image">
                  <Link
                    className="product-card__link"
                    href={`/products/${product.id}`}
                    aria-label={`View ${product.name}`}
                  >
                    <Image
                      src={product.image}
                      alt={product.imageAlt}
                      fill
                      sizes="(max-width: 600px) 50vw, (max-width: 980px) 33vw, 25vw"
                    />
                  </Link>
                    {!product.inStock ? (
                      <span className="product-badge">Sold out</span>
                    ) : product.badge ? (
                      <span className="product-badge">{product.badge}</span>
                    ) : null}
                    <button
                      className={`wishlist-button ${isSaved ? "is-saved" : ""}`}
                      type="button"
                      aria-label={isSaved ? `Remove ${product.name} from saved items` : `Save ${product.name}`}
                      aria-pressed={isSaved}
                      onClick={() => toggleWishlist(product)}
                    >
                      <Icon name="heart" size={18} />
                    </button>
                    <button
                      className="quick-add"
                      type="button"
                      disabled={!product.inStock}
                      onClick={() => addToCart(product)}
                    >
                      {product.inStock ? <>Add to bag <Icon name="plus" size={15} /></> : "Sold out"}
                    </button>
                  </div>
                  <div className="product-details">
                    <div>
                      <p className="product-category">{product.category}</p>
                      <h3><Link href={`/products/${product.id}`}>{product.name}</Link></h3>
                      <p className="product-description">{product.description}</p>
                    </div>
                    <span className="product-price">{formatPrice(product.price)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="no-results">
            <p>No pieces found for “{search}”.</p>
            <button type="button" onClick={() => { setSearch(""); setFilter("All"); }}>
              Clear search
            </button>
          </div>
        )}
      </section>

      <section className="about-section" id="about">
        <div className="about-mark">
          <Image
            className="about-mark__logo"
            src="/monabah-full-logo.png"
            alt="MONABAH — elegance in every detail"
            width={1024}
            height={1024}
            sizes="(max-width: 760px) 48vw, 245px"
          />
        </div>
        <div className="about-copy">
          <p className="eyebrow">The MONABAH approach</p>
          <h2>Less fuss.<br /><em>More feeling.</em></h2>
          <p>
            We believe the best everyday things earn their place. So we keep
            our collection focused on useful bags, with details that feel just right.
          </p>
          <a className="text-link" href="#shop">Meet the collection <Icon name="arrow" size={16} /></a>
        </div>
        <div className="about-note">
          <span>01 / 02</span>
          <p>Made for the little moments, and all the places in between.</p>
        </div>
      </section>

      <section className="help-section" id="help">
        <div>
          <p className="eyebrow">A real person, just an email away</p>
          <h2>Need a hand?</h2>
          <p>          Questions about a bag or an order? We’d love to hear from you.</p>
        </div>
        <a className="button button--outline" href="mailto:help@monabah.com">
          Email MONABAH <Icon name="arrow" size={17} />
        </a>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Link className="footer-logo" href="/" aria-label="MONABAH home">
              <Image src="/monabah-logo.png" alt="MONABAH" width={112} height={112} sizes="112px" />
            </Link>
            <p>Carry what matters.<br />Leave room for the rest.</p>
          </div>
          <div className="footer-column">
            <h3>Shop</h3>
            <a href="#shop" onClick={() => setFilter("Bags")}>Bags</a>
            <a href="#shop" onClick={() => setFilter("Hoodies")}>Hoodies</a>
            <a href="#shop" onClick={() => setFilter("All")}>All pieces</a>
          </div>
          <div className="footer-column">
            <h3>We can help</h3>
            <Link href="/about">About us</Link>
            <Link href="/contact">Contact us</Link>
            <a href="#help">Shipping information</a>
            <a href="#help">Order questions</a>
          </div>
          <div className="footer-note">
            <span>✦</span>
            <p>Thoughtful things, for wherever.</p>
            <a href="mailto:help@monabah.com">help@monabah.com</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} MONABAH</span>
          <span>Designed for the everyday.</span>
        </div>
      </footer>

      {cartOpen && (
        <div className="drawer-layer">
          <button
            className="drawer-scrim"
            type="button"
            aria-label="Close shopping bag"
            onClick={() => setCartOpen(false)}
          />
          <aside
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
          >
            <div className="cart-drawer__header">
              <div>
                <p className="eyebrow">Your MONABAH edit</p>
                <h2 id="cart-title">Your bag <span>({cartCount})</span></h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Close shopping bag"
                onClick={() => setCartOpen(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            {cart.length ? (
              <>
                <div className="shipping-progress">
                  <p>
                    {shippingRemaining
                      ? `You’re ${formatPrice(shippingRemaining)} away from complimentary shipping.`
                      : "You’ve unlocked complimentary shipping."}
                  </p>
                  <span><i style={{ width: `${Math.min(100, (subtotal / (FREE_SHIPPING_THRESHOLD + 0.01)) * 100)}%` }} /></span>
                </div>
                <div className="cart-items">
                  {cart.map((item) => (
                    <article className="cart-item" key={`${item.id}-${item.optionLabel}`}>
                      <div className="cart-item__image">
                        <Image src={item.image} alt={item.imageAlt} fill sizes="100px" />
                      </div>
                      <div className="cart-item__info">
                        <p>{item.category}</p>
                        <h3>{item.name}</h3>
                        <strong>{formatPrice(item.price)}</strong>
                        {item.optionLabel && <p className="cart-item__option">{item.optionLabel}</p>}
                        <div className="quantity-control">
                          <button
                            type="button"
                            aria-label={`Remove one ${item.name}`}
                            onClick={() => updateCartQuantity(item.id, item.optionLabel, -1)}
                          >
                            <Icon name="minus" size={13} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Add one ${item.name}`}
                            disabled={item.quantity >= Math.min(99, item.stock)}
                            onClick={() => updateCartQuantity(item.id, item.optionLabel, 1)}
                          >
                            <Icon name="plus" size={13} />
                          </button>
                        </div>
                      </div>
                      <strong className="cart-item__total">{formatPrice(item.price * item.quantity)}</strong>
                    </article>
                  ))}
                </div>
                <div className="cart-drawer__footer">
                  <div className="cart-subtotal">
                    <span>Subtotal</span>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>
                  <p>Shipping and any applicable taxes are confirmed with your order.</p>
                  <a
                    className="button button--dark checkout-button"
                    href={checkoutHref}
                  >
                    Request order by email <Icon name="arrow" size={17} />
                  </a>
                  <p className="checkout-note">
                    Secure online payment is not connected yet. We’ll confirm shipping and payment by email.
                  </p>
                  <button
                    className="continue-shopping"
                    type="button"
                    onClick={() => setCartOpen(false)}
                  >
                    Keep browsing
                  </button>
                </div>
              </>
            ) : (
              <div className="cart-empty">
                <span className="cart-empty__icon"><Icon name="bag" size={27} /></span>
                <h3>Your bag is taking a breather.</h3>
                <p>Find something lovely to bring along.</p>
                <button
                  className="button button--dark"
                  type="button"
                  onClick={() => setCartOpen(false)}
                >
                  Explore the collection <Icon name="arrow" size={17} />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {toast && <div className="toast-message" role="status" aria-live="polite">{toast}</div>}
    </main>
  );
}
