import { describe, expect, it } from 'vitest';

import type { Task } from '../../api/tasks';
import { emptyTaskForm, formValuesToTaskInput, taskToFormValues } from './taskForm';

describe('formValuesToTaskInput', () => {
  it('turns empty date and project strings into null', () => {
    const input = formValuesToTaskInput(emptyTaskForm);
    expect(input.due_date).toBeNull();
    expect(input.project).toBeNull();
  });

  it('converts the selected project id to a number', () => {
    const input = formValuesToTaskInput({ ...emptyTaskForm, title: 'x', project: '7' });
    expect(input.project).toBe(7);
  });
});

describe('taskToFormValues', () => {
  it('round-trips a task from the API into form values', () => {
    const task: Task = {
      id: 1,
      title: 'Plan',
      description: 'Q3',
      status: 'in_progress',
      priority: 'high',
      due_date: '2026-03-01',
      project: 4,
      completed_at: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };
    expect(taskToFormValues(task)).toEqual({
      title: 'Plan',
      description: 'Q3',
      status: 'in_progress',
      priority: 'high',
      due_date: '2026-03-01',
      project: '4',
    });
  });
});
