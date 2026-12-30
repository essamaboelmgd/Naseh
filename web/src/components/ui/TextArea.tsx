import type { TextareaHTMLAttributes } from 'react';
import { FieldShell } from './Field';
import { controlClass } from './field-style';

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string | undefined;
}

export function TextArea({ label, hint, error, rows = 4, ...rest }: TextAreaProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className={controlClass(invalid, 'h-auto py-3')}>
          <textarea
            id={id}
            rows={rows}
            dir="auto"
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className="block w-full resize-y bg-transparent text-body text-ink-900 outline-none placeholder:text-ink-600"
            {...rest}
          />
        </div>
      )}
    </FieldShell>
  );
}
