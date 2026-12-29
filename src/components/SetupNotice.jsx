/** Shown when the .env file is missing. */
export default function SetupNotice() {
  return (
    <main className="grid min-h-full place-items-center p-6">
      <div className="panel max-w-xl p-6 sm:p-8">
        <img src="/favicon.svg" alt="" className="size-10" />
        <h1 className="mt-4 text-2xl font-bold">Connect your database</h1>
        <p className="mt-2 text-soft">DocuMind stores its vectors in Supabase. Set it up once:</p>
        <ol className="mt-5 list-decimal space-y-3 pl-5">
          <li>Create a project at <a className="link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com</a>.</li>
          <li>Open the SQL Editor, paste everything from <code>supabase/schema.sql</code> and press Run.</li>
          <li>In Authentication, open Sign In / Providers and turn on anonymous sign-ins.</li>
          <li>Copy <code>.env.example</code> to <code>.env</code>, then add your project URL and publishable key.</li>
          <li>Restart <code>npm run dev</code>.</li>
        </ol>
      </div>
    </main>
  );
}
