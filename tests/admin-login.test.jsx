import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Login } from '../admin/src/pages/Login.jsx';

test('menampilkan error saat password salah', async () => {
  const fetcher = vi.fn(async () => ({ error: 'UNAUTHORIZED' }));
  const user = userEvent.setup();
  render(<Login fetcher={fetcher} onSuccess={() => {}} />);
  await user.type(screen.getByLabelText(/kata sandi/i), 'salah');
  await user.click(screen.getByRole('button', { name: /masuk/i }));
  expect(await screen.findByText(/kata sandi salah/i)).toBeInTheDocument();
});
