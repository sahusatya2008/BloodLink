"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

type Common = {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
};

function useFieldId(name?: string) {
  const generated = useId();
  return name || generated;
}

function ErrorText({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} className="field-error" role="alert">
      {error}
    </p>
  );
}

type InputProps = Common & React.InputHTMLAttributes<HTMLInputElement>;

export const FieldInput = forwardRef<HTMLInputElement, InputProps>(function FieldInput(
  { label, error, hint, required, className, id, name, ...props },
  ref,
) {
  const fieldId = useFieldId(id || name);
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label} {required && <span aria-hidden="true" className="text-blood-700">*</span>}
      </label>
      <input
        ref={ref}
        id={fieldId}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={[hint && `${fieldId}-hint`, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined}
        required={required}
        className={cn("field-input", error && "field-input-error")}
        {...props}
      />
      {hint && <p id={`${fieldId}-hint`} className="field-hint">{hint}</p>}
      <ErrorText id={fieldId} error={error} />
    </div>
  );
});

type SelectOption = { value: string; label: string };
type SelectProps = Common & React.SelectHTMLAttributes<HTMLSelectElement> & { options: SelectOption[]; placeholder?: string };

export const FieldSelect = forwardRef<HTMLSelectElement, SelectProps>(function FieldSelect(
  { label, error, hint, required, className, id, name, options, placeholder = "Select…", ...props },
  ref,
) {
  const fieldId = useFieldId(id || name);
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label} {required && <span aria-hidden="true" className="text-blood-700">*</span>}
      </label>
      <select
        ref={ref}
        id={fieldId}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        required={required}
        className={cn("field-input", error && "field-input-error")}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="field-hint">{hint}</p>}
      <ErrorText id={fieldId} error={error} />
    </div>
  );
});

type TextareaProps = Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const FieldTextarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function FieldTextarea(
  { label, error, hint, required, className, id, name, ...props },
  ref,
) {
  const fieldId = useFieldId(id || name);
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="field-label">
        {label} {required && <span aria-hidden="true" className="text-blood-700">*</span>}
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        required={required}
        className={cn("field-input min-h-24 resize-y", error && "field-input-error")}
        {...props}
      />
      {hint && <p className="field-hint">{hint}</p>}
      <ErrorText id={fieldId} error={error} />
    </div>
  );
});

type CheckboxProps = {
  label: React.ReactNode;
  error?: string;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>;

export const FieldCheckbox = forwardRef<HTMLInputElement, CheckboxProps>(function FieldCheckbox(
  { label, error, className, id, name, ...props },
  ref,
) {
  const fieldId = useFieldId(id || name);
  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          id={fieldId}
          name={name}
          type="checkbox"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-blood-800 focus:ring-blood-700"
          {...props}
        />
        <label htmlFor={fieldId} className="text-sm leading-relaxed text-charcoal-800">{label}</label>
      </div>
      <ErrorText id={fieldId} error={error} />
    </div>
  );
});
