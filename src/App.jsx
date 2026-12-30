import { useEffect, useState } from 'react';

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

function normalizeTableData(data) {
  if (Array.isArray(data)) {
    return {
      rows: data,
      columns: [...new Set(
        data.flatMap((row) =>
          row !== null && typeof row === 'object' ? Object.keys(row) : ['Value'],
        ),
      )],
    };
  }

  if (data !== null && typeof data === 'object') {
    const columnNames = Array.isArray(data.columns)
      ? data.columns.map((column) => String(column))
      : [];

    if (Array.isArray(data.rows)) {
      const rows = data.rows.map((row) => {
        if (Array.isArray(row) && columnNames.length > 0) {
          return Object.fromEntries(
            columnNames.map((column, index) => [column, row[index] ?? null]),
          );
        }

        return row;
      });

      return {
        rows,
        columns: columnNames.length > 0
          ? columnNames
          : [...new Set(
              rows.flatMap((row) =>
                row !== null && typeof row === 'object' ? Object.keys(row) : ['Value'],
              ),
            )],
      };
    }

    return {
      rows: [data],
      columns: Object.keys(data),
    };
  }

  return { rows: [], columns: [] };
}

function parseRenewalDate(value) {
  if (value == null) {
    return null;
  }

  const text = String(value).trim();
  const dmyMatch = text.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{2}|\d{4})$/);

  if (dmyMatch) {
    const months = {
      Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
      Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
    };
    const month = months[dmyMatch[2].charAt(0).toUpperCase()
      + dmyMatch[2].slice(1).toLowerCase()];

    if (month !== undefined) {
      let year = Number(dmyMatch[3]);
      if (year < 100) {
        year += 2000;
      }

      const date = new Date(year, month, Number(dmyMatch[1]));
      if (!Number.isNaN(date.getTime())) {
        date.setHours(0, 0, 0, 0);
        return date;
      }
    }
  }

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setHours(0, 0, 0, 0);
  return date;
}

const renewalRanges = [
  { value: 'past-30', label: '30 Days Past', startDays: -30, endDays: -1 },
  { value: 'due-30', label: 'Next 30 Days Due', startDays: 0, endDays: 30 },
  { value: 'due-60', label: '60 Days', startDays: 0, endDays: 60 },
  { value: 'due-90', label: '90 Days', startDays: 0, endDays: 90 },
  { value: 'due-6-months', label: '6 Months', startMonths: 0, endMonths: 6 },
  { value: 'due-1-year', label: '1 Year', startMonths: 0, endMonths: 12 },
  { value: 'due-2-years', label: '2 Years', startYears: 0, endYears: 2 },
  { value: 'due-3-years', label: '3 Years', startYears: 0, endYears: 3 },
];

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function addMonths(date, months) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function addYears(date, years) {
  const result = new Date(date);
  result.setFullYear(result.getFullYear() + years);
  return result;
}

function getRenewalRange(range) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (range.startDays !== undefined) {
    return {
      start: addDays(today, range.startDays),
      end: addDays(today, range.endDays),
    };
  }

  if (range.startMonths !== undefined) {
    return {
      start: addMonths(today, range.startMonths),
      end: addMonths(today, range.endMonths),
    };
  }

  return {
    start: addYears(today, range.startYears),
    end: addYears(today, range.endYears),
  };
}

function findRows(items, selectedRange) {
  const range = renewalRanges.find((option) => option.value === selectedRange);
  const { start, end } = getRenewalRange(range);

  return items.filter((item) => {
    const renewalDate = parseRenewalDate(item.RenewalDate);

    if (!renewalDate) {
      return false;
    }

    return renewalDate >= start && renewalDate <= end;
  });
}

function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState('due-30');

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

  const tableData = normalizeTableData(data);
  const rows = tableData.rows;
  const columns = tableData.columns;

  function navigate(event, nextPath) {
    event.preventDefault();
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  }

  if (path === '/date-range') {
    const activeRange = renewalRanges.find((range) => range.value === selectedRange);
    const { start, end } = getRenewalRange(activeRange);

    const dateRows = [
      { Period: 'Selected range', Date: `${formatDate(start)} to ${formatDate(end)}` },
    ];
    const filteredRows = findRows(rows, selectedRange);
    const dateColumns = [...new Set(
      filteredRows.flatMap((row) =>
        row !== null && typeof row === 'object' ? Object.keys(row) : ['Value'],
      ),
    )];

    return (
      <main className="container d-flex min-vh-100 flex-column border-start border-end p-4">
        <nav className="nav nav-pills justify-content-center mb-3" aria-label="Pages">
          <a className="nav-link" href="/" onClick={(event) => navigate(event, '/')}>API response</a>
          <a className="nav-link active" href="/date-range" aria-current="page" onClick={(event) => navigate(event, '/date-range')}>Date range</a>
        </nav>
        <h1 className="text-center mb-4">Date range</h1>
        <div className="row g-2 align-items-center mb-3">
          <label className="col-sm-auto fw-semibold mb-0" htmlFor="renewal-range">Renewal period</label>
          <div className="col-sm-4 col-12">
            <select
              className="form-select"
              id="renewal-range"
              value={selectedRange}
              onChange={(event) => setSelectedRange(event.target.value)}
            >
              {renewalRanges.map((range) => (
                <option key={range.value} value={range.value}>{range.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="table-responsive border rounded mb-3" role="region" aria-label="Date range table" tabIndex={0}>
          <table className="table table-bordered table-sm align-top mb-0">
            <thead className="table-light">
              <tr>
                <th className="sticky-top align-top" scope="col">Period</th>
                <th className="sticky-top align-top" scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {dateRows.map((row) => (
                <tr key={row.Period}>
                  <td className="align-top">{row.Period}</td>
                  <td className="align-top">{row.Date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredRows.length > 0 && (
          <div className="table-responsive border rounded mb-3" role="region" aria-label="Renewals in date range" tabIndex={0}>
            <table className="table table-bordered table-sm align-top mb-0">
              <thead className="table-light">
                <tr>
                  {dateColumns.map((column) => (
                    <th className="sticky-top align-top" key={column} scope="col">{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {dateColumns.map((column) => (
                      <td className="align-top" key={column}>{formatCellValue(row[column])}</td>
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
    <main className="container d-flex min-vh-100 flex-column border-start border-end p-4">
      <nav className="nav nav-pills justify-content-center mb-3" aria-label="Pages">
        <a className="nav-link active" href="/" aria-current="page" onClick={(event) => navigate(event, '/')}>API response</a>
        <a className="nav-link" href="/date-range" onClick={(event) => navigate(event, '/date-range')}>Date range</a>
      </nav>
      <h1 className="text-center mb-4">API response</h1>
      {isLoading && <div className="alert alert-info" role="status">Loading response…</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {data !== undefined &&
        (Array.isArray(data) ||
        (data !== null && typeof data === 'object') ? (
          rows.length === 0 ? (
            <div className="alert alert-secondary" role="status">No records found.</div>
          ) : (
            <div className="table-responsive border rounded mb-3" role="region" aria-label="API response table" tabIndex={0}>
              <table className="table table-bordered table-sm align-top mb-0">
                <thead className="table-light">
                  <tr>
                    {columns.map((column) => (
                      <th className="sticky-top align-top" key={column} scope="col">{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {columns.map((column) => (
                        <td className="align-top" key={column}>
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
          <p className="mt-3">{formatCellValue(data)}</p>
        ))}
    </main>
  );
}

export default App;