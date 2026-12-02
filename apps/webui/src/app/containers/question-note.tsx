import { enqueueSnackbar } from 'notistack';
import { useEffect, useId, useRef, useState } from 'react';

import { QUESTION_NOTE_MAX_LENGTH } from '@shared/api-schema';

const SAVE_DELAY_IN_MILLISECONDS = 1000;
const SAVED_MESSAGE_DURATION_IN_MILLISECONDS = 3000;
const UNSAVED_NOTE_MESSAGE =
  'Your note could not be saved. Go back to the question to try again.';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function QuestionNote({
  note,
  readOnly,
  onSave,
}: {
  note: string;
  readOnly: boolean;
  onSave: (note: string) => Promise<void>;
}) {
  const textareaId = useId();
  const [value, setValue] = useState(note);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedMessageTimeout = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  // Text typed but not sent yet (waiting for the debounce or for the running save).
  const pendingValue = useRef<string | null>(null);
  // Text whose save failed and that the server does not have.
  const failedValue = useRef<string | null>(null);
  const isSaving = useRef(false);
  const isFocused = useRef(false);
  const isMounted = useRef(true);
  const onSaveReference = useRef(onSave);
  onSaveReference.current = onSave;

  const updateStatus = (status: SaveStatus) => {
    if (!isMounted.current) return;
    if (savedMessageTimeout.current) clearTimeout(savedMessageTimeout.current);
    setSaveStatus(status);
    if (status === 'saved') {
      savedMessageTimeout.current = setTimeout(
        () => setSaveStatus('idle'),
        SAVED_MESSAGE_DURATION_IN_MILLISECONDS,
      );
    }
  };

  // Saves run one at a time so that an older text can never overwrite a newer one.
  const sendPendingValue = async () => {
    if (isSaving.current || pendingValue.current === null) return;
    const valueToSave = pendingValue.current;
    pendingValue.current = null;
    isSaving.current = true;
    updateStatus('saving');
    try {
      await onSaveReference.current(valueToSave);
      failedValue.current = null;
      if (pendingValue.current === null) updateStatus('saved');
    } catch {
      if (pendingValue.current === null) {
        failedValue.current = valueToSave;
        updateStatus('error');
        if (!isMounted.current) {
          enqueueSnackbar({ message: UNSAVED_NOTE_MESSAGE, variant: 'error' });
        }
      }
    } finally {
      isSaving.current = false;
    }
    if (pendingValue.current !== null) await sendPendingValue();
  };

  const flushPendingSave = () => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = null;
    void sendPendingValue();
  };

  const retryFailedSave = () => {
    if (failedValue.current === null) return;
    pendingValue.current = failedValue.current;
    failedValue.current = null;
    flushPendingSave();
  };

  const flushPendingSaveReference = useRef(flushPendingSave);
  flushPendingSaveReference.current = flushPendingSave;

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      if (savedMessageTimeout.current) {
        clearTimeout(savedMessageTimeout.current);
      }
      if (failedValue.current !== null) {
        enqueueSnackbar({ message: UNSAVED_NOTE_MESSAGE, variant: 'error' });
      }
      flushPendingSaveReference.current();
    };
  }, []);

  // Take the server value (e.g. a colleague's edit) only when it cannot erase local text.
  useEffect(() => {
    const hasLocalChanges =
      isFocused.current ||
      isSaving.current ||
      pendingValue.current !== null ||
      failedValue.current !== null;
    if (!hasLocalChanges) setValue(note);
  }, [note]);

  if (readOnly) {
    if (!note) return null;
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={textareaId} className="font-medium">
          Note
        </label>
        <textarea
          id={textareaId}
          className="textarea textarea-bordered w-full"
          value={note}
          disabled
        />
      </div>
    );
  }

  const handleChange = (nextValue: string) => {
    setValue(nextValue);
    pendingValue.current = nextValue;
    failedValue.current = null;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(
      flushPendingSave,
      SAVE_DELAY_IN_MILLISECONDS,
    );
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-row items-center justify-between">
        <label htmlFor={textareaId} className="font-medium">
          Note
        </label>
        {saveStatus === 'saving' && (
          <span className="text-sm text-base-content/60">Saving…</span>
        )}
        {saveStatus === 'saved' && (
          <span className="text-sm text-success">Saved</span>
        )}
        {saveStatus === 'error' && (
          <span className="flex flex-row items-center gap-2">
            <span className="text-sm text-error">Failed to save</span>
            <button
              type="button"
              className="btn btn-xs btn-ghost text-error"
              onClick={retryFailedSave}
            >
              Retry
            </button>
          </span>
        )}
      </div>
      <textarea
        id={textareaId}
        className="textarea textarea-bordered w-full min-h-24"
        placeholder="Add a note for this question"
        maxLength={QUESTION_NOTE_MAX_LENGTH}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onFocus={() => {
          isFocused.current = true;
        }}
        onBlur={() => {
          isFocused.current = false;
          flushPendingSave();
        }}
      />
      <span className="self-end text-xs text-base-content/60">
        {value.length} / {QUESTION_NOTE_MAX_LENGTH}
      </span>
    </div>
  );
}

export default QuestionNote;
