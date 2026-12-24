const field = 'mt-1.5 block w-full rounded-md border border-[#8b978f] bg-paper px-3 py-2.5 text-base text-ink placeholder:text-muted';

/** A labelled input, or a textarea with `multiline`. */
export function TextInput({ label, hint, multiline = false, className = '', ...props }) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <label className={`block font-semibold ${className}`}>
      {label}
      <Tag {...props} className={`${field} font-normal`} />
      {hint && <span className="mt-1.5 block text-sm font-normal text-muted">{hint}</span>}
    </label>
  );
}
