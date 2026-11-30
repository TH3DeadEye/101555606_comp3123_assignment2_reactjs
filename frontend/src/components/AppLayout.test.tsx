import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/render';
import { AppLayout } from './AppLayout';

const app = (
  <Routes>
    <Route element={<AppLayout />}>
      <Route
        path="/one"
        element={
          <>
            <h1>page one</h1>
            <Link to="/two">go to two</Link>
            <Link to="/form">go to the form</Link>
          </>
        }
      />
      <Route path="/two" element={<h1>page two</h1>} />
      <Route
        path="/form"
        element={
          <>
            <h1>the form</h1>
            {/* a page that puts the cursor in its first field, like the login page */}
            <input aria-label="first field" autoFocus />
          </>
        }
      />
    </Route>
  </Routes>
);

describe('AppLayout', () => {
  it('has a skip link that points at the main area', () => {
    renderWithProviders(app, { route: '/one' });

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('does not steal the focus when the first page loads', async () => {
    renderWithProviders(app, { route: '/one' });
    await screen.findByRole('heading', { name: 'page one' });

    expect(screen.getByRole('main')).not.toHaveFocus();
  });

  it('moves the focus into the main area after navigating to another page', async () => {
    const user = userEvent.setup();
    renderWithProviders(app, { route: '/one' });

    await user.click(await screen.findByRole('link', { name: 'go to two' }));

    expect(await screen.findByRole('heading', { name: 'page two' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('leaves the focus alone when the new page already focused one of its own fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(app, { route: '/one' });

    await user.click(await screen.findByRole('link', { name: 'go to the form' }));

    expect(await screen.findByRole('heading', { name: 'the form' })).toBeInTheDocument();
    // Taking the focus away would blur the field, which a form reads as "the user left it empty".
    expect(screen.getByRole('textbox', { name: 'first field' })).toHaveFocus();
    expect(screen.getByRole('main')).not.toHaveFocus();
  });
});
