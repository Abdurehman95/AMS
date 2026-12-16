import type { ReactNode } from "react";
import { cn } from "cn";

interface FormFieldProps {
  id?: string;
  htmlFor?: string;
  label?: string;
  required?: boolean;
  hint?: string;
  helperText?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

export function FormField({
  id,
  htmlFor,
  label,
  required = false,
  hint,
  helperText,
  error,
  children,
  className,
}: FormFieldProps) {
  const fieldId = id ?? htmlFor;
  const resolvedHint = hint ?? helperText;

  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <label
          htmlFor={fieldId}
          className="block text-sm font-medium leading-none text-foreground"
        >
          {label}
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {resolvedHint && !error ? (
        <p className="text-xs text-muted-foreground">{resolvedHint}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}