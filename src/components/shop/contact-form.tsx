"use client";
import { useState } from "react";
import { z } from "zod";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, inputCls } from "@/components/ui/bits";

const Schema = z.object({
  name: z.string().trim().min(2, "Tell us your name"),
  email: z.string().email("Enter a valid email"),
  message: z.string().trim().min(10, "A little more detail, please").max(2000),
});

export function ContactForm() {
  const [v, setV] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<ButtonState>("idle");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = Schema.safeParse(v);
    if (!r.success) {
      const errs: Record<string, string> = {};
      for (const i of r.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setState("loading");
    setTimeout(() => {
      setState("success");
      toast.success("Message validated. In demo mode it isn't sent anywhere.");
      setV({ name: "", email: "", message: "" });
      setTimeout(() => setState("idle"), 1500);
    }, 500);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-[32px] border border-line bg-surface p-6 sm:p-8">
      <Field id="cn" label="Name" error={errors.name}>
        <input id="cn" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-invalid={!!errors.name} className={inputCls} />
      </Field>
      <Field id="ce" label="Email" error={errors.email}>
        <input id="ce" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-invalid={!!errors.email} className={inputCls} />
      </Field>
      <Field id="cm" label="Message" error={errors.message}>
        <textarea id="cm" rows={6} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} aria-invalid={!!errors.message} className={`${inputCls} h-auto py-3`} />
      </Field>
      <Button type="submit" state={state} icon={<Send className="h-4 w-4" />}>Send (demo)</Button>
    </form>
  );
}
