import { useEffect, useState } from 'react';

import type { Project } from '../../api/projects';
import type { Priority, TaskFilters as Filters, TaskStatus } from '../../api/tasks';
import { ORDERING_OPTIONS } from './options';

const SEARCH_DEBOUNCE_MS = 300;

interface TaskFiltersProps {
  filters: Filters;
  projects: Project[];
  onChange: (patch: Partial<Filters>) => void;
}

export function TaskFilters({ filters, projects, onChange }: TaskFiltersProps) {
  const [searchText, setSearchText] = useState(filters.search ?? '');

  // Wait for a pause in typing before querying, so each keystroke does not send a request.
  useEffect(() => {
    if (searchText === (filters.search ?? '')) return;
    const timer = setTimeout(() => {
      onChange({ search: searchText });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [searchText, filters.search, onChange]);

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search"
        className="rounded border border-slate-300 px-3 py-2 sm:col-span-2"
        value={searchText}
        onChange={(event) => {
          setSearchText(event.target.value);
        }}
      />
      <select
        aria-label="Filter by status"
        className="rounded border border-slate-300 bg-white px-2 py-2"
        value={filters.status ?? ''}
        onChange={(event) => {
          onChange({ status: (event.target.value || undefined) as TaskStatus | undefined });
        }}
      >
        <option value="">All statuses</option>
        <option value="todo">To do</option>
        <option value="in_progress">In progress</option>
        <option value="done">Done</option>
      </select>
      <select
        aria-label="Sort tasks"
        className="rounded border border-slate-300 bg-white px-2 py-2"
        value={filters.ordering ?? 'created_at'}
        onChange={(event) => {
          onChange({ ordering: event.target.value });
        }}
      >
        {ORDERING_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by priority"
        className="rounded border border-slate-300 bg-white px-2 py-2 sm:col-span-2"
        value={filters.priority ?? ''}
        onChange={(event) => {
          onChange({ priority: (event.target.value || undefined) as Priority | undefined });
        }}
      >
        <option value="">Any priority</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
      <select
        aria-label="Filter by project"
        className="rounded border border-slate-300 bg-white px-2 py-2 sm:col-span-2"
        value={filters.project ?? ''}
        onChange={(event) => {
          onChange({ project: event.target.value ? Number(event.target.value) : undefined });
        }}
      >
        <option value="">All projects</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  );
}
