import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

import * as projectsApi from '../../api/projects';
import { ApiError } from '../../api/client';
import { ProjectPanel } from './ProjectPanel';

vi.mock('../../api/projects', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/projects')>();
  return { ...actual, createProject: vi.fn(), renameProject: vi.fn(), deleteProject: vi.fn() };
});

const home = { id: 1, name: 'Home', created_at: '2026-01-01T00:00:00Z' };

function renderPanel(onProjectDeleted = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProjectPanel projects={[home]} onProjectDeleted={onProjectDeleted} />
    </QueryClientProvider>,
  );
  return onProjectDeleted;
}

describe('ProjectPanel', () => {
  it('creates a project from the form', async () => {
    vi.mocked(projectsApi.createProject).mockResolvedValue({ id: 2, name: 'Work', created_at: '' });
    renderPanel();

    await userEvent.type(screen.getByLabelText('New project name'), 'Work');
    await userEvent.click(screen.getByRole('button', { name: 'Add project' }));

    await waitFor(() => {
      expect(projectsApi.createProject).toHaveBeenCalledWith('Work');
    });
  });

  it('shows the server message when the name is already taken', async () => {
    vi.mocked(projectsApi.createProject).mockRejectedValue(
      new ApiError(400, 'validation_error', 'The request data is invalid.', {
        name: ['You already have a project with this name.'],
      }),
    );
    renderPanel();

    await userEvent.type(screen.getByLabelText('New project name'), 'Home');
    await userEvent.click(screen.getByRole('button', { name: 'Add project' }));

    expect(
      await screen.findByText('You already have a project with this name.'),
    ).toBeInTheDocument();
  });

  it('asks for confirmation before deleting and reports the deleted id', async () => {
    vi.mocked(projectsApi.deleteProject).mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onDeleted = renderPanel();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledWith(1);
    });
    expect(projectsApi.deleteProject).toHaveBeenCalledWith(1);
    vi.restoreAllMocks();
  });
});
