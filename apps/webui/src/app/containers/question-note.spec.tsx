import '@testing-library/jest-dom';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { enqueueSnackbar } from 'notistack';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import QuestionNote from './question-note';

vi.mock('notistack', () => ({ enqueueSnackbar: vi.fn() }));

describe('QuestionNote', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(enqueueSnackbar).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves the note once, one second after the last keystroke', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuestionNote note="" readOnly={false} onSave={onSave} />);
    const textarea = screen.getByLabelText('Note');

    fireEvent.change(textarea, { target: { value: 'Rev' } });
    await act(() => vi.advanceTimersByTimeAsync(500));
    fireEvent.change(textarea, { target: { value: 'Reviewed' } });
    await act(() => vi.advanceTimersByTimeAsync(999));
    expect(onSave).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Reviewed');
  });

  it('saves immediately when the field loses focus, without saving again later', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuestionNote note="" readOnly={false} onSave={onSave} />);
    const textarea = screen.getByLabelText('Note');

    fireEvent.change(textarea, { target: { value: 'Reviewed' } });
    fireEvent.blur(textarea);
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Reviewed');

    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('does not save on blur when nothing changed', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuestionNote note="Existing" readOnly={false} onSave={onSave} />);

    fireEvent.blur(screen.getByLabelText('Note'));
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(onSave).not.toHaveBeenCalled();
  });
  it('saves the pending note when the user moves to another question', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { unmount } = render(
      <QuestionNote note="" readOnly={false} onSave={onSave} />,
    );

    fireEvent.change(screen.getByLabelText('Note'), {
      target: { value: 'Reviewed' },
    });
    unmount();

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Reviewed');
  });

  it('shows Saving then Saved once the server confirms', async () => {
    let resolveSave: () => void = () => undefined;
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    render(<QuestionNote note="" readOnly={false} onSave={onSave} />);

    const textarea = screen.getByLabelText('Note');
    fireEvent.change(textarea, { target: { value: 'Reviewed' } });
    fireEvent.blur(textarea);
    expect(screen.getByText('Saving…')).toBeInTheDocument();

    await act(async () => resolveSave());
    expect(screen.getByText('Saved')).toHaveClass('text-success');
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('shows an error and keeps the text when the save fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<QuestionNote note="" readOnly={false} onSave={onSave} />);

    const textarea = screen.getByLabelText('Note');
    fireEvent.change(textarea, { target: { value: 'Reviewed' } });
    await act(async () => {
      fireEvent.blur(textarea);
    });

    expect(screen.getByText('Failed to save')).toHaveClass('text-error');
    expect(textarea).toHaveValue('Reviewed');
  });
  it('shows the placeholder, the character counter and caps the note at 2084 characters', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<QuestionNote note="Hello" readOnly={false} onSave={onSave} />);

    const textarea = screen.getByLabelText('Note');
    expect(textarea).toHaveAttribute(
      'placeholder',
      'Add a note for this question',
    );
    expect(textarea).toHaveAttribute('maxLength', '2084');
    expect(screen.getByText('5 / 2084')).toBeInTheDocument();
  });

  it('shows the note as a disabled field in read-only mode', () => {
    const onSave = vi.fn();
    render(<QuestionNote note="Frozen note" readOnly onSave={onSave} />);

    const textarea = screen.getByLabelText('Note');
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveValue('Frozen note');
    expect(screen.queryByText(/\/ 2084/)).not.toBeInTheDocument();
  });

  it('shows nothing in read-only mode when the note is empty', () => {
    const onSave = vi.fn();
    const { container } = render(
      <QuestionNote note="" readOnly onSave={onSave} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('takes the server value when the field is idle', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <QuestionNote note="Old" readOnly={false} onSave={onSave} />,
    );

    rerender(
      <QuestionNote
        note="Edited by a colleague"
        readOnly={false}
        onSave={onSave}
      />,
    );

    expect(screen.getByLabelText('Note')).toHaveValue('Edited by a colleague');
  });

  it('does not overwrite the text being typed with the server value', () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <QuestionNote note="Old" readOnly={false} onSave={onSave} />,
    );
    const textarea = screen.getByLabelText('Note');

    fireEvent.focus(textarea);
    fireEvent.change(textarea, { target: { value: 'Typing' } });
    rerender(
      <QuestionNote note="Refetched value" readOnly={false} onSave={onSave} />,
    );

    expect(textarea).toHaveValue('Typing');
  });
  it('waits for the running save to finish before sending the latest text', async () => {
    const resolvers: Array<() => void> = [];
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    render(<QuestionNote note="" readOnly={false} onSave={onSave} />);
    const textarea = screen.getByLabelText('Note');

    fireEvent.change(textarea, { target: { value: 'Draft' } });
    fireEvent.blur(textarea);
    fireEvent.change(textarea, { target: { value: 'Draft final' } });
    fireEvent.blur(textarea);
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Draft');

    await act(async () => resolvers[0]());
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith('Draft final');

    await act(async () => resolvers[1]());
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });

  it('keeps the unsaved text after a failed save and lets the user retry', async () => {
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(undefined);
    const { rerender } = render(
      <QuestionNote note="Old" readOnly={false} onSave={onSave} />,
    );
    const textarea = screen.getByLabelText('Note');

    fireEvent.change(textarea, { target: { value: 'Unsaved text' } });
    await act(async () => {
      fireEvent.blur(textarea);
    });
    rerender(<QuestionNote note="Old" readOnly={false} onSave={onSave} />);
    expect(textarea).toHaveValue('Unsaved text');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(onSave).toHaveBeenLastCalledWith('Unsaved text');
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });

  it('warns the user when the save sent while leaving the question fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network error'));
    const { unmount } = render(
      <QuestionNote note="" readOnly={false} onSave={onSave} />,
    );

    fireEvent.change(screen.getByLabelText('Note'), {
      target: { value: 'Reviewed' },
    });
    await act(async () => unmount());

    expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ variant: 'error' }),
    );
  });
});
