import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import ProtectedRoute from './ProtectedRoute';
import { useAppAuth } from '../../context/AuthContext';

// Mock the AuthContext
vi.mock('../../context/AuthContext', () => ({
    useAppAuth: vi.fn(),
}));

describe('ProtectedRoute', () => {
    it('shows a loading spinner when isLoaded is false', () => {
        useAppAuth.mockReturnValue({ isLoaded: false, user: null });

        const { container } = render(
            <MemoryRouter>
                <ProtectedRoute />
            </MemoryRouter>
        );

        // Test for spinner presence
        expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    });

    it('shows sign-in gate when user is not logged in', () => {
        const login = vi.fn();
        useAppAuth.mockReturnValue({ isLoaded: true, user: null, login });

        render(
            <MemoryRouter initialEntries={['/protected']}>
                <Routes>
                    <Route path="/" element={<div data-testid="landing">Landing Page</div>} />
                    <Route element={<ProtectedRoute />}>
                        <Route path="/protected" element={<div data-testid="protected">Protected</div>} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByText('Sign in to continue')).toBeInTheDocument();
        expect(screen.queryByTestId('protected')).not.toBeInTheDocument();
    });

    it('renders child routes when user is logged in', () => {
        useAppAuth.mockReturnValue({ isLoaded: true, user: { id: 'user123' } });

        render(
            <MemoryRouter initialEntries={['/protected']}>
                <Routes>
                    <Route path="/" element={<div data-testid="landing">Landing Page</div>} />
                    <Route element={<ProtectedRoute />}>
                        <Route path="/protected" element={<div data-testid="protected">Protected</div>} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        expect(screen.getByTestId('protected')).toBeInTheDocument();
        expect(screen.queryByTestId('landing')).not.toBeInTheDocument();
    });
});
