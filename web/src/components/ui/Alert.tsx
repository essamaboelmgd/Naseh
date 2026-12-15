import { CircleAlert } from 'lucide-react';

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-2.5 rounded-field bg-danger-50 px-4 py-3 text-caption-medium text-danger-500"
    >
      <CircleAlert className="size-[18px] shrink-0" aria-hidden />
      {message}
    </p>
  );
}
