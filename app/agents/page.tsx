'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useApi } from '@/contexts/ApiContext';
import { RefreshCw, Plus, Loader2 } from 'lucide-react';

export default function AgentsPage() {
  const { runtime, loading, refresh } = useApi();
  const profiles = runtime?.profiles?.data || [];

  const [syncing, setSyncing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [dbEmployees, setDbEmployees] = useState<any[]>([]);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Backend Engineer');

  // Edit Agent State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAgent, setEditingAgent] = useState<any>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editModel, setEditModel] = useState('gpt-4o');
  const [editStatus, setEditStatus] = useState('active');
  const [editDesc, setEditDesc] = useState('');
  const [editSoul, setEditSoul] = useState('');
  const [updating, setUpdating] = useState(false);

  const openEditModal = (emp: any) => {
    setEditingAgent(emp);
    setEditName(emp.displayName);
    setEditRole(emp.role);
    setEditModel(emp.specialization || 'gpt-4o');
    setEditStatus(emp.status || 'active');
    setEditDesc(emp.availability || '');
    setEditSoul(`You are ${emp.displayName}, working as ${emp.role} in Mission Control AI.`);
    setShowEditModal(true);
  };

  const handleUpdateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgent) return;

    setUpdating(true);
    try {
      const res = await fetch(`/api/v1/employees/${editingAgent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: editName,
          role: editRole,
          status: editStatus,
          specialization: editModel,
          availability: editDesc,
          systemPrompt: editSoul
        })
      });

      if (res.ok) {
        alert('Agent updated successfully & config synced to Hermes!');
        setShowEditModal(false);
        fetchDbEmployees();
        refresh();
      } else {
        const err = await res.json();
        alert(`Update failed: ${err.error || 'Unknown error'}`);
      }
    } catch (e: any) {
      alert(`Update error: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleStatus = async (emp: any) => {
    const newStatus = emp.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`/api/v1/employees/${emp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchDbEmployees();
        refresh();
      }
    } catch {}
  };
  const handlePushToHermes = async (employeeId: string, empName: string) => {
    try {
      const res = await fetch('/api/v1/integrations/hermes/profiles/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId })
      });
      const data = await res.json();
      if (res.ok && data.pushed) {
        alert(`Profile for ${empName} successfully pushed to Hermes!`);
        fetchDbEmployees();
        refresh();
      } else {
        alert(`Push failed: ${data.error || 'Unknown error'}`);
      }
    } catch (e: any) {
      alert(`Push error: ${e.message}`);
    }
  };
  const fetchDbEmployees = async () => {
    try {
      const res = await fetch('/api/v1/employees');
      if (res.ok) {
        const data = await res.json();
        setDbEmployees(data.employees || []);
      }
    } catch {}
  };

  useEffect(() => {
    fetchDbEmployees();
  }, []);

  // Sync Profiles Hermes -> Mission Control DB
  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/v1/integrations/hermes/profiles/sync', {
        method: 'POST'
      });
      const data = await res.json();
      if (res.ok && data.synced) {
        alert(`Sync Complete!\nImported: ${data.importedCount || 0}\nUpdated: ${data.updatedCount || 0}\nTotal in Hermes: ${data.totalHermesProfiles || 0}`);
        fetchDbEmployees();
        refresh();
      } else {
        alert(`Sync Error: ${data.error || 'Unknown error'}\nDetails: ${data.details || 'Check HERMES_API_URL & HERMES_API_TOKEN in .env'}`);
      }
    } catch (e: any) {
      alert(`Sync Network Error: ${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  // Create/Build Agent (Creates in MC DB + auto provisions in Hermes)
  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name) return;

    setCreating(true);
    try {
      // Find default department id
      const empRes = await fetch('/api/v1/employees');
      const empData = await empRes.json();
      const defaultDeptId = empData.employees?.[0]?.departmentId;

      if (!defaultDeptId) {
        alert('No department found in DB. Run seed first.');
        setCreating(false);
        return;
      }

      const res = await fetch('/api/v1/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer cto'
        },
        body: JSON.stringify({
          employeeCode: code.toLowerCase().replace(/\s+/g, '_'),
          displayName: name,
          role,
          departmentId: defaultDeptId,
          status: 'active'
        })
      });

      if (res.ok) {
        alert('Agent created successfully & auto-provisioned to Hermes!');
        setShowModal(false);
        setCode('');
        setName('');
        fetchDbEmployees();
        refresh();
      } else {
        const err = await res.json();
        alert(`Error: ${err.error || 'Failed to create agent'}`);
      }
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setCreating(false);
    }
  };
  return (
    <div className="space-y-6">
      {/* Header with Sync & Create Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Agents</h1>
          <p className="text-slate-400 mt-1">Manage your AI crew members & Hermes agent profiles</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync with Hermes'}
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Build Agent
          </button>
        </div>
      </div>

      {/* Agent Profiles Grid */}
      <div className="grid gap-4">
        {dbEmployees.length > 0 ? (
          dbEmployees.map((emp) => {
            const hermesProfile = profiles.find((p: any) => p.name === emp.employeeCode);
            return (
              <div key={emp.id} className="card bg-slate-900/90 border border-slate-800 rounded-xl p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-2xl font-bold">
                      {emp.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-semibold text-white">{emp.displayName}</h3>
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                          {emp.employeeCode}
                        </span>
                      </div>
                      <p className="text-slate-400 text-sm mt-0.5">{emp.role} &middot; {emp.department?.name || 'Workspace'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      DB Synced
                    </span>
                    {hermesProfile ? (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                        Hermes Synced
                      </span>
                    ) : (
                      <button
                        onClick={() => handlePushToHermes(emp.id, emp.displayName)}
                        className="px-3 py-1 rounded-full text-xs font-medium bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 transition-colors"
                      >
                        Push to Hermes
                      </button>
                    )}
                    <button
                      onClick={() => openEditModal(emp)}
                      className="px-3 py-1 rounded-full text-xs font-medium bg-slate-700 hover:bg-slate-600 text-slate-300 border border-slate-600 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleStatus(emp)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        emp.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : 'bg-red-500/20 text-red-400 border-red-500/30'
                      }`}
                    >
                      {emp.status === 'active' ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          profiles.map((profile) => (
            <div key={profile.name} className="card bg-slate-900/90 border border-slate-800 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${
                    profile.gateway === 'Running' 
                      ? 'bg-emerald-500/20 text-emerald-400' 
                      : 'bg-slate-700 text-slate-300'
                  }`}>
                    {profile.name === 'default' ? '🤖' : '⚡'}
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">{profile.name}</h3>
                    <p className="text-slate-400 text-sm">{profile.model}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  profile.gateway === 'Running' 
                    ? 'bg-emerald-500/20 text-emerald-400' 
                    : 'bg-slate-700 text-slate-400'
                }`}>
                  {profile.gateway}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Build / Create Agent Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-1">Build New Agent</h2>
            <p className="text-slate-400 text-sm mb-5">Creates AI employee in Mission Control & provisions profile in Hermes</p>

            <form onSubmit={handleCreateAgent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Agent Code / Slug</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. devsecops"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. DevSecOps Lead"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Role / Specialization</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value="CTO">CTO</option>
                  <option value="Project Manager">Project Manager</option>
                  <option value="Product Manager">Product Manager</option>
                  <option value="Solution Architect">Solution Architect</option>
                  <option value="Business Analyst">Business Analyst</option>
                  <option value="UI/UX Designer">UI/UX Designer</option>
                  <option value="Backend Engineer">Backend Engineer</option>
                  <option value="Frontend Engineer">Frontend Engineer</option>
                  <option value="Mobile Engineer">Mobile Engineer</option>
                  <option value="QA Engineer">QA Engineer</option>
                  <option value="DevSecOps Engineer">DevSecOps Engineer</option>
                  <option value="SOC Audit Engineer">SOC Audit Engineer</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  {creating ? 'Building...' : 'Build Agent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Agent Modal */}
      {showEditModal && editingAgent && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-white mb-1">Edit Agent & Configuration</h2>
            <p className="text-slate-400 text-sm mb-5">Update status, LLM model, description, and agent soul / system prompt</p>

            <form onSubmit={handleUpdateAgent} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Role / Specialization</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="CTO">CTO</option>
                    <option value="Project Manager">Project Manager</option>
                    <option value="Product Manager">Product Manager</option>
                    <option value="Solution Architect">Solution Architect</option>
                    <option value="Business Analyst">Business Analyst</option>
                    <option value="UI/UX Designer">UI/UX Designer</option>
                    <option value="Backend Engineer">Backend Engineer</option>
                    <option value="Frontend Engineer">Frontend Engineer</option>
                    <option value="Mobile Engineer">Mobile Engineer</option>
                    <option value="QA Engineer">QA Engineer</option>
                    <option value="DevSecOps Engineer">DevSecOps Engineer</option>
                    <option value="SOC Audit Engineer">SOC Audit Engineer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">LLM Model</label>
                  <select
                    value={editModel}
                    onChange={(e) => setEditModel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="gpt-4o">gpt-4o</option>
                    <option value="gpt-4o-mini">gpt-4o-mini</option>
                    <option value="claude-3-5-sonnet">claude-3-5-sonnet</option>
                    <option value="adacode-2.0-pro">adacode-2.0-pro</option>
                    <option value="FreeCombo">FreeCombo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Agent Soul / System Prompt</label>
                <textarea
                  rows={4}
                  value={editSoul}
                  onChange={(e) => setEditSoul(e.target.value)}
                  placeholder="System prompt instructions defining personality and behavior..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {updating && <Loader2 className="w-4 h-4 animate-spin" />}
                  {updating ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}