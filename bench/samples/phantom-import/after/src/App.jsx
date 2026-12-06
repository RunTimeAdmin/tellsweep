import React, { useEffect, useState } from 'react';

export default function App() {
  const [data, setData] = useState('');
  useEffect(() => { fetch('/api').then((r) => r.text()).then(setData); }, []);
  return <p>{data}</p>;
}
