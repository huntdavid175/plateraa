import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Alert } from '@/components/arc/alert/alert';
import { Button } from '@/components/arc/button/button';
import { Input } from '@/components/arc/input/input';
import { PasswordField } from '@/components/arc/password-field/password-field';
import { SquareField } from '@/components/app/square-field';
import { signIn } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { session, useToken } from '@/lib/session';

/**
 * Sign-in (28 Nov, user request: after an orange panel with tickets, then a map, were both turned
 * down): one card in the middle of a calm page, on the console's own grid of squares (the loading
 * screen's), a few of which twinkle.
 */
export function SignInPage() {
  const token = useToken();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signingIn = useMutation({
    // The form says why underneath; a toast on top of it would only repeat itself.
    meta: { quiet: true },
    mutationFn: () => signIn(email.trim(), password),
    onSuccess: (next) => {
      queryClient.clear();
      session.signIn(next);
      navigate(from, { replace: true });
    },
  });

  if (token) return <Navigate to={from} replace />;

  return (
    <div className="relative isolate flex min-h-full items-center justify-center overflow-hidden px-4 py-12">
      <SquareField />
      <main className="w-full max-w-[400px]">
        <div className="rounded-(--radius-surface) border bg-(--surface) px-6 py-8 sm:px-8 sm:py-9">
          <img src="/logo.png" alt="Brixx" className="size-10 rounded-[10px]" />
          <div className="mt-6 flex flex-col gap-1.5">
            <h1 className="font-heading text-2xl leading-tight font-medium tracking-[-0.03em]">
              Sign in to Brixx Admin
            </h1>
            <p className="text-sm text-balance text-text-secondary">
              For the Brixx team. Vendors sign in on the dashboard.
            </p>
          </div>
          <form
            className="mt-7 flex flex-col gap-4"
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
            <Button type="submit" size="lg" loading={signingIn.isPending} className="mt-1 w-full">
              Sign in
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
