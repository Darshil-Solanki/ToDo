import { apiRequest, type Page } from './client';

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string | null;
  project: number | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** The payload the API accepts when creating or changing a task. */
export type TaskInput = Partial<
  Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date' | 'project'>
>;

export interface TaskFilters {
  status?: TaskStatus;
  priority?: Priority;
  project?: number;
  search?: string;
  ordering?: string;
  page?: number;
}

export function listTasks(filters: TaskFilters): Promise<Page<Task>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const query = params.toString();
  return apiRequest<Page<Task>>(`/tasks/${query ? `?${query}` : ''}`);
}

export function createTask(input: TaskInput): Promise<Task> {
  return apiRequest<Task>('/tasks/', { method: 'POST', body: input });
}

export function updateTask(id: number, input: TaskInput): Promise<Task> {
  return apiRequest<Task>(`/tasks/${String(id)}/`, { method: 'PATCH', body: input });
}

export function deleteTask(id: number): Promise<void> {
  return apiRequest<undefined>(`/tasks/${String(id)}/`, { method: 'DELETE' });
}
