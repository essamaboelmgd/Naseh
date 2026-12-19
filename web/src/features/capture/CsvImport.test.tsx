import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CsvImport } from './CsvImport';
import { MAX_STATEMENT_BYTES } from './statement-file';

describe('statement document extraction', () => {
  it('sends a selected PDF only after consent and opens review without importing', async () => {
    const user = userEvent.setup();
    const onExtract = vi.fn().mockResolvedValue({ text: '2026-01-01|-65|قهوة' });
    const onImport = vi.fn();
    render(<CsvImport accounts={[]} busy={false} onExtract={onExtract} onImport={onImport} />);
    const file = new File(['%PDF'], 'statement.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'arrayBuffer', {
      value: () => Promise.resolve(new Uint8Array([37, 80, 68, 70]).buffer),
    });
    fireEvent.change(screen.getByLabelText('ملف PDF أو XLSX'), { target: { files: [file] } });
    expect(onExtract).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'ابعت للاستخراج والمراجعة' }));
    await screen.findByText('النص المستخرج');
    expect(onExtract).toHaveBeenCalledWith({ format: 'PDF', base64: 'JVBERg==' });
    expect(onImport).not.toHaveBeenCalled();
  });

  it('rejects oversized documents before upload', () => {
    const onExtract = vi.fn();
    render(<CsvImport accounts={[]} busy={false} onExtract={onExtract} onImport={vi.fn()} />);
    const file = new File([new Uint8Array(MAX_STATEMENT_BYTES + 1)], 'statement.xlsx');
    fireEvent.change(screen.getByLabelText('ملف PDF أو XLSX'), { target: { files: [file] } });
    expect(screen.getByRole('alert')).toHaveTextContent('4 ميجابايت');
    expect(onExtract).not.toHaveBeenCalled();
  });
});
