import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { ResetPasswordPage } from './ResetPasswordPage';

describe('ResetPasswordPage', () => {
  it('asks for an email when the page has no reset link parameters', () => {
    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('rejects mismatched new passwords before calling the API', async () => {
    render(
      <MemoryRouter initialEntries={['/reset-password?uid=abc&token=def']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    await userEvent.type(screen.getByLabelText('New password'), 'long-enough-1');
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'different-1');
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
  });
});
