/** One short message with a way forward: sign in, not found, waiting for approval. */
export default function PageMessage({ title, children, actions }) {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl leading-tight sm:text-4xl">{title}</h1>
      <div className="mt-4 text-lg leading-relaxed text-muted">{children}</div>
      {actions && <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">{actions}</div>}
    </main>
  );
}
