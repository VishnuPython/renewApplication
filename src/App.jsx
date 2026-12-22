import { useEffect, useState } from 'react';
import './App.css';

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatCellValue(value) {
  if (value == null) {
    return '';
  }

  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

const RANGE_OPTIONS = [
  { value: '30-past-next-30-due', label: '30 Days Past, Next 30 Days Due' },
  { value: '60-days', label: '60 Days' },
  { value: '90-days', label: '90 Days' },
  { value: '6-months', label: '6 Months' },
  { value: '1-year', label: '1 Year' },
  { value: '2-years', label: '2 Years' },
  { value: '3-years', label: '3 Years' },
];

function getDateRange(rangeValue) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today);
  const end = new Date(today);

  if (rangeValue === '30-past-next-30-due') {
    start.setDate(today.getDate() - 30);
    end.setDate(today.getDate() + 30);
  } else if (rangeValue === '60-days') {
    end.setDate(today.getDate() + 60);
  } else if (rangeValue === '90-days') {
    end.setDate(today.getDate() + 90);
  } else if (rangeValue === '6-months') {
    end.setMonth(today.getMonth() + 6);
  } else if (rangeValue === '1-year') {
    end.setFullYear(today.getFullYear() + 1);
  } else if (rangeValue === '2-years') {
    end.setFullYear(today.getFullYear() + 2);
  } else if (rangeValue === '3-years') {
    end.setFullYear(today.getFullYear() + 3);
  }

  return { start, end };
}

function findRows(items, rangeValue) {
  const { start, end } = getDateRange(rangeValue);

  return items.filter((item) => {
    const renewalDate = new Date(item.RenewalDate);

    if (Number.isNaN(renewalDate.getTime())) {
      return false;
    }

    renewalDate.setHours(0, 0, 0, 0);
    return renewalDate >= start && renewalDate <= end;
  });
}

function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState('30-past-next-30-due');

  useEffect(() => {
    function handlePopState() {
      setPath(window.location.pathname);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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

  function navigate(event, nextPath) {
    event.preventDefault();
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  }

  if (path === '/date-range') {
    const { start, end } = getDateRange(selectedRange);
    const dateRows = [
      { Period: 'Start date', Date: formatDate(start) },
      { Period: 'End date', Date: formatDate(end) },
    ];
    const filteredRows = findRows(rows, selectedRange);
    const dateColumns = [...new Set(
      filteredRows.flatMap((row) =>
        row !== null && typeof row === 'object' ? Object.keys(row) : ['Value'],
      ),
    )];

    return (
      <main className="api-page">
        <nav className="page-nav" aria-label="Pages">
          <a href="/" onClick={(event) => navigate(event, '/')}>API response</a>
          <a href="/date-range" aria-current="page" onClick={(event) => navigate(event, '/date-range')}>Date range</a>
        </nav>
        <h1>Date range</h1>
        <div className="range-filter">
          <label htmlFor="range-select">Renewal period</label>
          <select
            id="range-select"
            value={selectedRange}
            onChange={(event) => setSelectedRange(event.target.value)}
          >
            {RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="api-table-wrap" role="region" aria-label="Date range table" tabIndex={0}>
          <table className="api-table">
            <thead>
              <tr>
                <th scope="col">Period</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {dateRows.map((row) => (
                <tr key={row.Period}>
                  <td>{row.Period}</td>
                  <td>{row.Date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredRows.length > 0 && (
          <div className="api-table-wrap" role="region" aria-label="Renewals in date range" tabIndex={0}>
            <table className="api-table">
              <thead>
                <tr>
                  {dateColumns.map((column) => (
                    <th key={column} scope="col">{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {dateColumns.map((column) => (
                      <td key={column}>{formatCellValue(row[column])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="api-page">
      <nav className="page-nav" aria-label="Pages">
        <a href="/" aria-current="page" onClick={(event) => navigate(event, '/')}>API response</a>
        <a href="/date-range" onClick={(event) => navigate(event, '/date-range')}>Date range</a>
      </nav>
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