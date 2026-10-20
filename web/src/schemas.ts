import { z } from 'zod';

const MIN_PASSWORD_LENGTH = 8;

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username'),
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Choose a username')
    .max(150, 'Keep the username under 150 characters'),
  email: z.email('Enter a valid email address'),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${String(MIN_PASSWORD_LENGTH)} characters`),
});

export const resetRequestSchema = z.object({
  email: z.email('Enter a valid email address'),
});

export const resetConfirmSchema = z
  .object({
    new_password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Use at least ${String(MIN_PASSWORD_LENGTH)} characters`),
    confirm: z.string(),
  })
  .refine((values) => values.new_password === values.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  });

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a project name')
    .max(100, 'Keep project names under 100 characters'),
});

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(150, 'Keep titles under 150 characters'),
  description: z.string().max(5000, 'Keep descriptions under 5000 characters'),
  status: z.enum(['todo', 'in_progress', 'done']),
  priority: z.enum(['low', 'medium', 'high']),
  // Dates come from <input type="date"> as YYYY-MM-DD, or an empty string when unset.
  due_date: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-03-01'),
  // Project is a select, so it arrives as a string. An empty string means no project.
  project: z.string(),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ResetRequestValues = z.infer<typeof resetRequestSchema>;
export type ResetConfirmValues = z.infer<typeof resetConfirmSchema>;
export type ProjectValues = z.infer<typeof projectSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
