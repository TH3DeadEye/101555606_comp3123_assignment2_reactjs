import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextInput } from './TextInput';

const props = { id: 'name', label: 'Name', value: '', onChange: () => undefined };

describe('TextInput', () => {
  it('shows only the hint when there is no error', () => {
    render(<TextInput {...props} hint="3 to 30 letters" />);
    expect(screen.getByText('3 to 30 letters')).toBeInTheDocument();
  });

  it('shows only the error when there is no hint', () => {
    render(<TextInput {...props} error="Name is required." />);
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
  });

  it('keeps the hint visible next to an error, with the error on its own line', () => {
    render(<TextInput {...props} error="That username is already taken." hint="3 to 30 letters" />);

    const error = screen.getByText('That username is already taken.');
    expect(screen.getByText(/3 to 30 letters/)).toBeInTheDocument();
    // A block element: an inline one would run the hint on straight after the error text.
    expect(error.tagName).toBe('DIV');
  });

  it('marks the field invalid and ties both messages to the input', () => {
    render(<TextInput {...props} error="Name is required." hint="A hint" />);

    const input = screen.getByRole('textbox', { name: /name/i });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription(/Name is required\.\s*A hint/);
  });
});
