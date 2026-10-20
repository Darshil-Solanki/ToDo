import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import type { Project } from '../../api/projects';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errors';
import { TextField } from '../../components/TextField';
import { buttonClass, FormAlert } from '../../pages/LoginPage';
import { projectSchema, type ProjectValues } from '../../schemas';
import { useCreateProject, useDeleteProject, useRenameProject } from './useProjects';

/** The server's message for the name field if it has one, otherwise a general message. */
function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    const fieldMessage = err.fieldError('name');
    if (fieldMessage) return fieldMessage;
  }
  return errorMessage(err);
}

interface ProjectPanelProps {
  projects: Project[];
  onProjectDeleted: (id: number) => void;
}

export function ProjectPanel({ projects, onProjectDeleted }: ProjectPanelProps) {
  const createProject = useCreateProject();
  const renameProject = useRenameProject();
  const deleteProject = useDeleteProject();

  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  const form = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '' },
  });

  const add = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await createProject.mutateAsync(values.name);
      form.reset();
    } catch (err) {
      setError(messageFor(err));
    }
  });

  const startRename = (project: Project) => {
    setError(null);
    setEditingId(project.id);
    setEditName(project.name);
  };

  const saveRename = async (project: Project) => {
    const parsed = projectSchema.safeParse({ name: editName });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a project name');
      return;
    }
    setError(null);
    try {
      await renameProject.mutateAsync({ id: project.id, name: parsed.data.name });
      setEditingId(null);
    } catch (err) {
      setError(messageFor(err));
    }
  };

  const removeProject = async (project: Project) => {
    if (
      !window.confirm(
        `Delete project "${project.name}"? Its tasks stay, but they will no longer belong to it.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await deleteProject.mutateAsync(project.id);
      onProjectDeleted(project.id);
    } catch (err) {
      setError(messageFor(err));
    }
  };

  return (
    <section aria-labelledby="projects-heading" className="border-b border-slate-200 p-6">
      <h2
        id="projects-heading"
        className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500"
      >
        Projects
      </h2>

      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          void add(event);
        }}
        noValidate
      >
        <div className="flex-1">
          <TextField
            id="project-name"
            label="New project name"
            maxLength={100}
            error={form.formState.errors.name?.message}
            {...form.register('name')}
          />
        </div>
        <button type="submit" className={buttonClass} disabled={createProject.isPending}>
          Add project
        </button>
      </form>

      <FormAlert message={error} />

      {projects.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No projects yet. Add one to group related tasks.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {projects.map((project) => (
            <li key={project.id} className="flex items-center gap-2">
              {editingId === project.id ? (
                <>
                  <input
                    aria-label={`Rename ${project.name}`}
                    className="flex-1 rounded border border-slate-300 px-3 py-1"
                    value={editName}
                    onChange={(event) => {
                      setEditName(event.target.value);
                    }}
                  />
                  <button
                    type="button"
                    className="rounded border border-teal-500 px-2 py-1 text-sm text-teal-700 hover:bg-teal-50"
                    onClick={() => {
                      void saveRename(project);
                    }}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-600 hover:bg-slate-50"
                    onClick={() => {
                      setEditingId(null);
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-slate-800">{project.name}</span>
                  <button
                    type="button"
                    className="rounded border border-teal-500 px-2 py-1 text-sm text-teal-700 hover:bg-teal-50"
                    onClick={() => {
                      startRename(project);
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-600 hover:bg-slate-50"
                    onClick={() => {
                      void removeProject(project);
                    }}
                  >
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
