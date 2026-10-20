import { apiRequest } from './client';

export interface Project {
  id: number;
  name: string;
  created_at: string;
}

/** Every project the user owns. The API does not paginate this list. */
export function listProjects(): Promise<Project[]> {
  return apiRequest<Project[]>('/projects/');
}

export function createProject(name: string): Promise<Project> {
  return apiRequest<Project>('/projects/', { method: 'POST', body: { name } });
}

export function renameProject(id: number, name: string): Promise<Project> {
  return apiRequest<Project>(`/projects/${String(id)}/`, { method: 'PATCH', body: { name } });
}

export function deleteProject(id: number): Promise<void> {
  return apiRequest<undefined>(`/projects/${String(id)}/`, { method: 'DELETE' });
}
