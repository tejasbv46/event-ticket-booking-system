import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/client';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { User } from '../types/models';

export function renderAppAt(initialEntries: string[] = ['/'], authUser?: User) {
  localStorage.clear();
  if (authUser) {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-jwt-token');
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authUser));
  }

  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}
