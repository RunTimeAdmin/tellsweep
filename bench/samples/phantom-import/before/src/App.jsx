import React from 'react';
import { useFetch } from 'react-fetch-hooks-pro';

export default function App() {
  const data = useFetch('/api');
  return <p>{data}</p>;
}
