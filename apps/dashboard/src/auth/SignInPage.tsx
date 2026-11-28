import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Button } from '@/components/arc/button/button';
import { Input } from '@/components/arc/input/input';
import { PasswordField } from '@/components/arc/password-field/password-field';
import { signIn } from '../lib/api';
import { useSlow } from '../lib/query';
import { session, useSession } from '../lib/session';
import { OrderTickets } from './OrderTickets';

export function SignInPage() {
  const { token } = useSession();

  if (token) return <Navigate to="/businesses" replace />;

  return (
    <div className="flex min-h-full flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(440px,560px)]">
      <div className="flex flex-col px-4 py-6 md:px-8">
        <img src="/wordmark.png" alt="Brixx" className="h-7 w-auto self-start" />
        <main className="flex flex-1 justify-center pt-10 pb-6 lg:items-center lg:py-10">
          <div className="flex w-full max-w-sm flex-col gap-8">
            <div className="flex flex-col gap-2">
              <h1 className="font-heading text-3xl leading-[1.1] font-medium tracking-[-0.03em]">
                Welcome back
              </h1>
              <p className="text-text-secondary">Sign in to see how your business is doing.</p>
            </div>
            <SignInForm />
          </div>
        </main>
      </div>
      {/* Beside the form on a laptop, held to the screen's height; under it on a phone. */}
      {/* Tighter on a short laptop screen, so "Sales today" always stays inside the panel. */}
      <aside className="flex p-3 pt-0 lg:sticky lg:top-0 lg:h-svh lg:pt-3">
        <div className="flex flex-1 flex-col gap-8 rounded-(--radius-surface) bg-(--accent) px-6 pt-8 pb-6 text-(--accent-foreground) lg:gap-10 lg:px-10 lg:pt-12 lg:pb-8 xl:px-14 lg:[@media(max-height:800px)]:gap-6 lg:[@media(max-height:800px)]:pt-8 lg:[@media(max-height:800px)]:pb-6">
          <p className="max-w-md font-heading text-3xl leading-[1.08] font-medium tracking-[-0.035em] text-balance lg:text-4xl lg:[@media(max-height:800px)]:text-3xl">
            Know how the counter is doing, wherever you are.
          </p>
          <OrderTickets className="flex-1" />
        </div>
      </aside>
    </div>
  );
}

function SignInForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signingIn = useMutation({
    // The form says why underneath; a toast on top of it would only repeat itself.
    meta: { quiet: true },
    mutationFn: () => signIn(email.trim(), password),
    onSuccess: (newToken) => session.signedIn(newToken),
  });
  const slow = useSlow(signingIn.isPending);

  return (
    <>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          signingIn.mutate();
        }}
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {signingIn.error && (
          <Alert tone="danger" title="Couldn’t sign in">
            {signingIn.error.message}
          </Alert>
        )}
        <Button type="submit" size="lg" loading={signingIn.isPending} className="w-full">
          Sign in
        </Button>
        {slow && (
          <p className="text-sm text-muted-foreground" role="status">
            Brixx is waking up. The first sign-in of the day can take up to a minute.
          </p>
        )}
      </form>
      <p className="text-sm text-muted-foreground">
        New to Brixx?{' '}
        <Link to="/sign-up" className="font-medium text-accent-strong">
          Create an account
        </Link>
      </p>
    </>
  );
}
