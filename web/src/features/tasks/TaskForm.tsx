import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errors';
import type { Project } from '../../api/projects';
import type { Task, TaskInput } from '../../api/tasks';
import { TextField } from '../../components/TextField';
import { buttonClass, FormAlert } from '../../pages/LoginPage';
import { taskFormSchema, type TaskFormValues } from '../../schemas';
import { emptyTaskForm, formValuesToTaskInput, taskToFormValues } from './taskForm';

const SERVER_FIELDS = [
  'title',
  'description',
  'status',
  'priority',
  'due_date',
  'project',
] as const;

interface TaskFormProps {
  /** The task being edited. Leave undefined to create a new one. */
  task?: Task | undefined;
  projects: Project[];
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel?: () => void;
}

export function TaskForm({ task, projects, onSubmit, onCancel }: TaskFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: task ? taskToFormValues(task) : emptyTaskForm,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(formValuesToTaskInput(values));
      if (!task) form.reset(emptyTaskForm);
    } catch (err) {
      if (err instanceof ApiError) {
        for (const field of SERVER_FIELDS) {
          const message = err.fieldError(field);
          if (message) form.setError(field, { message });
        }
      }
      setFormError(errorMessage(err));
    }
  });

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
      aria-label={task ? 'Edit task' : 'New task'}
    >
      <TextField
        id="task-title"
        label="Title"
        maxLength={150}
        error={errors.title?.message}
        {...form.register('title')}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor="task-description" className="text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="task-description"
          rows={2}
          className="rounded border border-slate-300 px-3 py-2 focus:border-teal-500 focus:outline-none"
          {...form.register('description')}
        />
        {errors.description && <p className="text-sm text-red-600">{errors.description.message}</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField id="task-status" label="Status" {...form.register('status')}>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </SelectField>

        <SelectField id="task-priority" label="Priority" {...form.register('priority')}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </SelectField>

        <TextField
          id="task-due"
          label="Due date"
          type="date"
          error={errors.due_date?.message}
          {...form.register('due_date')}
        />

        <SelectField id="task-project" label="Project" {...form.register('project')}>
          <option value="">No project</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </SelectField>
      </div>

      <FormAlert message={formError} />

      <div className="flex gap-2">
        <button type="submit" disabled={isSubmitting} className={buttonClass}>
          {task ? 'Save changes' : 'Add task'}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-slate-300 px-4 py-2 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

type SelectFieldProps = ComponentProps<'select'> & { label: string; children: ReactNode };

/** Labelled native select, styled to match TextField. */
function SelectField({ label, id, children, ...selectProps }: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <select
        id={id}
        className="rounded border border-slate-300 bg-white px-3 py-2"
        {...selectProps}
      >
        {children}
      </select>
    </div>
  );
}
