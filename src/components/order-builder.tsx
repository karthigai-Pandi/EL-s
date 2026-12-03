"use client";

import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LoaderCircle, LockKeyhole, MessageCircle, Plus, Minus, ShieldCheck, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { finishOptions, formatINR, type ServiceView } from "@/lib/catalog";
import { clientApiUrl } from "@/lib/api";

type UpiCheckout = {
  orderNumber: string;
  amount: string;
  currency: "INR";
  upiId: string;
  payeeName: string;
  upiUri: string;
  paymentStatus: "AWAITING_MANUAL_CONFIRMATION";
};

function androidGpayIntent(upiUri: string) {
  const query = upiUri.replace(/^upi:\/\/pay\?/, "");
  const fallback = encodeURIComponent(upiUri);
  return `intent://pay?${query}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;S.browser_fallback_url=${fallback};end`;
}

export function OrderBuilder({ services }: { services: ServiceView[] }) {
  const router = useRouter();
  const [serviceSlug, setServiceSlug] = useState(services[0]?.slug ?? "vinyl");
  const [width, setWidth] = useState("3");
  const [widthIn, setWidthIn] = useState("0");
  const [height, setHeight] = useState("2");
  const [heightIn, setHeightIn] = useState("0");
  const [quantity, setQuantity] = useState(1);
  const [finish, setFinish] = useState<(typeof finishOptions)[number]["id"]>("standard");
  const [payment, setPayment] = useState<UpiCheckout | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [customer, setCustomer] = useState({ name: "", phone: "", email: "", fulfillment: "delivery", address: "", notes: "" });

  const selectedService = services.find((service) => service.slug === serviceSlug) ?? services[0];
  const selectedFinish = finishOptions.find((option) => option.id === finish) ?? finishOptions[0];
  const widthFeet = Number(width) || 0;
  const widthInches = Number(widthIn) || 0;
  const heightFeet = Number(height) || 0;
  const heightInches = Number(heightIn) || 0;
  const widthValue = widthFeet + widthInches / 12;
  const heightValue = heightFeet + heightInches / 12;
  const area = widthValue * heightValue;
  const total = useMemo(() => (selectedService?.ratePerSqft ?? 0) * area * quantity * selectedFinish.multiplier, [selectedService, area, quantity, selectedFinish]);
  const designMessage = `Hi EL Studio, I would like to discuss artwork for ${selectedService?.name ?? "a print order"}: ${widthFeet} ft ${widthInches} in × ${heightFeet} ft ${heightInches} in, quantity ${quantity}. Current estimate: ${formatINR(total)}.`;
  const designWhatsAppUrl = `https://wa.me/918122669322?text=${encodeURIComponent(designMessage)}`;

  function updateCustomer(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setCustomer((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isAndroid = /Android/i.test(navigator.userAgent);
    const paymentWindow = isAndroid && selectedService && area > 0 ? window.open("about:blank", "_blank") : null;
    setBusy(true);
    setMessage("");
    try {
      if (!selectedService || area <= 0) throw new Error("Enter a width and height greater than zero.");
      let order: UpiCheckout & { error?: string };
      try {
        const orderResponse = await fetch(clientApiUrl("api/orders"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceSlug, widthFt: widthValue, heightFt: heightValue,
            widthFeet, widthInches, heightFeet, heightInches, quantity, finish,
            customerName: customer.name, phone: customer.phone, email: customer.email,
            fulfillment: customer.fulfillment, address: customer.fulfillment === "delivery" ? customer.address : "",
            notes: customer.notes,
          }),
        });
        const responseText = await orderResponse.text();
        try {
          order = JSON.parse(responseText) as UpiCheckout & { error?: string };
        } catch {
          throw new Error("The checkout service returned an invalid response.");
        }
        if (!orderResponse.ok) throw new Error(order.error ?? "We could not create your order.");
        if (!order.upiUri || !order.orderNumber || !/^\d+\.\d{2}$/.test(order.amount)) {
          throw new Error("The payment service returned incomplete UPI details. Please contact the studio.");
        }
      } catch (error) {
        if (error instanceof TypeError) throw new Error("We could not reach the payment service. Please try again.");
        throw error;
      }
      setPayment(order);
      setBusy(false);
      if (isAndroid) {
        if (paymentWindow) paymentWindow.location.href = androidGpayIntent(order.upiUri);
        else window.location.href = androidGpayIntent(order.upiUri);
      }
    } catch (error) {
      paymentWindow?.close();
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className="order-builder" onSubmit={submitOrder}>
      <div className="builder-topline"><span>PRINT ORDER</span><span><span className="status-dot" /> INDIAN RUPEES · INR</span></div>
      <div className="builder-fields">
        <label className="field-label" htmlFor="service">01 <span>Choose a service</span></label>
        <div className="select-wrap"><select id="service" value={serviceSlug} onChange={(event) => setServiceSlug(event.target.value)}>{services.map((service) => <option value={service.slug} key={service.slug}>{service.name}</option>)}</select><ChevronDown size={17} /></div>
        {selectedService && <p className="field-hint">{selectedService.description}</p>}

        <label className="field-label dimensions-label">02 <span>Size</span><small>width × height</small></label>
        <div className="dimension-grid">
          <label><span>Width Ft</span><div className="input-unit"><input aria-label="Width in feet" type="number" min="0" max="1000" step="1" value={width} onChange={(event) => setWidth(event.target.value)} required /><small>ft</small></div></label>
          <label><span>Width Inch</span><div className="input-unit"><input aria-label="Width in inches" type="number" min="0" max="11.99" step="0.01" value={widthIn} onChange={(event) => setWidthIn(event.target.value)} required /><small>in</small></div></label>
          <span className="dimension-times">×</span>
          <label><span>Height Ft</span><div className="input-unit"><input aria-label="Height in feet" type="number" min="0" max="1000" step="1" value={height} onChange={(event) => setHeight(event.target.value)} required /><small>ft</small></div></label>
          <label><span>Height Inch</span><div className="input-unit"><input aria-label="Height in inches" type="number" min="0" max="11.99" step="0.01" value={heightIn} onChange={(event) => setHeightIn(event.target.value)} required /><small>in</small></div></label>
          <div className="quantity-control"><span>Qty</span><div><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={13} /></button><strong>{quantity}</strong><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(Math.min(500, quantity + 1))}><Plus size={13} /></button></div></div>
        </div>
        <div className="area-inline"><span>Calculated area</span><strong>{area.toFixed(2)} sq ft <small>× {quantity} {quantity === 1 ? "copy" : "copies"}</small></strong></div>

        <label className="field-label finish-label" htmlFor="finish">03 <span>Material / finish</span></label>
        <div className="select-wrap"><select id="finish" value={finish} onChange={(event) => setFinish(event.target.value as typeof finish)}>{finishOptions.map((option) => <option value={option.id} key={option.id}>{option.label}{option.multiplier > 1 ? ` · +${Math.round((option.multiplier - 1) * 100)}%` : ""}</option>)}</select><ChevronDown size={17} /></div>

        <p className="field-label upload-label">04 <span>Artwork details</span></p>
        <div className="design-whatsapp">
          <p>No file upload needed. Describe your design to us on WhatsApp, or continue to checkout now.</p>
          <a href={designWhatsAppUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Share design details on WhatsApp</a>
        </div>

        <label className="field-label customer-label">05 <span>Your details</span></label>
        <div className="customer-grid">
          <label className="text-field"><span>Full name</span><input name="name" autoComplete="name" value={customer.name} onChange={updateCustomer} required maxLength={100} /></label>
          <label className="text-field"><span>Phone number</span><input name="phone" type="tel" autoComplete="tel" value={customer.phone} onChange={updateCustomer} required maxLength={20} placeholder="+91" /></label>
          <label className="text-field field-wide"><span>Email address</span><input name="email" type="email" autoComplete="email" value={customer.email} onChange={updateCustomer} required maxLength={254} /></label>
          <label className="text-field"><span>Fulfilment</span><select name="fulfillment" value={customer.fulfillment} onChange={updateCustomer}><option value="delivery">Deliver to me</option><option value="pickup">I&apos;ll collect</option></select></label>
          {customer.fulfillment === "delivery" && <label className="text-field"><span>Delivery address</span><input name="address" autoComplete="street-address" value={customer.address} onChange={updateCustomer} required maxLength={300} /></label>}
          <label className="text-field field-wide"><span>Anything we should know? <small>optional</small></span><textarea name="notes" rows={2} value={customer.notes} onChange={updateCustomer} maxLength={1000} placeholder="Substrate, deadline, installation details…" /></label>
        </div>
      </div>

      <div className="price-summary">
        <div><span>Rate / sq ft</span><strong>{formatINR(selectedService?.ratePerSqft ?? 0)}</strong></div>
        <div><span>Area × quantity</span><strong>{(area * quantity).toFixed(2)} sq ft</strong></div>
        {selectedFinish.multiplier > 1 && <div><span>{selectedFinish.label}</span><strong>+{Math.round((selectedFinish.multiplier - 1) * 100)}%</strong></div>}
        <div className="summary-total"><span>Estimated total <small>incl. finish</small></span><strong>{formatINR(total)}</strong></div>
        <p>Taxes and delivery, if applicable, are confirmed before production.</p>
      </div>
      {message && <p className="form-error checkout-message" role="alert">{message}</p>}
      <button className="pay-button" type="submit" disabled={busy || !selectedService || total <= 0 || Boolean(payment)}>
        {busy ? <><LoaderCircle className="spin" size={17} /> Preparing UPI payment…</> : <>Continue to payment <span>{formatINR(total)}</span></>}
      </button>
      {payment && (
        <section className="upi-payment" aria-labelledby="upi-payment-title">
          <div className="upi-payment-heading">
            <span className="upi-payment-icon"><QrCode size={18} /></span>
            <div><p className="eyebrow">Order {payment.orderNumber}</p><h3 id="upi-payment-title">Pay with GPay or UPI</h3></div>
          </div>
          <div className="upi-payment-total"><span>Exact order total</span><strong>{formatINR(Number(payment.amount))}</strong></div>
          <p className="upi-payee">Pay to <strong>{payment.payeeName}</strong> · <span>{payment.upiId}</span></p>
          <div className="upi-qr-code"><QRCodeSVG value={payment.upiUri} size={208} level="Q" includeMargin title={`UPI payment QR for order ${payment.orderNumber}`} /></div>
          <p className="upi-help">Scan this QR with GPay or another UPI app. Check the recipient and exact amount in your app before approving.</p>
          <div className="upi-actions">
            <a className="pay-button upi-app-button" href={payment.upiUri} onClick={(event) => {
              if (/Android/i.test(navigator.userAgent)) {
                event.preventDefault();
                window.location.href = androidGpayIntent(payment.upiUri);
              }
            }}>Open in GPay / UPI app <span>₹{payment.amount}</span></a>
            <button type="button" className="upi-status-button" onClick={() => router.push(`/order/${payment.orderNumber}`)}>I&apos;ve returned — check order status</button>
          </div>
          <p className="upi-pending-note"><ShieldCheck size={14} /> Payment stays pending until the studio confirms receipt. Returning from GPay does not confirm payment.</p>
        </section>
      )}
      <p className="payment-trust"><LockKeyhole size={13} /> Direct UPI transfer <span>·</span> Google Pay <span>·</span> Other UPI apps</p>
      <div className="payment-footnote"><ShieldCheck size={14} /><span>We verify receipt manually before confirming your order.</span></div>
    </form>
  );
}