import Link from "next/link";
import { Check, MoveUpRight } from "lucide-react";
import { formatINR } from "@/lib/catalog";
import { serverApiUrl } from "@/lib/api";
import { StudioLogo } from "@/components/studio-logo";

export default async function OrderConfirmationPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  let order = null;
  try {
    const response = await fetch(serverApiUrl(`api/orders/${encodeURIComponent(orderNumber)}`), { cache: "no-store" });
    if (!response.ok) throw new Error("Order lookup failed.");
    const result = await response.json() as { order: { orderNumber: string; serviceName: string; totalPaise: number; status: string; paymentStatus: string } };
    order = result.order;
  } catch {
    order = null;
  }
  const paymentConfirmed = order && ["PAID", "IN_PRODUCTION", "READY", "COMPLETED"].includes(order.status);
  const paymentPending = order?.status === "PENDING_PAYMENT";

  return (
    <main className="confirmation-shell">
      <section className="confirmation">
        <Link className="brand-lockup" href="/" aria-label="EL's Studio home"><StudioLogo /></Link>
        {order ? <>
          {paymentPending ? <>
          <span className="confirmation-icon"><Check size={23} /></span>
          <p className="eyebrow">Payment pending verification</p>
          <h1>That&apos;s a good<br />start.</h1>
          <p>Your order is created. The studio will confirm payment after checking the GPay/UPI receipt. Returning from a payment app does not confirm payment, so please don&apos;t pay twice.</p>
          <div className="confirmation-order"><span>Order reference</span><strong>{order.orderNumber}</strong></div>
          <div className="confirmation-order"><span>{order.serviceName} · {order.paymentStatus.replaceAll("_", " ")}</span><strong>{formatINR(order.totalPaise / 100)}</strong></div>
          <p>Keep your UPI transaction confirmation until the studio confirms receipt.</p>
          </> : paymentConfirmed ? <>
          <span className="confirmation-icon"><Check size={23} /></span>
          <p className="eyebrow">Payment confirmed</p>
          <h1>That&apos;s a good<br />start.</h1>
          <p>Your payment has been confirmed. We&apos;ll review the order and get in touch if anything needs a quick check before production.</p>
          <div className="confirmation-order"><span>Order reference</span><strong>{order.orderNumber}</strong></div>
          <div className="confirmation-order"><span>{order.serviceName} · {order.status.replaceAll("_", " ")}</span><strong>{formatINR(order.totalPaise / 100)}</strong></div>
          </> : <>
          <p className="eyebrow not-found">Order update</p>
          <h1>Order status:<br />{order.status.replaceAll("_", " ").toLowerCase()}.</h1>
          <p>Contact the studio if you need help with this order or its payment status.</p>
          <div className="confirmation-order"><span>Order reference</span><strong>{order.orderNumber}</strong></div>
          <div className="confirmation-order"><span>{order.serviceName}</span><strong>{formatINR(order.totalPaise / 100)}</strong></div>
          </>}
          <Link className="nav-order" href="/">Back to the studio <MoveUpRight size={15} /></Link>
        </> : <>
          <p className="eyebrow not-found">Order lookup</p>
          <h1>We couldn&apos;t<br />find that order.</h1>
          <p>The reference may be incorrect, or the order is still being processed. Contact the studio if you need help checking your payment.</p>
          <Link className="nav-order" href="/">Back to the studio <MoveUpRight size={15} /></Link>
        </>}
      </section>
    </main>
  );
}