import type { Task, TaskInput } from '../../api/tasks';
import type { TaskFormValues } from '../../schemas';

export const emptyTaskForm: TaskFormValues = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  due_date: '',
  project: '',
};

export function taskToFormValues(task: Task): TaskFormValues {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    due_date: task.due_date ?? '',
    project: task.project === null ? '' : String(task.project),
  };
}

/** Converts form strings to the shapes the API expects: empty means null. */
export function formValuesToTaskInput(values: TaskFormValues): TaskInput {
  return {
    title: values.title,
    description: values.description,
    status: values.status,
    priority: values.priority,
    due_date: values.due_date === '' ? null : values.due_date,
    project: values.project === '' ? null : Number(values.project),
  };
}
