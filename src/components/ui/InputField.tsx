import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

export interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  errorText?: string;
  leftIcon?: ReactNode;
  rightAdornment?: ReactNode;
}

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(
  function InputField(
    {
      label,
      helperText,
      errorText,
      leftIcon,
      rightAdornment,
      className = "",
      id,
      ...props
    },
    ref
  ) {
    return (
      <label htmlFor={id} className="flex flex-col gap-1.5">
        <span className="font-label text-label-md text-on-surface">
          {label}
        </span>
        <div className="relative flex items-center">
          {leftIcon ? (
            <span
              className="absolute left-3 text-on-surface-variant pointer-events-none flex items-center"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          ) : null}
          <input
            ref={ref}
            id={id}
            aria-invalid={Boolean(errorText)}
            className={`w-full min-h-11 py-2.5 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ${
              errorText ? "border-error" : "border-outline-variant"
            } ${leftIcon ? "pl-10" : "px-3.5"} ${
              rightAdornment ? "pr-11" : "pr-3.5"
            } ${className}`}
            {...props}
          />
          {rightAdornment ? (
            <div className="absolute right-2 flex items-center">
              {rightAdornment}
            </div>
          ) : null}
        </div>
        {errorText ? (
          <span className="font-body text-body-sm text-error" role="alert">
            {errorText}
          </span>
        ) : helperText ? (
          <span className="font-body text-body-sm text-on-surface-variant">
            {helperText}
          </span>
        ) : null}
      </label>
    );
  }
);
