import { useEffect, useState } from 'react';
import './App.css';

function formatCellValue(value) {
  if (value == null) {
    return '';
  }

  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function App() {
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        const response = await fetch(
          'https://35kkesh2qwr3hkhtlwzjisggrm0acpnv.lambda-url.ap-south-1.on.aws/',
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const body = await response.text();
        let result;

        try {
          result = JSON.parse(body);
        } catch {
          result = body;
        }

        setData(result);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load the response.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadData();
    return () => controller.abort();
  }, []);

  const rows = Array.isArray(data)
    ? data
    : data !== null && typeof data === 'object'
      ? [data]
      : [];
  const columns = [...new Set(
    rows.flatMap((row) =>
      row !== null && typeof row === 'object' ? Object.keys(row) : ['Value'],
    ),
  )];

  return (
    <main className="api-page">
      <h1>API response</h1>
      {isLoading && <p role="status">Loading response…</p>}
      {error && <p role="alert">{error}</p>}
      {data !== undefined &&
        (Array.isArray(data) ||
        (data !== null && typeof data === 'object') ? (
          rows.length === 0 ? (
            <p>No records found.</p>
          ) : (
            <div className="api-table-wrap" role="region" aria-label="API response table" tabIndex={0}>
              <table className="api-table">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column} scope="col">{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {columns.map((column) => (
                        <td key={column}>
                          {row !== null && typeof row === 'object'
                            ? formatCellValue(row[column])
                            : column === 'Value'
                              ? formatCellValue(row)
                              : ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <p>{formatCellValue(data)}</p>
        ))}
    </main>
  );
}

export default App;