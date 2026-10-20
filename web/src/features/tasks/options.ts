export const ORDERING_OPTIONS = [
  { value: 'created_at', label: 'Oldest first' },
  { value: '-created_at', label: 'Newest first' },
  { value: 'due_date', label: 'Due date' },
  { value: 'title', label: 'Title' },
] as const;
