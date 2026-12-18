"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Container, Alert, PageHeader } from "@/components/ui/Primitives";
import { FieldInput, FieldTextarea } from "@/components/ui/Fields";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  email: z.string().trim().email("Enter a valid email"),
  subject: z.string().trim().min(3, "Enter a subject"),
  message: z.string().trim().min(10, "Please write at least 10 characters").max(2000),
});
type ContactValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, formState: { errors }, reset } = useForm<ContactValues>({ resolver: zodResolver(contactSchema) });

  // The backend has no public contact endpoint; open the visitor's mail client
  // with a validated message instead of pretending to send it.
  function onSubmit(values: ContactValues) {
    const subject = encodeURIComponent(`[BLOODLINK] ${values.subject}`);
    const body = encodeURIComponent(`${values.message}\n\nFrom: ${values.name}\nReply to: ${values.email}`);
    window.location.href = `mailto:support@bloodlink.in?subject=${subject}&body=${body}`;
    setSubmitted(true);
    reset();
  }

  return (
    <Container className="py-12 sm:py-16">
      <PageHeader eyebrow="Get in touch" title="Contact us" description="Questions about donating, an institution, or your account? Send us a note." />
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <div className="card p-6">
            <Mail className="h-6 w-6 text-blood-700" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold">Email support</h2>
            <p className="mt-2 text-sm text-gray-600">support@bloodlink.in</p>
            <p className="mt-3 text-xs text-gray-500">For medical emergencies, call your hospital or 112 immediately. This form is not monitored for urgent requests.</p>
          </div>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6" noValidate>
          {submitted && <Alert variant="success" title="Message prepared">Your email client should open with the message. If it did not, email support@bloodlink.in directly.</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldInput label="Your name" autoComplete="name" {...register("name")} error={errors.name?.message} />
            <FieldInput label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} />
          </div>
          <FieldInput label="Subject" {...register("subject")} error={errors.subject?.message} />
          <FieldTextarea label="Message" rows={6} {...register("message")} error={errors.message?.message} />
          <button type="submit" className="btn-primary">Open email message</button>
        </form>
      </div>
    </Container>
  );
}
