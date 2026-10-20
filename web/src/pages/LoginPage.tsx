import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { ApiError } from '../api/client';
import { errorMessage } from '../api/errors';
import { useAuth } from '../auth/useAuth';
import { Shell } from '../components/Shell';
import { TextField } from '../components/TextField';
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from '../schemas';

type Mode = 'login' | 'register';

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });
  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: '', email: '', password: '' },
  });

  const switchMode = () => {
    setMode((current) => (current === 'login' ? 'register' : 'login'));
    setFormError(null);
  };

  const submitLogin = loginForm.handleSubmit(async (values) => {
    setFormError(null);
    setPending(true);
    try {
      await signIn(values);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  });

  const submitRegister = registerForm.handleSubmit(async (values) => {
    setFormError(null);
    setPending(true);
    try {
      await signUp(values);
    } catch (err) {
      // Show field-level messages from the server (e.g. a taken username) next to the fields.
      if (err instanceof ApiError) {
        for (const field of ['username', 'email', 'password'] as const) {
          const message = err.fieldError(field);
          if (message) registerForm.setError(field, { message });
        }
      }
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  });

  const isLogin = mode === 'login';

  return (
    <Shell>
      <div className="flex flex-col gap-6 p-8">
        <h1 className="text-2xl font-semibold text-slate-800">
          {isLogin ? 'Log in' : 'Create an account'}
        </h1>

        {isLogin ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submitLogin(event);
            }}
            noValidate
          >
            <TextField
              id="login-username"
              label="Username"
              autoComplete="username"
              error={loginForm.formState.errors.username?.message}
              {...loginForm.register('username')}
            />
            <TextField
              id="login-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              error={loginForm.formState.errors.password?.message}
              {...loginForm.register('password')}
            />
            <FormAlert message={formError} />
            <button type="submit" disabled={pending} className={buttonClass}>
              {pending ? 'Logging in…' : 'Log in'}
            </button>
            <Link to="/reset-password" className="text-center text-sm text-teal-700 underline">
              Forgot your password?
            </Link>
          </form>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submitRegister(event);
            }}
            noValidate
          >
            <TextField
              id="register-username"
              label="Username"
              autoComplete="username"
              error={registerForm.formState.errors.username?.message}
              {...registerForm.register('username')}
            />
            <TextField
              id="register-email"
              label="Email"
              type="email"
              autoComplete="email"
              error={registerForm.formState.errors.email?.message}
              {...registerForm.register('email')}
            />
            <TextField
              id="register-password"
              label="Password"
              type="password"
              autoComplete="new-password"
              error={registerForm.formState.errors.password?.message}
              {...registerForm.register('password')}
            />
            <FormAlert message={formError} />
            <button type="submit" disabled={pending} className={buttonClass}>
              {pending ? 'Creating account…' : 'Sign up'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={switchMode}
          className="text-center text-sm text-teal-700 underline"
        >
          {isLogin ? 'Need an account? Sign up' : 'Already have an account? Log in'}
        </button>
      </div>
    </Shell>
  );
}

export const buttonClass =
  'rounded bg-teal-500 px-4 py-2 font-medium text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60';

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}
