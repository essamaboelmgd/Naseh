import { Select } from '@/components/ui/Field';
import { searchOptions, type SelectOption } from '@/components/ui/select-options';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';

const MAX_GROUP = 40;

/** The person's own debt groups; typing a name that is not there offers to start it. */
export function GroupPicker({
  groups,
  value,
  onChange,
}: {
  groups: readonly string[];
  value: string;
  onChange: (group: string) => void;
}) {
  const { t } = useTranslation();
  const known = value && !groups.includes(value) ? [value, ...groups] : groups;
  const options: SelectOption[] = [
    { value: '', label: say('من غير مجموعة', 'No group') },
    ...known.map((group) => ({ value: group, label: group })),
  ];
  const fresh = (typed: string): SelectOption[] => {
    const name = typed.trim().slice(0, MAX_GROUP);
    if (!name || known.includes(name)) return [];
    return [{ value: name, label: say(`مجموعة جديدة: «${name}»`, `New group: “${name}”`) }];
  };
  return (
    <Select
      label={t('المجموعة')}
      value={value}
      options={options}
      searchable
      searchPlaceholder={say('ابحث أو اكتب مجموعة جديدة', 'Search or type a new group')}
      search={(shown, typed) => [...searchOptions(shown, typed), ...fresh(typed)]}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
