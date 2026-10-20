import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';

import { confirmPasswordReset, requestPasswordReset } from '../api/auth';
import { ApiError } from '../api/client';
import { errorMessage } from '../api/errors';
import { Shell } from '../components/Shell';
import { TextField } from '../components/TextField';
import {
  resetConfirmSchema,
  resetRequestSchema,
  type ResetConfirmValues,
  type ResetRequestValues,
} from '../schemas';
import { buttonClass, FormAlert } from './LoginPage';

/**
 * Two steps on one route. Without a link from the email, it asks for an address.
 * With the uid and token from the email, it asks for a new password.
 */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get('uid');
  const token = params.get('token');

  return (
    <Shell>
      <div className="flex flex-col gap-6 p-8">
        <h1 className="text-2xl font-semibold text-slate-800">Reset your password</h1>
        {uid && token ? <ConfirmReset uid={uid} token={token} /> : <RequestReset />}
        <Link to="/" className="text-center text-sm text-teal-700 underline">
          Back to log in
        </Link>
      </div>
    </Shell>
  );
}

function RequestReset() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ResetRequestValues>({
    resolver: zodResolver(resetRequestSchema),
    defaultValues: { email: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await requestPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setFormError(errorMessage(err));
    }
  });

  if (sent) {
    return (
      <p className="text-slate-700" role="status">
        If that email has an account, a reset link is on its way.
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
    >
      <TextField
        id="reset-email"
        label="Email"
        type="email"
        autoComplete="email"
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
      <FormAlert message={formError} />
      <button type="submit" disabled={form.formState.isSubmitting} className={buttonClass}>
        Send reset link
      </button>
    </form>
  );
}

function ConfirmReset({ uid, token }: { uid: string; token: string }) {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ResetConfirmValues>({
    resolver: zodResolver(resetConfirmSchema),
    defaultValues: { new_password: '', confirm: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await confirmPasswordReset({ uid, token, new_password: values.new_password });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError) {
        const message = err.fieldError('new_password');
        if (message) form.setError('new_password', { message });
      }
      setFormError(errorMessage(err));
    }
  });

  if (done) {
    return (
      <p className="text-slate-700" role="status">
        Your password has been updated.{' '}
        <Link to="/" className="text-teal-700 underline">
          Log in
        </Link>
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
    >
      <TextField
        id="reset-new-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={form.formState.errors.new_password?.message}
        {...form.register('new_password')}
      />
      <TextField
        id="reset-confirm-password"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        error={form.formState.errors.confirm?.message}
        {...form.register('confirm')}
      />
      <FormAlert message={formError} />
      <button type="submit" disabled={form.formState.isSubmitting} className={buttonClass}>
        Set new password
      </button>
    </form>
  );
}
