import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TaskFilters } from './TaskFilters';

describe('TaskFilters', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports a status change straight away', async () => {
    const onChange = vi.fn();
    render(
      <TaskFilters
        filters={{ ordering: 'created_at', page: 1 }}
        projects={[]}
        onChange={onChange}
      />,
    );

    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'done');
    expect(onChange).toHaveBeenCalledWith({ status: 'done' });
  });

  it('waits for typing to pause before reporting a search', async () => {
    const onChange = vi.fn();
    render(
      <TaskFilters
        filters={{ ordering: 'created_at', page: 1 }}
        projects={[]}
        onChange={onChange}
      />,
    );

    await userEvent.type(screen.getByLabelText('Search tasks'), 'mil');
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ search: 'mil' });
  });
});

describe('TaskFilters project filter', () => {
  it('reports the chosen project as a number, and clearing it removes the filter', async () => {
    const onChange = vi.fn();
    const projects = [{ id: 4, name: 'Home', created_at: '2026-01-01T00:00:00Z' }];
    render(
      <TaskFilters
        filters={{ ordering: 'created_at', page: 1 }}
        projects={projects}
        onChange={onChange}
      />,
    );

    await userEvent.selectOptions(screen.getByLabelText('Filter by project'), '4');
    expect(onChange).toHaveBeenLastCalledWith({ project: 4 });

    await userEvent.selectOptions(screen.getByLabelText('Filter by project'), '');
    expect(onChange).toHaveBeenLastCalledWith({ project: undefined });
  });
});
