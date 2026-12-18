"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Droplets } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/Primitives";
import { FieldInput } from "@/components/ui/Fields";
import { errorMessage } from "@/lib/api";
import { loginSchema, type LoginValues } from "@/lib/schemas";
import { useAuth } from "@/providers/AppProviders";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated } = useAuth();
  const [serverError, setServerError] = useState("");
  const [next, setNext] = useState("/dashboard");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("next");
    if (value?.startsWith("/") && !value.startsWith("//")) setNext(value);
  }, []);

  useEffect(() => {
    if (isAuthenticated) router.replace(next);
  }, [isAuthenticated, next, router]);

  async function onSubmit(values: LoginValues) {
    setServerError("");
    try {
      await login(values.email.trim().toLowerCase(), values.password);
      router.replace(next);
      router.refresh();
    } catch (error) {
      setServerError(errorMessage(error));
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gradient-to-b from-blood-50/60 to-white px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blood-800 text-white"><Droplets className="h-6 w-6" /></span>
          <h1 className="mt-4 text-2xl font-extrabold text-charcoal-900">Welcome back</h1>
          <p className="mt-2 text-sm text-gray-600">Sign in to manage your donor profile and requests.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6 sm:p-8" noValidate>
          {serverError && <Alert variant="error">{serverError}</Alert>}
          <FieldInput label="Email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} error={errors.email?.message} />
          <FieldInput label="Password" type="password" autoComplete="current-password" {...register("password")} error={errors.password?.message} />
          <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</button>
          <p className="text-center text-sm text-gray-600">
            New here? <Link href="/register" className="link">Create an account</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
