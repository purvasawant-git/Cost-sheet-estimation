import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { UserPlus, Trash2, Shield, UserCheck, Award } from 'lucide-react';

export default function UsersManagement() {
  const { user: currentUser, isSuperAdmin, isSeniorOperator } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    password: '',
    role: 'Operator'
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (err) {
      alert("Error loading users: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.createUser({
        email: formData.email,
        full_name: formData.full_name,
        password: formData.password,
        roles: [formData.role]
      });
      setShowAddModal(false);
      setFormData({ email: '', full_name: '', password: '', role: 'Operator' });
      fetchUsers();
    } catch (err) {
      alert("Error creating user: " + err.message);
    }
  };

  const handleDeleteUser = async (userId, userEmail, targetRoles) => {
    // Senior Operator cannot delete Super Admin or Senior Operator
    if (isSeniorOperator && !isSuperAdmin) {
      const isProtected = targetRoles?.some(r => r.name === 'Super Admin' || r.name === 'Senior Operator');
      if (isProtected) {
        alert("Senior Operators cannot delete Super Admin or Senior Operator accounts.");
        return;
      }
    }

    if (confirm(`Are you sure you want to delete user ${userEmail}?`)) {
      try {
        await api.deleteUser(userId);
        fetchUsers();
      } catch (err) {
        alert("Failed to delete user: " + err.message);
      }
    }
  };

  const getRoleBadge = (roleName) => {
    switch (roleName) {
      case 'Super Admin':
        return 'bg-[#FEF3C7] text-[#92400E] border-amber-200';
      case 'Senior Operator':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Operator':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#10264B]">
            {isSuperAdmin ? "User Governance & RBAC" : "Team & Operator Delegation"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isSuperAdmin 
              ? "Super Admin control: Provision executive accounts and manage operators." 
              : "Senior Operator delegation: Onboard and delegate tasks to Operators."}
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isSuperAdmin ? "Add New User" : "Provision Operator"}</span>
        </button>
      </div>

      {/* 3-Tier Hierarchy Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-amber-200/80 shadow-xs">
          <div className="flex items-center space-x-2 text-amber-800 font-bold text-xs uppercase tracking-wider mb-1">
            <Shield className="w-4 h-4 text-amber-600" />
            <span>Super Admin</span>
          </div>
          <p className="text-[11px] text-slate-500">Executive head. Approves/revises trips, full audit visibility, and manages all users.</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-purple-200/80 shadow-xs">
          <div className="flex items-center space-x-2 text-purple-800 font-bold text-xs uppercase tracking-wider mb-1">
            <Award className="w-4 h-4 text-purple-600" />
            <span>Senior Operator</span>
          </div>
          <p className="text-[11px] text-slate-500">Lead operator. Can create trips, view audit logs, and provision Operators.</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-blue-200/80 shadow-xs">
          <div className="flex items-center space-x-2 text-blue-800 font-bold text-xs uppercase tracking-wider mb-1">
            <UserCheck className="w-4 h-4 text-blue-600" />
            <span>Operator</span>
          </div>
          <p className="text-[11px] text-slate-500">Standard operator. Can create trips. Cannot create users or view audit logs.</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#EEE9DF] overflow-hidden shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#FAF8F5] border-b border-[#EEE9DF] text-xs font-bold text-slate-700 uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4">User Name</th>
              <th className="px-6 py-4">Email (Login ID & Receiver)</th>
              <th className="px-6 py-4">Assigned Role</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const isTargetProtected = u.roles?.some(r => r.name === 'Super Admin' || r.name === 'Senior Operator');
              const canDeleteThisUser = isSuperAdmin ? (u.id !== currentUser?.id) : (!isTargetProtected && u.id !== currentUser?.id);

              return (
                <tr key={u.id} className="hover:bg-slate-50/60 transition-all">
                  <td className="px-6 py-4 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="px-6 py-4 text-slate-600">{u.email}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {u.roles?.map((r) => (
                        <span key={r.id || r.name} className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleBadge(r.name)}`}>
                          {r.name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {canDeleteThisUser ? (
                      <button
                        onClick={() => handleDeleteUser(u.id, u.email, u.roles)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                        title="Delete User"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-300 italic">Protected</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border border-[#EEE9DF] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-[#10264B]">
                {isSuperAdmin ? "Create New Portal User" : "Provision Operator"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Configure user access, login credentials, and automated notification receiver routing.
              </p>
            </div>

            <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl text-[11px] text-amber-900 leading-relaxed">
              <strong>Single Data Truth:</strong> The entered <strong>Email Address</strong> serves as both the <strong>Login ID</strong> and the <strong>Receiver Inbox</strong> for automated workflow emails.
            </div>
            
            <form onSubmit={handleCreateUser} className="space-y-4">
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
                  Email Address <span className="text-slate-400 font-normal">(Login ID & Notification Receiver)</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="name@vexplore.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Automated notifications (such as approval requests or revisions) will be delivered to this exact email.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Portal Login Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  This is solely the portal login password. It does <strong>NOT</strong> need to be the user's personal email inbox password.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Assigned Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                >
                  {isSuperAdmin ? (
                    <>
                      <option value="Super Admin">Super Admin (Executive Approver & Receiver)</option>
                      <option value="Senior Operator">Senior Operator (Lead - Can Provision Operators & View Audit)</option>
                      <option value="Operator">Operator (Standard - Can create trips; no user/audit access)</option>
                    </>
                  ) : (
                    <>
                      <option value="Operator">Operator (Standard - Can create trips; no user/audit access)</option>
                    </>
                  )}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  {isSuperAdmin
                    ? "Super Admin can provision all roles. Senior Operators can provision Operators."
                    : "As a Senior Operator, you can onboard Operators."}
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-xs shadow-xs transition-all"
                >
                  Create User & Route Notifications
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
