import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_URL = import.meta.env.VITE_API_URL;
const currentMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

const LEGEND = [
  ['P', 'Present'],
  ['L', 'Late'],
  ['LV', 'Leave'],
  ['H', 'Holiday'],
  ['W', 'Weekly off'],
  ['A', 'Absent'],
];

const styles = `
  .reports-page h1 { margin: 0 0 16px; }
  .reports-page .filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-bottom: 14px; }
  .reports-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .reports-page input { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .reports-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .reports-page button.secondary { background: #e4ecea; color: #152b2a; }
  .reports-page button:disabled { opacity: 0.6; cursor: default; }
  .reports-page .legend { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; font-size: 0.85rem; }
  .reports-page .legend span { padding: 3px 8px; border-radius: 4px; }
  .reports-page .table-wrap { overflow: auto; background: #fff; border-radius: 10px; max-height: 70vh; }
  .reports-page table { border-collapse: collapse; font-size: 0.82rem; }
  .reports-page th, .reports-page td { padding: 6px 8px; border-bottom: 1px solid #ddd; border-right: 1px solid #eee; text-align: center; white-space: nowrap; }
  .reports-page th { background: #123c3a; color: #fff; position: sticky; top: 0; }
  .reports-page td.left, .reports-page th.left { text-align: left; position: sticky; left: 0; background: #fff; }
  .reports-page th.left { background: #123c3a; color: #fff; z-index: 2; }
  .reports-page td.left { z-index: 1; }
  .reports-page .c-P { background: #d9f2e3; color: #1d6b3a; }
  .reports-page .c-L { background: #fde9c4; color: #8a5a00; }
  .reports-page .c-LV { background: #dbe7ff; color: #1f3d7a; }
  .reports-page .c-H { background: #e8daf7; color: #5b2d8a; }
  .reports-page .c-W { background: #eee; color: #555; }
  .reports-page .c-A { background: #f7d6d3; color: #b3261e; }
  .reports-page .error { color: #b3261e; }
  .reports-page .muted { color: #6b7d7b; }
`;

async function request(path) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
}

function buildTable(data) {
  const head = [
    'ID',
    'Name',
    'Department',
    ...data.days.map((d) => `${d.day} ${d.weekday}`),
    'P',
    'L',
    'LV',
    'A',
    'Hours',
  ];
  const body = data.rows.map((r) => [
    r.employeeCode,
    r.name,
    r.department || '-',
    ...r.cells,
    r.present,
    r.late,
    r.leave,
    r.absent,
    r.workedHours,
  ]);
  return { head, body };
}

export default function Reports() {
  const [month, setMonth] = useState(currentMonth());
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    request('/admin/employees/departments')
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ month, department });
    setLoading(true);
    setError('');
    request(`/admin/reports/monthly?${params}`)
      .then(setData)
      .catch((err) => {
        setData(null);
        setError(err.message || 'Unable to load report');
      })
      .finally(() => setLoading(false));
  }, [month, department]);

  function fileSuffix() {
    return `${month}${department ? `-${department.replace(/\s+/g, '_')}` : ''}`;
  }

  function exportExcel() {
    const { head, body } = buildTable(data);
    const sheet = XLSX.utils.aoa_to_sheet([head, ...body]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Attendance');
    XLSX.writeFile(book, `attendance-${fileSuffix()}.xlsx`);
  }

  function exportPdf() {
    const { head, body } = buildTable(data);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(12);
    doc.text(`Monthly attendance: ${month}${department ? ` (${department})` : ''}`, 10, 12);
    autoTable(doc, {
      head: [head],
      body,
      startY: 16,
      styles: { fontSize: 6, cellPadding: 1 },
      headStyles: { fillColor: [18, 60, 58] },
    });
    doc.save(`attendance-${fileSuffix()}.pdf`);
  }

  return (
    <div className="reports-page">
      <style>{styles}</style>
      <h1>Monthly Attendance Report</h1>

      <div className="filters">
        <label>
          Month
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <label>
          Department (blank = all)
          <input
            list="report-dept-list"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
          <datalist id="report-dept-list">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>
        <button className="secondary" onClick={exportExcel} disabled={!data || data.rows.length === 0}>
          Export Excel
        </button>
        <button className="secondary" onClick={exportPdf} disabled={!data || data.rows.length === 0}>
          Export PDF
        </button>
      </div>

      <div className="legend">
        {LEGEND.map(([code, label]) => (
          <span key={code} className={`c-${code}`}>{code} = {label}</span>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {data && !loading && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="left">ID</th>
                <th className="left">Name</th>
                {data.days.map((d) => (
                  <th key={d.day}>
                    {d.day}
                    <br />
                    {d.weekday}
                  </th>
                ))}
                <th>P</th>
                <th>L</th>
                <th>LV</th>
                <th>A</th>
                <th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 && (
                <tr><td colSpan={data.days.length + 7} className="muted">No employees found</td></tr>
              )}
              {data.rows.map((r) => (
                <tr key={r.employeeCode}>
                  <td className="left">{r.employeeCode}</td>
                  <td className="left">{r.name}</td>
                  {r.cells.map((code, i) => (
                    <td key={i} className={code ? `c-${code}` : ''}>{code}</td>
                  ))}
                  <td>{r.present}</td>
                  <td>{r.late}</td>
                  <td>{r.leave}</td>
                  <td>{r.absent}</td>
                  <td>{r.workedHours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}