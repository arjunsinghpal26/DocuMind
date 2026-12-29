import { useEffect, useState } from 'react';

// Pages live in the address after "#", so Back, Forward and refresh work on any static host.
const PAGES = ['dashboard', 'documents', 'chat', 'history', 'settings'];

function read() {
  const [page, id] = location.hash.replace(/^#\/?/, '').split('/');
  return { page: PAGES.includes(page) ? page : 'dashboard', id: id || null };
}

export const go = (page) => {
  location.hash = `/${page}`;
};

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => setRoute(read());
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  return route;
}
