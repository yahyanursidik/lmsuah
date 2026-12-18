import { useState } from 'react';

// Re-read the local collection only after a successful write.
export function useCollectionChange() {
  const [error, setError] = useState('');
  const [, refresh] = useState(0);

  function change(write: () => unknown) {
    try {
      const result = write();
      setError('');
      refresh(value => value + 1);
      return result;
    } catch {
      setError('Perubahan gagal disimpan. Periksa izin dan ruang penyimpanan browser.');
      return undefined;
    }
  }

  return { error, change };
}
