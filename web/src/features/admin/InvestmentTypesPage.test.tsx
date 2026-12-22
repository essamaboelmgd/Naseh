import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { InvestmentType } from '@/lib/api/client';
import * as api from '@/lib/api/client';
import { InvestmentTypesPage } from './InvestmentTypesPage';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  getAdminInvestmentTypes: vi.fn(),
  postAdminInvestmentTypes: vi.fn(),
  patchAdminInvestmentTypesById: vi.fn(),
}));

const certificate: InvestmentType = {
  id: 'cert',
  kind: 'CERTIFICATE',
  nameAr: 'شهادة بنكية',
  nameEn: 'Bank certificate',
  active: true,
  defaultAnnualRateBp: 2700,
  payoutOptions: ['MONTHLY', 'AT_MATURITY'],
};
const retired: InvestmentType = {
  ...certificate,
  id: 'old',
  nameAr: 'قديم',
  nameEn: 'Old',
  active: false,
};

const reply = (data: unknown) => Promise.resolve({ data, response: new Response() }) as never;

function show(types: InvestmentType[] = [certificate, retired]) {
  vi.mocked(api.getAdminInvestmentTypes).mockReturnValue(reply({ types }));
  vi.mocked(api.postAdminInvestmentTypes).mockReturnValue(reply(certificate));
  vi.mocked(api.patchAdminInvestmentTypesById).mockReturnValue(reply(certificate));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InvestmentTypesPage />
    </QueryClientProvider>,
  );
}

describe('investment types admin page', () => {
  it('lists every type with its rate, payouts and state', async () => {
    show();
    expect(await screen.findByText('شهادة بنكية')).toBeInTheDocument();
    expect(screen.getByText('Bank certificate')).toBeInTheDocument();
    expect(screen.getAllByText(/27%/)).toHaveLength(2);
    expect(screen.getAllByText('شهري').length).toBeGreaterThan(0);
    expect(screen.getAllByText('في الاستحقاق').length).toBeGreaterThan(0);
    expect(screen.getByRole('switch', { name: 'شهادة بنكية' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'قديم' })).not.toBeChecked();
  });

  it('adds a type with a rate in percent and chosen payout options', async () => {
    show();
    await screen.findByText('شهادة بنكية');
    fireEvent.change(screen.getByLabelText('الاسم بالعربي'), { target: { value: 'وديعة' } });
    fireEvent.change(screen.getByLabelText('الاسم بالإنجليزي'), { target: { value: 'Deposit' } });
    fireEvent.change(screen.getByLabelText('نسبة العائد الافتراضية (%)'), {
      target: { value: '25.5' },
    });
    fireEvent.click(screen.getByLabelText('كل 3 شهور'));
    fireEvent.click(screen.getByRole('button', { name: 'ضيف النوع' }));
    await waitFor(() =>
      expect(api.postAdminInvestmentTypes).toHaveBeenCalledWith({
        body: {
          kind: 'CERTIFICATE',
          nameAr: 'وديعة',
          nameEn: 'Deposit',
          defaultAnnualRateBp: 2550,
          payoutOptions: ['QUARTERLY'],
        },
      }),
    );
  });

  it('does not send a type without both names', async () => {
    show();
    await screen.findByText('شهادة بنكية');
    fireEvent.change(screen.getByLabelText('الاسم بالعربي'), { target: { value: 'وديعة' } });
    fireEvent.click(screen.getByRole('button', { name: 'ضيف النوع' }));
    expect(await screen.findByText('اكتب الاسم بالعربي والإنجليزي.')).toBeInTheDocument();
    expect(api.postAdminInvestmentTypes).not.toHaveBeenCalled();
  });

  it('disables a type with the switch', async () => {
    show();
    fireEvent.click(await screen.findByRole('switch', { name: 'شهادة بنكية' }));
    await waitFor(() =>
      expect(api.patchAdminInvestmentTypesById).toHaveBeenCalledWith({
        path: { id: 'cert' },
        body: { active: false },
      }),
    );
  });

  it('edits the names, rate and payouts of a type', async () => {
    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'عدّل' }))[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    const rate = within(dialog).getByLabelText('نسبة العائد الافتراضية (%)');
    fireEvent.change(rate, { target: { value: '' } });
    fireEvent.click(within(dialog).getByLabelText('شهري'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.patchAdminInvestmentTypesById).toHaveBeenCalledWith({
        path: { id: 'cert' },
        body: {
          nameAr: 'شهادة بنكية',
          nameEn: 'Bank certificate',
          defaultAnnualRateBp: null,
          payoutOptions: ['AT_MATURITY'],
        },
      }),
    );
  });
});
