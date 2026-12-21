import { IMPORT_QUERY_MAX, MAX_IMPORT } from '@tillerly/contracts/projects/projects.constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Async } from '@tillerly/ui/organisms/Async';
import { LoadMore } from '@tillerly/ui/organisms/LoadMore';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/form/use-debounced-value';
import {
  DEFAULT_CODE_HOST,
  importBodyOf,
  importSubmitOf,
  listedNameOf,
  noRepositoryOf,
  shownCodeHostOf,
  toggled,
} from '../import-selection';
import { useImportable, useImportChoices, useImportProjects } from '../queries';
import { CodeHostPicker } from './CodeHostPicker';
import { CodeHostRefusal } from './CodeHostRefusal';
import { ImportableList } from './ImportableList';

// Which code host the list was read on, named once the choices are read (D229).
const ListedOn = ({ name }: { name: string | null }) => {
  const { t } = useTranslation('workspace');
  if (name === null) {
    return null;
  }
  return <h3 className="text-sm font-medium">{t('import.listedOn', { name })}</h3>;
};

// The code host, the search, the repositories of the code host by pages, and the import of the ones
// checked. Another code host starts the checks over: they are its repositories.
export const ImportForm = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation('workspace');
  const [codeHost, setCodeHost] = useState(DEFAULT_CODE_HOST);
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const choices = useImportChoices();
  const shown = shownCodeHostOf(codeHost, choices.data ?? null);
  const importable = useImportable(codeHost, query);
  const save = useImportProjects();
  const body = importBodyOf(selected, shown);
  const submit = importSubmitOf(selected);
  const empty = noRepositoryOf(query);

  const importChecked = () => {
    if (body) {
      save.mutate(body, {
        onSuccess: (result) => {
          toast.success(t('import.done', { count: result.imported }));
          onDone();
        },
      });
    }
  };

  const chooseCodeHost = (next: string) => {
    setCodeHost(next);
    setSelected(new Set());
  };

  return (
    <>
      <CodeHostPicker choices={choices.data ?? null} value={shown} onChange={chooseCodeHost} />
      <FormField label={t('import.search')}>
        {(id) => (
          <Input
            id={id}
            type="search"
            value={search}
            maxLength={IMPORT_QUERY_MAX}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('import.searchPlaceholder')}
          />
        )}
      </FormField>
      <ListedOn name={listedNameOf(choices.data ?? null, shown)} />
      <Async
        query={importable}
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState>{t(empty.key, empty.values)}</EmptyState>}
      >
        {(list) => (
          <ImportableList
            repositories={list}
            selected={selected}
            onToggle={(slug) => setSelected((current) => toggled(current, slug))}
          />
        )}
      </Async>
      <CodeHostRefusal failed={importable.isLoadingError} codeHost={shown} />
      <LoadMore list={importable} />
      <FieldDescription>{t('import.max', { count: MAX_IMPORT })}</FieldDescription>
      <ErrorNotice error={save.error} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t('import.cancel')}
        </Button>
        <BusyButton busy={save.isPending} disabled={body === null} onClick={importChecked}>
          {t(submit.key, submit.values)}
        </BusyButton>
      </DialogFooter>
    </>
  );
};
