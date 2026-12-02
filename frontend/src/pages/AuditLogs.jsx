import React, { useState, useEffect } from 'react';
import { api } from '../api/client';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      try {
        const data = await api.getAuditLogs();
        setLogs(data || []);
      } catch (err) {
        console.error("Error loading audit logs:", err);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#10264B]">System Audit Trail</h1>
        <p className="text-xs text-slate-500 mt-1">Immutable record of trip modifications, cost recalculations, access updates, and approval decisions.</p>
      </div>

      <div className="bg-white rounded-3xl border border-[#EEE9DF] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[680px]">
            <thead className="bg-[#FAF8F5] border-b border-[#EEE9DF] text-xs font-bold text-slate-700 uppercase tracking-wider">
              <tr>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Timestamp</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">User</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Action</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Entity</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center py-10 text-slate-400 text-xs">Loading audit logs...</td>
                </tr>
              ) : logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60 transition-all text-xs">
                  <td className="px-4 sm:px-6 py-3 sm:py-4 text-slate-500 font-mono whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 font-semibold text-slate-800 whitespace-nowrap">
                    {log.user_email}
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4">
                    <span className="font-bold text-[#10264B]">{log.action}</span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 text-slate-600 whitespace-nowrap">
                    {log.entity_type} {log.entity_id ? `(#${log.entity_id})` : ''}
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 text-slate-500 font-mono text-[11px] truncate max-w-xs">
                    {log.changes ? JSON.stringify(log.changes) : '-'}
                  </td>
                </tr>
              ))}

              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan="5" className="text-center py-10 text-slate-400">
                    No audit log entries recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
