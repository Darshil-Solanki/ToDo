import { describe, expect, it } from 'vitest';

import { projectSchema, registerSchema, resetConfirmSchema, taskFormSchema } from './schemas';

const validTask = {
  title: 'Write report',
  description: '',
  status: 'todo',
  priority: 'medium',
  due_date: '',
  project: '',
} as const;

describe('taskFormSchema', () => {
  it('accepts a valid task', () => {
    expect(taskFormSchema.safeParse(validTask).success).toBe(true);
  });

  it('rejects a blank or whitespace-only title', () => {
    const result = taskFormSchema.safeParse({ ...validTask, title: '   ' });
    expect(result.success).toBe(false);
  });

  it('rejects a due date that is not YYYY-MM-DD', () => {
    const result = taskFormSchema.safeParse({ ...validTask, due_date: '03/01/2026' });
    expect(result.success).toBe(false);
  });
});

describe('registerSchema', () => {
  it('requires a valid email and an 8-character password', () => {
    const result = registerSchema.safeParse({
      username: 'alice',
      email: 'not-an-email',
      password: 'short',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map((issue) => issue.path[0]);
      expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
    }
  });
});

describe('resetConfirmSchema', () => {
  it('rejects mismatched passwords on the confirm field', () => {
    const result = resetConfirmSchema.safeParse({
      new_password: 'long-enough-1',
      confirm: 'different-1',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['confirm']);
    }
  });
});

describe('projectSchema', () => {
  it('rejects a blank project name and trims a valid one', () => {
    expect(projectSchema.safeParse({ name: '   ' }).success).toBe(false);
    const result = projectSchema.safeParse({ name: '  Home  ' });
    expect(result.success && result.data.name).toBe('Home');
  });
});
