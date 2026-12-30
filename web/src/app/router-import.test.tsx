import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { router } from './router';

function CurrentLocation() {
  const location = useLocation();
  return (
    <output>
      {location.pathname}
      {location.search}
    </output>
  );
}

describe('/import redirect', () => {
  it('redirects to statement capture', async () => {
    await act(async () => {
      await router.navigate('/import');
    });

    const importElement = router.state.matches.find((match) => match.route.path === 'import')?.route
      .element;
    expect(importElement).toBeDefined();

    render(
      <MemoryRouter initialEntries={['/import']}>
        <Routes>
          <Route path="/import" element={importElement} />
          <Route path="/capture" element={<CurrentLocation />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('/capture?source=statement')).toBeInTheDocument();
  });
});
