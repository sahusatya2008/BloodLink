"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, MonitorSmartphone, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, ErrorState, LoadingState, PageHeader } from "@/components/ui/Primitives";
import { FieldInput, FieldSelect } from "@/components/ui/Fields";
import { api, errorMessage, fieldErrors, keys } from "@/lib/api";
import { passwordChangeSchema, type PasswordChangeValues } from "@/lib/schemas";
import type { User } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { useAuth } from "@/providers/AppProviders";

type AccountValues = {
  full_name: string;
  phone: string;
  city: string;
  state: string;
  district: string;
  locality: string;
  pincode: string;
  preferred_language: string;
};

type Session = {
  id: string;
  device_label: string;
  ip_address?: string | null;
  last_used_at?: string;
  created_at: string;
};

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "bn", label: "বাংলা" },
  { value: "ta", label: "தமிழ்" },
  { value: "te", label: "తెలుగు" },
  { value: "mr", label: "मराठी" },
];

export default function SettingsPage() {
  const { user, logout, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [accountNotice, setAccountNotice] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [dangerNotice, setDangerNotice] = useState("");

  const accountForm = useForm<AccountValues>({
    defaultValues: {
      full_name: user?.full_name || "",
      phone: user?.phone || "",
      city: user?.city || "",
      state: user?.state || "",
      district: user?.district || "",
      locality: user?.locality || "",
      pincode: user?.pincode || "",
      preferred_language: user?.preferred_language || "en",
    },
  });

  const saveAccount = useMutation({
    mutationFn: (values: AccountValues) =>
      api.patch<User>("/users/me/", {
        ...values,
        phone: values.phone || null,
      }),
    onSuccess: async () => {
      setAccountNotice("Account details saved.");
      await refreshUser();
    },
    onError: (error) => {
      Object.entries(fieldErrors(error)).forEach(([name, message]) =>
        accountForm.setError(name as keyof AccountValues, { message }),
      );
      setAccountNotice(errorMessage(error));
    },
  });

  const passwordForm = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { old_password: "", new_password: "", new_password_confirm: "" },
  });

  const changePassword = useMutation({
    mutationFn: (values: PasswordChangeValues) =>
      api.post("/auth/password/change/", {
        old_password: values.old_password,
        new_password: values.new_password,
      }),
    onSuccess: () => {
      setPasswordNotice("Password changed. Other sessions remain signed in until revoked.");
      passwordForm.reset();
    },
    onError: (error) => {
      Object.entries(fieldErrors(error)).forEach(([name, message]) =>
        passwordForm.setError(name as keyof PasswordChangeValues, { message }),
      );
      setPasswordNotice(errorMessage(error));
    },
  });

  const sessions = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: () => api.get<Session[]>("/auth/sessions/"),
  });

  const revokeSession = useMutation({
    mutationFn: (id: string) => api.delete(`/auth/sessions/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["auth-sessions"] }),
  });

  const requestDeletion = useMutation({
    mutationFn: () => api.post("/auth/account-deletion/", { reason: "User requested from settings" }),
    onSuccess: () => setDangerNotice("Deletion requested. Your account will be removed after a 30-day grace period."),
    onError: (error) => setDangerNotice(errorMessage(error)),
  });

  const cancelDeletion = useMutation({
    mutationFn: () => api.delete("/auth/account-deletion/"),
    onSuccess: () => setDangerNotice("Deletion request cancelled."),
    onError: (error) => setDangerNotice(errorMessage(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Account settings"
        description="Manage your account details, password, sign-in sessions and data."
        actions={
          <button type="button" className="btn-secondary" onClick={() => logout()}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </button>
        }
      />

      <section className="card p-5 sm:p-6">
        <h2 className="text-lg font-bold text-charcoal-900">Account details</h2>
        <p className="mt-1 text-sm text-gray-600">Email changes require verification and are not editable here.</p>
        {accountNotice && <Alert variant="info" className="mt-4">{accountNotice}</Alert>}
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={accountForm.handleSubmit((values) => saveAccount.mutate(values))} noValidate>
          <FieldInput label="Full name" required {...accountForm.register("full_name")} error={accountForm.formState.errors.full_name?.message} />
          <FieldInput label="Phone" type="tel" inputMode="numeric" {...accountForm.register("phone")} error={accountForm.formState.errors.phone?.message} hint="10-digit Indian mobile number" />
          <FieldInput label="City" {...accountForm.register("city")} />
          <FieldInput label="District" {...accountForm.register("district")} />
          <FieldInput label="State" {...accountForm.register("state")} />
          <FieldInput label="Locality" {...accountForm.register("locality")} />
          <FieldInput label="PIN code" inputMode="numeric" maxLength={6} {...accountForm.register("pincode")} />
          <FieldSelect label="Preferred language" options={LANGUAGES} {...accountForm.register("preferred_language")} />
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary" disabled={saveAccount.isPending}>
              {saveAccount.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="text-lg font-bold text-charcoal-900">Change password</h2>
        {passwordNotice && <Alert variant="info" className="mt-4">{passwordNotice}</Alert>}
        <form className="mt-5 grid gap-4 sm:grid-cols-3" onSubmit={passwordForm.handleSubmit((values) => changePassword.mutate(values))} noValidate>
          <FieldInput label="Current password" type="password" required {...passwordForm.register("old_password")} error={passwordForm.formState.errors.old_password?.message} />
          <FieldInput label="New password" type="password" required {...passwordForm.register("new_password")} error={passwordForm.formState.errors.new_password?.message} />
          <FieldInput label="Confirm new password" type="password" required {...passwordForm.register("new_password_confirm")} error={passwordForm.formState.errors.new_password_confirm?.message} />
          <div className="sm:col-span-3">
            <button type="submit" className="btn-primary" disabled={changePassword.isPending}>
              {changePassword.isPending ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
          <MonitorSmartphone className="h-5 w-5 text-blood-700" aria-hidden="true" /> Active sessions
        </h2>
        <p className="mt-1 text-sm text-gray-600">Revoke any device you no longer use.</p>
        {sessions.isPending && <LoadingState label="Loading sessions…" />}
        {sessions.isError && <ErrorState error={sessions.error} retry={() => sessions.refetch()} />}
        {sessions.isSuccess && (
          <ul className="mt-4 divide-y divide-gray-100">
            {(sessions.data || []).length === 0 && <li className="py-3 text-sm text-gray-500">No active sessions.</li>}
            {(sessions.data || []).map((session) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-charcoal-900">{session.device_label || "Unknown device"}</p>
                  <p className="text-xs text-gray-500">
                    {session.ip_address || "IP hidden"} · started {formatDateTime(session.created_at)}
                    {session.last_used_at ? ` · last used ${formatDateTime(session.last_used_at)}` : ""}
                  </p>
                </div>
                <button type="button" className="btn-secondary py-2 text-xs" onClick={() => revokeSession.mutate(session.id)} disabled={revokeSession.isPending}>
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card border-red-200 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-red-800">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" /> Danger zone
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Requesting deletion starts a 30-day grace period. You can cancel it any time before it completes.
        </p>
        {dangerNotice && <Alert variant="warning" className="mt-4">{dangerNotice}</Alert>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => requestDeletion.mutate()} disabled={requestDeletion.isPending}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Request account deletion
          </button>
          <button type="button" className="btn-ghost" onClick={() => cancelDeletion.mutate()} disabled={cancelDeletion.isPending}>
            Cancel deletion request
          </button>
        </div>
      </section>
    </div>
  );
}
