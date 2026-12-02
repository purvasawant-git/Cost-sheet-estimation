import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { UserPlus, Trash2, Shield, UserCheck, Power, Mail, Send } from 'lucide-react';

export default function UsersManagement() {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);
  const [testEmailResult, setTestEmailResult] = useState(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    password: '',
    is_active: true
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsers(data || []);
      if (isSuperAdmin) {
        try {
          const diag = await api.getEmailStatus();
          setEmailStatus(diag);
        } catch (e) {}
      }
    } catch (err) {
      alert("Error loading operators: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!currentUser?.email) return;
    setTestingEmail(true);
    setTestEmailResult(null);
    try {
      const res = await api.sendTestEmail(currentUser.email);
      setTestEmailResult(res);
      const diag = await api.getEmailStatus();
      setEmailStatus(diag);
    } catch (err) {
      setTestEmailResult({ sent: false, error: err.message });
    } finally {
      setTestingEmail(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateOperator = async (e) => {
    e.preventDefault();
    try {
      await api.createUser({
        email: formData.email.trim(),
        full_name: formData.full_name.trim(),
        password: formData.password,
        is_active: formData.is_active
      });
      setShowAddModal(false);
      setFormData({ email: '', full_name: '', password: '', is_active: true });
      fetchUsers();
    } catch (err) {
      alert("Error creating operator: " + err.message);
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      await api.updateUser(targetUser.id, { is_active: !targetUser.is_active });
      fetchUsers();
    } catch (err) {
      alert("Failed to update status: " + err.message);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (confirm(`Are you sure you want to delete operator ${targetUser.email}?`)) {
      try {
        await api.deleteUser(targetUser.id);
        fetchUsers();
      } catch (err) {
        alert("Failed to delete operator: " + err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#10264B]">
            Operators Directory
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isSuperAdmin
              ? "Manage operator accounts, active status, and view team members."
              : "View registered operators or create new operator accounts. Paste an operator's email inside any editable trip to grant editing access."}
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Create Operator</span>
        </button>
      </div>

      {/* 2-User-Type Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-amber-200/80 shadow-xs">
          <div className="flex items-center space-x-2 text-amber-800 font-bold text-xs uppercase tracking-wider mb-1">
            <Shield className="w-4 h-4 text-amber-600" />
            <span>Super Admin</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Unrestricted access to view and edit all trips, manage operators, and Approve or Request Changes on submitted trips.
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-blue-200/80 shadow-xs">
          <div className="flex items-center space-x-2 text-blue-800 font-bold text-xs uppercase tracking-wider mb-1">
            <UserCheck className="w-4 h-4 text-blue-600" />
            <span>Operator</span>
          </div>
          <p className="text-[11px] text-slate-500">
            Can view all trips, create new trips, create operator accounts, and edit/submit trips where they have editing access.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#EEE9DF] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[600px]">
            <thead className="bg-[#FAF8F5] border-b border-[#EEE9DF] text-xs font-bold text-slate-700 uppercase tracking-wider">
              <tr>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Name</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Email ID (Login ID)</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Account Type</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4">Status</th>
                {isSuperAdmin && <th className="px-4 sm:px-6 py-3 sm:py-4 text-right">Actions</th>}
              </tr>
            </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={isSuperAdmin ? 5 : 4} className="text-center py-8 text-slate-400 text-xs">
                  Loading users...
                </td>
              </tr>
            ) : users.map((u) => {
              const targetIsAdmin = u.user_type === 'super_admin';
              const canManageTarget = isSuperAdmin && !targetIsAdmin && u.id !== currentUser?.id;

              return (
                <tr key={u.id} className="hover:bg-slate-50/60 transition-all">
                  <td className="px-6 py-4 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="px-6 py-4 text-slate-600 font-mono text-xs">{u.email}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      targetIsAdmin
                        ? 'bg-[#FEF3C7] text-[#92400E] border-amber-200'
                        : 'bg-blue-100 text-blue-800 border-blue-200'
                    }`}>
                      {targetIsAdmin ? 'Super Admin' : 'Operator'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isSuperAdmin && (
                    <td className="px-6 py-4 text-right">
                      {canManageTarget ? (
                        <div className="inline-flex items-center space-x-1">
                          <button
                            onClick={() => handleToggleActive(u)}
                            className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-all cursor-pointer"
                            title={u.is_active ? 'Deactivate Operator' : 'Activate Operator'}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                            title="Delete Operator"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-300 italic">Protected</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>

      {/* Super Admin SMTP Email Diagnostics */}
      {isSuperAdmin && emailStatus && (
        <div className="bg-white rounded-3xl border border-[#EEE9DF] p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-[#10264B]" />
              <h3 className="font-bold text-sm text-[#10264B]">Automated Email (SMTP) Status</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                emailStatus.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
              }`}>
                {emailStatus.configured ? 'Configured' : 'Not Configured'}
              </span>
            </div>
            <button
              type="button"
              disabled={testingEmail}
              onClick={handleSendTestEmail}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#10264B] hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs cursor-pointer self-start sm:self-auto"
            >
              <Send className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{testingEmail ? 'Testing...' : `Send Test Email to ${currentUser?.email}`}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#FAF8F5] p-3.5 rounded-2xl border border-[#EEE9DF]">
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase">SMTP Host &amp; Port</span>
              <span className="font-mono font-semibold text-slate-800">
                {emailStatus.smtp_host || 'Unset'}:{emailStatus.smtp_port} ({emailStatus.use_ssl ? 'SSL' : 'STARTTLS'})
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase">Sender Email</span>
              <span className="font-mono font-semibold text-slate-800">
                {emailStatus.from_email || 'Unset'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] font-bold uppercase">Password Loaded</span>
              <span className="font-semibold text-slate-800">
                {emailStatus.smtp_password_set ? 'Yes (from .env)' : 'No (SMTP_PASSWORD empty)'}
              </span>
            </div>
          </div>

          {(testEmailResult || emailStatus.last_delivery) && (() => {
            const info = testEmailResult || emailStatus.last_delivery;
            return (
              <div className={`p-3 rounded-xl text-xs font-medium border ${
                info.sent
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}>
                {info.sent
                  ? `Delivered successfully to ${info.to || currentUser?.email}.`
                  : `Delivery error: ${info.error || info.mode}`}
              </div>
            );
          })()}
        </div>
      )}

      {/* Create Operator Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border border-[#EEE9DF] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-[#10264B]">
                Create Operator Account
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                New operators can view all trips, create trips, and edit any trip where their email is added to Editing Access.
              </p>
            </div>

            <form onSubmit={handleCreateOperator} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email ID <span className="text-slate-400 font-normal">(Unique Login ID)</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="operator@reexplore.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Login Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  id="operator-active"
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-amber-600 focus:ring-[#FACC15]"
                />
                <label htmlFor="operator-active" className="text-xs font-semibold text-slate-700">
                  Account Active (allow immediate sign in)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-xs shadow-xs transition-all cursor-pointer"
                >
                  Create Operator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
