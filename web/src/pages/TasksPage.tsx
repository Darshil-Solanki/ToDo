import { useCallback, useMemo, useState } from 'react';

import { errorMessage } from '../api/errors';
import type { Task, TaskFilters as Filters, TaskInput, TaskStatus } from '../api/tasks';
import { useAuth } from '../auth/useAuth';
import { Shell } from '../components/Shell';
import { ProjectPanel } from '../features/projects/ProjectPanel';
import { useProjects } from '../features/projects/useProjects';
import { TaskFilters } from '../features/tasks/TaskFilters';
import { TaskForm } from '../features/tasks/TaskForm';
import { TaskItem } from '../features/tasks/TaskItem';
import {
  useCreateTask,
  useDeleteTask,
  useTaskList,
  useUpdateTask,
} from '../features/tasks/useTasks';
import { buttonClass, FormAlert } from './LoginPage';

const PAGE_SIZE = 20;
const DEFAULT_FILTERS: Filters = { ordering: 'created_at', page: 1 };

export function TasksPage() {
  const { user, signOut } = useAuth();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [editing, setEditing] = useState<Task | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const tasks = useTaskList(filters);
  const projects = useProjects();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  // Stable, so the search debounce is not reset on every render.
  const changeFilters = useCallback((patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }, []);

  const projectList = useMemo(() => projects.data ?? [], [projects.data]);
  const projectNames = useMemo(
    () => new Map(projectList.map((project) => [project.id, project.name])),
    [projectList],
  );

  // If the filtered project is deleted, drop the filter so the list is not left empty by accident.
  const handleProjectDeleted = useCallback(
    (id: number) => {
      if (filters.project === id) changeFilters({ project: undefined });
    },
    [filters.project, changeFilters],
  );

  const saveTask = async (input: TaskInput) => {
    setActionError(null);
    if (editing) {
      await updateTask.mutateAsync({ id: editing.id, input });
      setEditing(null);
    } else {
      await createTask.mutateAsync(input);
    }
  };

  const changeStatus = (task: Task, status: TaskStatus) => {
    setActionError(null);
    updateTask.mutate(
      { id: task.id, input: { status } },
      {
        onError: (err) => {
          setActionError(errorMessage(err));
        },
      },
    );
  };

  const toggleDone = (task: Task) => {
    setActionError(null);
    updateTask.mutate(
      { id: task.id, input: { status: task.status === 'done' ? 'todo' : 'done' } },
      {
        onError: (err) => {
          setActionError(errorMessage(err));
        },
      },
    );
  };

  const removeTask = (task: Task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setActionError(null);
    if (editing?.id === task.id) setEditing(null);
    deleteTask.mutate(task.id, {
      onError: (err) => {
        setActionError(errorMessage(err));
      },
    });
  };

  const page = filters.page ?? 1;
  const count = tasks.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <Shell>
      <header className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <h1 className="text-xl font-semibold text-slate-800">Tasks</h1>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span>{user?.username}</span>
          <button
            type="button"
            onClick={() => {
              void signOut();
            }}
            className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </header>

      <ProjectPanel projects={projectList} onProjectDeleted={handleProjectDeleted} />

      <section className="border-b border-slate-200 bg-slate-50 p-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          {editing ? 'Edit task' : 'New task'}
        </h2>
        <TaskForm
          key={editing?.id ?? 'new'}
          task={editing ?? undefined}
          projects={projectList}
          onSubmit={saveTask}
          onCancel={
            editing
              ? () => {
                  setEditing(null);
                }
              : undefined
          }
        />
      </section>

      <section className="px-6 pt-4">
        <TaskFilters filters={filters} projects={projectList} onChange={changeFilters} />
        <div className="mt-3">
          <FormAlert message={actionError} />
        </div>
      </section>

      <section aria-label="Task list" className="mt-2">
        {tasks.isPending && <p className="px-6 py-8 text-slate-500">Loading tasks…</p>}
        {tasks.isError && <FormAlert message={errorMessage(tasks.error)} />}
        {tasks.data && tasks.data.results.length === 0 && (
          <p className="px-6 py-8 text-center text-slate-500">No tasks match. Add one above.</p>
        )}
        {tasks.data && tasks.data.results.length > 0 && (
          <ul>
            {tasks.data.results.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                projectName={task.project === null ? undefined : projectNames.get(task.project)}
                disabled={updateTask.isPending || deleteTask.isPending}
                onToggle={toggleDone}
                onStatusChange={changeStatus}
                onEdit={setEditing}
                onDelete={removeTask}
              />
            ))}
          </ul>
        )}
      </section>

      <footer className="flex items-center justify-between px-6 py-4 text-sm text-slate-600">
        <button
          type="button"
          className={buttonClass}
          disabled={!tasks.data?.previous}
          onClick={() => {
            changeFilters({ page: page - 1 });
          }}
        >
          Previous
        </button>
        <span>
          Page {page} of {totalPages} · {count} {count === 1 ? 'task' : 'tasks'}
        </span>
        <button
          type="button"
          className={buttonClass}
          disabled={!tasks.data?.next}
          onClick={() => {
            changeFilters({ page: page + 1 });
          }}
        >
          Next
        </button>
      </footer>
    </Shell>
  );
}
