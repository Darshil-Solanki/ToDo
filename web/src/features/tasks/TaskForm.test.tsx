import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TaskForm } from './TaskForm';

const projects = [{ id: 9, name: 'Work', created_at: '2026-01-01T00:00:00Z' }];

describe('TaskForm', () => {
  it('blocks submission and shows a message when the title is empty', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TaskForm projects={projects} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the selected project as a number and empty date as null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TaskForm projects={projects} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Title'), 'Quarterly report');
    await userEvent.selectOptions(screen.getByLabelText('Project'), '9');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Quarterly report', project: 9, due_date: null }),
      );
    });
  });
});
