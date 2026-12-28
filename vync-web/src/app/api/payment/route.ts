import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ status: 404 });

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID;
    if (!secretKey || !priceId) {
      console.error("STRIPE_SECRET_KEY / STRIPE_PRICE_ID not set");
      return NextResponse.json({
        status: 503,
        message: "Payments are not available yet",
      });
    }

    const session = await new Stripe(secretKey).checkout.sessions.create({
      mode: "subscription",
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${process.env.NEXT_PUBLIC_HOST_URL}/payment?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_HOST_URL}/payment?cancel=true`,
    });

    return NextResponse.json({
      status: 200,
      session_url: session.url,
      customer_id: session.customer,
    });
  } catch (error) {
    console.error("Payment session failed:", error);
    return NextResponse.json({ status: 500, message: "Could not start payment" });
  }
}
