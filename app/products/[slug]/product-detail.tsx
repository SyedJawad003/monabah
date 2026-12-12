"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import MobileMenu from "../../mobile-menu";
import {
  addToCart,
  getCartSnapshot,
  getServerCartSnapshot,
  reconcileCartProducts,
  subscribeToCart,
  updateCartQuantity,
} from "../../cart-store";
import {
  formatPrice,
  FREE_SHIPPING_THRESHOLD,
  paymentMethods,
  type PaymentMethod,
  type Product,
} from "../../store-catalog";

function ArrowIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 12h14" />
      <path d="m13 5.5 6.5 6.5-6.5 6.5" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 8.5h15l1 12h-17l1-12Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export default function ProductDetail({
  product,
  products,
}: {
  product: Product;
  products: Product[];
}) {
  const router = useRouter();
  const cart = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot,
  );
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_on_delivery");
  const [selectedGalleryImage, setSelectedGalleryImage] = useState({
    productId: product.id,
    index: 0,
  });

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const isHoodie = product.category === "Hoodies";
  const selectedColor = product.colors[0];
  const isOutOfStock = !product.inStock;
  const currentProductQuantity = cart
    .filter((item) => item.id === product.id)
    .reduce((total, item) => total + item.quantity, 0);
  const maximumAddQuantity = Math.min(99, Math.max(0, product.stock - currentProductQuantity));
  const gallery = [
    { image: product.image, imageAlt: product.imageAlt },
    ...(product.gallery ?? []),
  ];
  const selectedGalleryImageIndex =
    selectedGalleryImage.productId === product.id ? selectedGalleryImage.index : 0;
  const activeImage = gallery[selectedGalleryImageIndex] ?? {
    image: product.image,
    imageAlt: product.imageAlt,
  };
  const variant = [selectedSize && `Size ${selectedSize}`, selectedColor.name]
    .filter(Boolean)
    .join(" · ");

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    reconcileCartProducts(products);
  }, [products]);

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

  function addSelectedToCart(openCart = false) {
    if (isOutOfStock) {
      setNotice("This piece is currently sold out.");
      return;
    }

    if (isHoodie && !selectedSize) {
      setNotice("Choose a size before adding this hoodie to your bag.");
      return;
    }

    if (!addToCart(product, variant, quantity)) {
      setNotice("You’ve reached the limit for this item.");
      return;
    }

    setNotice(`${product.name} added to your bag`);
    if (openCart) router.push(`/checkout?payment=${paymentMethod}`);
  }

  return (
    <main className="product-page">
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
            <Link href="/#shop">Shop all</Link>
            <Link href="/#shop">Bags</Link>
            <Link href="/#shop">Hoodies</Link>
            <Link href="/about">About us</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <div className="header-actions">
            <MobileMenu items={[
              { label: "Shop all", href: "/#shop" },
              { label: "Bags", href: "/#shop" },
              { label: "Hoodies", href: "/#shop" },
              { label: "About us", href: "/about" },
              { label: "Contact", href: "/contact" },
            ]} />
            <button
              className="icon-button bag-button"
              type="button"
              aria-label={`Open shopping bag, ${cartCount} items`}
              onClick={() => setCartOpen(true)}
            >
              <BagIcon />
              <span className="bag-count">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="product-breadcrumb">
        <Link href="/">Home</Link><span>/</span><Link href="/#shop">Shop</Link><span>/</span>
        <span>{product.category}</span><span>/</span><span aria-current="page">{product.name}</span>
      </div>

      <section className="product-detail">
        <div className="product-gallery">
          <div className="product-gallery__main">
            <Image
              src={activeImage.image}
              alt={activeImage.imageAlt}
              fill
              priority
              sizes="(max-width: 760px) 100vw, 55vw"
            />
            {product.badge && <span className="product-gallery__badge">{product.badge}</span>}
          </div>
          {gallery.length > 1 && (
            <div className="product-gallery__thumbnails" role="group" aria-label="Product images">
              {gallery.map((image, index) => (
                <button
                  className={index === selectedGalleryImageIndex ? "product-gallery__thumbnail is-active" : "product-gallery__thumbnail"}
                  type="button"
                  key={image.image}
                  aria-label={`View image ${index + 1} of ${gallery.length}`}
                  aria-pressed={index === selectedGalleryImageIndex}
                  onClick={() => setSelectedGalleryImage({ productId: product.id, index })}
                >
                  <Image src={image.image} alt="" fill sizes="76px" />
                </button>
              ))}
            </div>
          )}
          <div className="product-gallery__caption">
            <span>THE MONABAH EDIT</span>
            <span>Thoughtful things, for wherever.</span>
          </div>
        </div>

        <div className="product-info">
          <p className="eyebrow">{product.category} <span>·</span> MONABAH essentials</p>
          <h1>{product.name}</h1>
          <p className="product-detail__description">{product.description}</p>
          <p className="product-detail__price">{formatPrice(product.price)}</p>
          {isOutOfStock && <p className="product-stock-status">Currently sold out.</p>}
          {!isOutOfStock && maximumAddQuantity === 0 && (
            <p className="product-stock-status">You already have all available stock in your bag.</p>
          )}
          <p className="product-detail__shipping">
            Shipping is confirmed with your order. Orders over {formatPrice(FREE_SHIPPING_THRESHOLD)} qualify for complimentary shipping.
          </p>

          <div className="product-option">
            <div className="product-option__heading">
              <span>{isHoodie ? "Choose your size" : "Colour"}</span>
              {isHoodie && (
                <button type="button" onClick={() => setNotice("For help choosing, email help@monabah.com.")}>
                  Size help
                </button>
              )}
            </div>
            {isHoodie ? (
              <div className="size-options" role="group" aria-label="Choose hoodie size">
                {["S", "M", "L", "XL"].map((size) => (
                  <button
                    className={selectedSize === size ? "is-selected" : ""}
                    key={size}
                    type="button"
                    aria-pressed={selectedSize === size}
                    onClick={() => setSelectedSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
            ) : (
              <div className="color-option">
                <span className="color-swatch" style={{ backgroundColor: selectedColor.value }} />
                <span>{selectedColor.name}</span>
              </div>
            )}
          </div>

          {isHoodie && (
            <div className="product-option product-option--color">
              <div className="product-option__heading"><span>Colour</span></div>
              <div className="color-option">
                <span className="color-swatch" style={{ backgroundColor: selectedColor.value }} />
                <span>{selectedColor.name}</span>
              </div>
            </div>
          )}

          <div className="product-purchase">
            <div className="quantity-picker" aria-label="Quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >−</button>
              <span>{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= maximumAddQuantity}
                onClick={() => setQuantity((current) => Math.min(maximumAddQuantity, current + 1))}
              >+</button>
            </div>
            <button
              className="button button--outline product-add"
              type="button"
              disabled={isOutOfStock || quantity > maximumAddQuantity}
              onClick={() => addSelectedToCart()}
            >
              {isOutOfStock ? "Sold out" : <>Add to bag <BagIcon /></>}
            </button>
          </div>
          <button
            className="button button--dark product-buy-now"
            type="button"
            disabled={isOutOfStock || quantity > maximumAddQuantity}
            onClick={() => addSelectedToCart(true)}
          >
            {isOutOfStock ? "Sold out" : <>Buy it now <ArrowIcon /></>}
          </button>

          <fieldset className="product-payment-picker">
            <legend>Payment method</legend>
            {paymentMethods.map((method) => (
              <label key={method}>
                <input
                  type="radio"
                  name="product-payment-method"
                  value={method}
                  checked={paymentMethod === method}
                  onChange={() => setPaymentMethod(method)}
                />
                <span>
                  {method === "cash_on_delivery"
                    ? "Cash on delivery"
                    : method === "bank_transfer"
                      ? "Bank transfer"
                      : "Easypaisa"}
                </span>
              </label>
            ))}
            {paymentMethod !== "cash_on_delivery" && (
              <p>Transfer instructions will be shared after you place your order.</p>
            )}
          </fieldset>

          <div className="product-assurances">
            <span>✦ Considered everyday design</span>
            <span>✦ Questions? <Link href="/contact">We’re here to help</Link></span>
          </div>

          <div className="product-accordions">
            <details open>
              <summary>About this piece <span>+</span></summary>
              <p>{product.description} Made to feel at home in your everyday routine.</p>
              <ul>{product.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
            </details>
            <details>
              <summary>Shipping &amp; delivery <span>+</span></summary>
              <p>Shipping and delivery timing will be confirmed when we reply to your order request. Orders over {formatPrice(FREE_SHIPPING_THRESHOLD)} qualify for complimentary shipping.</p>
            </details>
            <details>
              <summary>Care &amp; returns <span>+</span></summary>
              <p>Need care advice or want to ask about a return? <Link href="/contact">Contact our team</Link> and we’ll be happy to help.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="product-perks" aria-label="MONABAH shopping notes">
        <div><span>01</span><p>Thoughtful everyday pieces</p></div>
        <div><span>02</span><p>Complimentary shipping over {formatPrice(FREE_SHIPPING_THRESHOLD)}</p></div>
        <div><span>03</span><p>Personal help, whenever you need it</p></div>
      </section>

      <section className="related-products">
        <div className="section-heading">
          <div><p className="eyebrow">A few more good things</p><h2>Keep <em>looking.</em></h2></div>
          <Link className="text-link" href="/#shop">Shop all <ArrowIcon /></Link>
        </div>
        <div className="related-products__grid">
          {products.filter((item) => item.id !== product.id).slice(0, 3).map((item) => (
            <Link className="related-card" href={`/products/${item.id}`} key={item.id}>
              <span className="related-card__image">
                <Image src={item.image} alt={item.imageAlt} fill sizes="(max-width: 600px) 70vw, 25vw" />
              </span>
              <span className="related-card__meta">{item.category}</span>
              <span className="related-card__name">{item.name}</span>
              <span className="related-card__price">{formatPrice(item.price)}</span>
            </Link>
          ))}
        </div>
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
            <h3>Shop</h3><Link href="/#shop">Bags</Link><Link href="/#shop">Hoodies</Link><Link href="/#shop">All pieces</Link>
          </div>
          <div className="footer-column">
            <h3>We can help</h3><Link href="/about">About us</Link><Link href="/contact">Contact us</Link><a href="mailto:help@monabah.com">help@monabah.com</a>
          </div>
          <div className="footer-note"><span>✦</span><p>Thoughtful things, for wherever.</p><a href="mailto:help@monabah.com">help@monabah.com</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} MONABAH</span><span>Designed for the everyday.</span></div>
      </footer>

      {notice && <div className="toast-message" role="status" aria-live="polite">{notice}</div>}

      {cartOpen && (
        <div className="drawer-layer">
          <button className="drawer-scrim" type="button" aria-label="Close shopping bag" onClick={() => setCartOpen(false)} />
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="product-cart-title">
            <div className="cart-drawer__header">
              <div><p className="eyebrow">Your MONABAH edit</p><h2 id="product-cart-title">Your bag <span>({cartCount})</span></h2></div>
              <button className="icon-button" type="button" aria-label="Close shopping bag" onClick={() => setCartOpen(false)}><CloseIcon /></button>
            </div>
            {cart.length ? (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <article className="cart-item" key={`${item.id}-${item.optionLabel}`}>
                      <div className="cart-item__image"><Image src={item.image} alt={item.imageAlt} fill sizes="100px" /></div>
                      <div className="cart-item__info">
                        <p>{item.category}</p><h3>{item.name}</h3>
                        {item.optionLabel && <p className="cart-item__option">{item.optionLabel}</p>}
                        <strong>{formatPrice(item.price)}</strong>
                        <div className="quantity-control">
                          <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => updateCartQuantity(item.id, item.optionLabel, -1)}>−</button>
                          <span>{item.quantity}</span>
                          <button type="button" aria-label={`Add one ${item.name}`} disabled={item.quantity >= Math.min(99, item.stock)} onClick={() => updateCartQuantity(item.id, item.optionLabel, 1)}>+</button>
                        </div>
                      </div>
                      <strong className="cart-item__total">{formatPrice(item.price * item.quantity)}</strong>
                    </article>
                  ))}
                </div>
                <div className="cart-drawer__footer">
                  <div className="cart-subtotal"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
                  <p>Shipping and any applicable taxes are confirmed with your order.</p>
                  <Link className="button button--dark checkout-button" href="/checkout" onClick={() => setCartOpen(false)}>Proceed to checkout <ArrowIcon /></Link>
                  <p className="checkout-note">Cash on delivery, bank transfer, and Easypaisa are available.</p>
                  <button className="continue-shopping" type="button" onClick={() => setCartOpen(false)}>Keep browsing</button>
                </div>
              </>
            ) : (
              <div className="cart-empty">
                <span className="cart-empty__icon"><BagIcon /></span><h3>Your bag is taking a breather.</h3>
                <p>Find something lovely to bring along.</p>
                <button className="button button--dark" type="button" onClick={() => setCartOpen(false)}>Keep looking <ArrowIcon /></button>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
