import type { Metadata } from "next";
import { getConfig } from "@/lib/config/site";
import { ContactForm } from "@/components/shop/contact-form";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const footer = await getConfig("footer");
  return (
    <div className="mx-auto grid max-w-[1280px] gap-12 px-4 pt-14 sm:px-6 lg:grid-cols-2">
      <div>
        <p className="kicker mb-3">Contact</p>
        <h1 className="font-display text-[clamp(2.6rem,6vw,4.8rem)] font-bold leading-[0.92] tracking-[-0.045em]">Say hello to the crew.</h1>
        <p className="mt-6 max-w-md text-ink-2">This is a demo, so messages are validated but not delivered anywhere. For anything real, the studio is reachable here:</p>
        <dl className="mt-8 space-y-4 text-[15px]">
          <div><dt className="kicker">Email</dt><dd>{footer.email}</dd></div>
          <div><dt className="kicker">Phone</dt><dd>{footer.phone}</dd></div>
          <div><dt className="kicker">Studio</dt><dd>{footer.address}</dd></div>
        </dl>
      </div>
      <ContactForm />
    </div>
  );
}
