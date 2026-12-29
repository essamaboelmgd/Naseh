import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowRight, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { usePersonStatement } from '@/features/debts/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { messageFor } from '@/lib/api/client';
import { formatDate } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { statementRows, statementTotals } from './statement';

export function StatementPage() {
  const { t: tr } = useTranslation();
  const { id = '' } = useParams();
  const statement = usePersonStatement(id);

  if (statement.isPending) return <PageSpinner />;
  if (statement.isError) return <PageError message={messageFor(statement.error)} />;
  const { person, currencies } = statement.data;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to={`/people/${person.id}`}
          className="inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
        >
          <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
          {person.name}
        </Link>
        <Button
          variant="primary"
          icon={<Printer className="size-5" />}
          onClick={() => {
            window.print();
          }}
        >
          {tr('اطبع')}
        </Button>
      </div>

      <header className="mb-6 flex flex-col gap-1">
        <p className="text-caption text-ink-600">{tr('كشف حساب · ناصح')}</p>
        <h1 className="text-h1">{person.name}</h1>
        <p className="text-caption text-ink-600">
          {say(
            `اتطلع في ${formatDate(new Date().toISOString())}`,
            `Generated on ${formatDate(new Date().toISOString())}`,
          )}
        </p>
      </header>

      {currencies.length === 0 ? (
        <Card className="p-6 text-body text-ink-600">
          {say(`مفيش معاملات مع ${person.name} لسه.`, `No transactions with ${person.name} yet.`)}
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <p className="text-caption text-ink-600">
            {say(
              `مدين: اللي زاد على ${person.name}. دائن: اللي قلّ عليه. الرصيد «عليه» يعني هو مديون ليك، و«له» يعني إنت مديون له.`,
              `Debit: amounts added to ${person.name}. Credit: amounts paid back. A balance marked “owes you” means they owe you; “you owe” means you owe them.`,
            )}
          </p>
          {currencies.map((block) => (
            <section
              key={block.currency}
              aria-label={say(
                `كشف بـ${currencyLabel(block.currency)}`,
                `Statement in ${currencyLabel(block.currency)}`,
              )}
              className="flex flex-col gap-4 break-inside-avoid"
            >
              <h2 className="text-h3">{currencyLabel(block.currency)}</h2>
              <Card className="overflow-x-auto print:border-0">
                <table className="w-full border-collapse text-start text-caption sm:text-body">
                  <thead>
                    <tr className="border-b border-line-default bg-bg-soft text-caption text-ink-600 print:bg-transparent">
                      <th scope="col" className="px-2 py-3 sm:px-4 text-start font-medium">
                        {tr('التاريخ')}
                      </th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-start font-medium">
                        {tr('البيان')}
                      </th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-start font-medium">
                        {tr('مدين')}
                      </th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-start font-medium">
                        {tr('دائن')}
                      </th>
                      <th scope="col" className="px-2 py-3 sm:px-4 text-start font-medium">
                        {tr('الرصيد')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-default">
                    {statementRows(block).map((row) => (
                      <tr key={row.key}>
                        <td className="px-2 py-3 sm:px-4 text-caption">{row.date}</td>
                        <td className="px-2 py-3 sm:px-4">{row.description}</td>
                        <td className="tabular px-2 py-3 sm:px-4">{row.debit}</td>
                        <td className="tabular px-2 py-3 sm:px-4">{row.credit}</td>
                        <td className="tabular px-2 py-3 sm:px-4 text-caption-medium sm:text-body-strong">
                          {row.balance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
                {statementTotals(block).map((total) => (
                  <div key={total.label} className="flex flex-col gap-0.5">
                    <dt className="text-caption text-ink-600">{total.label}</dt>
                    <dd className="tabular text-body-strong">{total.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
