import {
  createCustomerOrder,
  OrderSubmissionError,
  type CustomerOrderInput,
} from "@/app/store-data";
import { paymentMethods, type PaymentMethod } from "@/app/store-catalog";
import { sendOrderConfirmationEmail } from "@/app/lib/email";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, maximum: number) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return paymentMethods.some((method) => method === value);
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Please enter valid checkout details.", 400);
  }
  if (!isRecord(body)) return errorResponse("Please enter valid checkout details.", 400);

  const fullName = text(body.fullName, 120);
  const email = text(body.email, 180).toLowerCase();
  const phone = text(body.phone, 50);
  const streetAddress = text(body.streetAddress, 450);
  const city = text(body.city, 100);
  const postalCode = text(body.postalCode, 20);
  const paymentMethod = body.paymentMethod;
  if (
    fullName.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    phone.length < 5 ||
    streetAddress.length < 5 ||
    city.length < 2 ||
    !isPaymentMethod(paymentMethod)
  ) {
    return errorResponse("Complete your name, valid email, phone, street address, city, and payment method.", 400);
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 25) {
    return errorResponse("Your bag must contain between 1 and 25 items to check out.", 400);
  }

  const items: CustomerOrderInput["items"] = [];
  for (const entry of body.items) {
    if (
      !isRecord(entry) ||
      typeof entry.productSlug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.productSlug) ||
      !Number.isSafeInteger(entry.quantity) ||
      Number(entry.quantity) < 1 ||
      Number(entry.quantity) > 99
    ) {
      return errorResponse("A product or quantity in your bag is invalid. Please review your bag.", 400);
    }
    const optionLabel = text(entry.optionLabel, 80);
    items.push({
      productSlug: entry.productSlug,
      quantity: Number(entry.quantity),
      optionLabel,
    });
  }

  try {
    const createdOrder = await createCustomerOrder({
      fullName,
      email,
      phone,
      streetAddress,
      city,
      postalCode,
      paymentMethod,
      items,
    });
    let confirmationEmailSent = false;
    try {
      await sendOrderConfirmationEmail(createdOrder);
      confirmationEmailSent = true;
    } catch (emailError) {
      console.error("Order confirmation email could not be sent.", {
        orderCode: createdOrder.orderId,
        reason: emailError instanceof Error ? emailError.message : "Unknown email error.",
      });
    }
    return Response.json({
      orderId: createdOrder.orderId,
      trackingToken: createdOrder.trackingToken,
      confirmationEmailSent,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderSubmissionError) {
      return errorResponse(error.message, error.status);
    }
    console.error("Could not place storefront order:", error);
    return errorResponse("We couldn’t place your order right now. Please try again.", 500);
  }
}
