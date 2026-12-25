import { Loader2 } from 'lucide-react';

const styles = {
  primary: 'bg-leaf text-white hover:bg-leaf-dark px-5 py-2.5',
  outline: 'border border-leaf/40 text-leaf hover:border-leaf hover:bg-foam px-5 py-2.5',
  danger: 'bg-danger text-white hover:brightness-90 px-5 py-2.5',
  quiet: 'text-leaf underline decoration-line decoration-2 underline-offset-4 hover:decoration-leaf',
  quietDanger: 'text-danger underline decoration-line decoration-2 underline-offset-4 hover:decoration-danger',
};

/** `as` lets a link look like a button. `busy` shows a spinner and blocks a second click. */
export function Button({ as: Tag = 'button', variant = 'primary', busy = false, disabled, className = '', children, ...props }) {
  const buttonProps = Tag === 'button' ? { type: 'button', disabled: disabled || busy } : {};
  return (
    <Tag
      {...buttonProps}
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold leading-6 transition-colors disabled:opacity-60 ${styles[variant]} ${className}`}
    >
      {busy && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </Tag>
  );
}
