import type { Priority, Task, TaskStatus } from '../../api/tasks';

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
};
const STATUS_CLASS: Record<TaskStatus, string> = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-sky-100 text-sky-800',
  done: 'bg-emerald-100 text-emerald-800',
};

const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const PRIORITY_CLASS: Record<Priority, string> = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-red-100 text-red-700',
};

interface TaskItemProps {
  task: Task;
  projectName: string | undefined;
  disabled: boolean;
  onToggle: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskItem({
  task,
  projectName,
  disabled,
  onToggle,
  onStatusChange,
  onEdit,
  onDelete,
}: TaskItemProps) {
  const done = task.status === 'done';
  return (
    <li className="flex items-start gap-3 border-b border-slate-200 px-4 py-3">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 accent-teal-600"
        checked={done}
        disabled={disabled}
        onChange={() => {
          onToggle(task);
        }}
        aria-label={`Mark "${task.title}" as ${done ? 'to do' : 'done'}`}
      />

      <div className="min-w-0 flex-1">
        <p className={done ? 'text-slate-400 line-through' : 'text-slate-800'}>
          {/* Titles are rendered as text by React, so they cannot inject markup. */}
          {task.title}
        </p>
        {task.description && <p className="mt-1 text-sm text-slate-500">{task.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_CLASS[task.status]}`}>
            {STATUS_LABEL[task.status]}
          </span>
          <span className={`rounded-full px-2 py-0.5 font-medium ${PRIORITY_CLASS[task.priority]}`}>
            {PRIORITY_LABEL[task.priority]}
          </span>
          {task.due_date && <span>Due {task.due_date}</span>}
          {projectName && <span>• {projectName}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-2">
        <select
          aria-label={`Status of "${task.title}"`}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-sm"
          value={task.status}
          disabled={disabled}
          onChange={(event) => {
            onStatusChange(task, event.target.value as TaskStatus);
          }}
        >
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
        <button
          type="button"
          onClick={() => {
            onEdit(task);
          }}
          className="rounded border border-teal-500 px-2 py-1 text-sm text-teal-700 hover:bg-teal-50"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => {
            onDelete(task);
          }}
          className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-600 hover:bg-slate-50"
        >
          Delete
        </button>
      </div>
    </li>
  );
}
