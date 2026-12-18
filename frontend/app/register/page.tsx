"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Droplets, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, CompatibilityWarning, EmergencyDisclaimer } from "@/components/ui/Primitives";
import { FieldInput } from "@/components/ui/Fields";
import { errorMessage, fieldErrors } from "@/lib/api";
import { registerSchema, type RegisterValues } from "@/lib/schemas";
import { useAuth } from "@/providers/AppProviders";

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, isAuthenticated } = useAuth();
  const [serverError, setServerError] = useState("");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: "", email: "", phone: "", password: "", password_confirm: "", city: "", state: "", district: "", pincode: "",
    },
  });

  useEffect(() => {
    if (isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, router]);

  async function onSubmit(values: RegisterValues) {
    setServerError("");
    try {
      await registerUser({
        ...values,
        email: values.email.trim().toLowerCase(),
        phone: values.phone || undefined,
        date_of_birth: values.date_of_birth || undefined,
        district: values.district || undefined,
        pincode: values.pincode || undefined,
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setServerError(errorMessage(error));
      Object.entries(fieldErrors(error)).forEach(([name, message]) => setError(name as keyof RegisterValues, { message }));
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gradient-to-b from-blood-50/60 to-white px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blood-800 text-white"><Droplets className="h-6 w-6" /></span>
          <h1 className="mt-4 text-2xl font-extrabold text-charcoal-900">Join BLOODLINK</h1>
          <p className="mt-2 text-sm text-gray-600">Create an account to set your availability and respond to requests.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6 sm:p-8" noValidate>
          {serverError && <Alert variant="error">{serverError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldInput label="Full name" autoComplete="name" className="sm:col-span-2" {...register("full_name")} error={errors.full_name?.message} />
            <FieldInput label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} />
            <FieldInput label="Phone (optional)" type="tel" inputMode="numeric" autoComplete="tel" {...register("phone")} error={errors.phone?.message} />
            <FieldInput label="City" autoComplete="address-level2" {...register("city")} error={errors.city?.message} />
            <FieldInput label="State" autoComplete="address-level1" {...register("state")} error={errors.state?.message} />
            <FieldInput label="District (optional)" {...register("district")} error={errors.district?.message} />
            <FieldInput label="PIN code (optional)" inputMode="numeric" {...register("pincode")} error={errors.pincode?.message} />
            <FieldInput label="Password" type="password" autoComplete="new-password" {...register("password")} error={errors.password?.message} hint="At least 10 characters" />
            <FieldInput label="Confirm password" type="password" autoComplete="new-password" {...register("password_confirm")} error={errors.password_confirm?.message} />
          </div>
          <Alert variant="info" title="Your privacy">
            <span className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Discovery is opt-in. You choose what to share and can withdraw consent at any time.</span>
          </Alert>
          <CompatibilityWarning compact />
          <EmergencyDisclaimer compact />
          <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? "Creating account…" : "Create account"}</button>
          <p className="text-center text-sm text-gray-600">Already registered? <Link href="/login" className="link">Sign in</Link></p>
        </form>
      </div>
    </div>
  );
}
