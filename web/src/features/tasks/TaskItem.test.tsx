import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Task } from '../../api/tasks';
import { TaskItem } from './TaskItem';

const task: Task = {
  id: 3,
  title: 'Water plants',
  description: 'Balcony only',
  status: 'todo',
  priority: 'low',
  due_date: '2026-05-01',
  project: null,
  completed_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function renderItem(overrides: Partial<Parameters<typeof TaskItem>[0]> = {}) {
  const handlers = {
    onToggle: vi.fn(),
    onStatusChange: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <ul>
      <TaskItem task={task} projectName="Home" disabled={false} {...handlers} {...overrides} />
    </ul>,
  );
  return handlers;
}

describe('TaskItem', () => {
  it('shows the title, due date, project and priority', () => {
    renderItem();
    expect(screen.getByText('Water plants')).toBeInTheDocument();
    expect(screen.getByText('Due 2026-05-01')).toBeInTheDocument();
    expect(screen.getByText('• Home')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('calls the matching handler for each control', async () => {
    const handlers = renderItem();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark "Water plants" as done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(handlers.onToggle).toHaveBeenCalledWith(task);
    expect(handlers.onEdit).toHaveBeenCalledWith(task);
    expect(handlers.onDelete).toHaveBeenCalledWith(task);
  });

  it('strikes through a finished task and disables its checkbox while saving', () => {
    renderItem({ task: { ...task, status: 'done' }, disabled: true });
    expect(screen.getByText('Water plants')).toHaveClass('line-through');
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});

describe('TaskItem status', () => {
  it('shows the current status and reports a change from the status select', async () => {
    const handlers = renderItem({ task: { ...task, status: 'in_progress' } });
    expect(screen.getByText('In progress', { selector: 'span' })).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Status of "Water plants"'), 'done');
    expect(handlers.onStatusChange).toHaveBeenCalledWith(
      expect.objectContaining({ id: 3 }),
      'done',
    );
  });
});
