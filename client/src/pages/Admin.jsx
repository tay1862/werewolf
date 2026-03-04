import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { sounds } from '../lib/sounds';

const TEAM_COLOR = { village: 'text-blue-400', werewolf: 'text-red-400', neutral: 'text-purple-400' };
const TEAM_LABEL = { village: '🏘️ Village', werewolf: '🐺 Werewolf', neutral: '😈 Neutral' };

const EMPTY_FORM = { name: '', display_name: '', description: '', ability: '', team: 'village', image: null };

export default function Admin() {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);

  const fetchRoles = () => {
    setLoading(true);
    fetch('/api/admin/roles')
      .then((r) => r.json())
      .then((data) => { setRoles(data); setLoading(false); })
      .catch(() => { toast.error('ໂຫລດບໍ່ໄດ້'); setLoading(false); });
  };

  useEffect(() => { fetchRoles(); }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setPreview(null);
    setShowForm(true);
    sounds.click();
  };

  const openEdit = (role) => {
    setEditing(role);
    setForm({
      name: role.name,
      display_name: role.display_name,
      description: role.description,
      ability: role.ability,
      team: role.team,
      image: null,
    });
    setPreview(role.image_filename ? `/cards/${role.image_filename}` : null);
    setShowForm(true);
    sounds.click();
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setForm((f) => ({ ...f, image: file }));
    setPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!form.display_name || !form.description || !form.team) {
      return toast.error('ກະລຸນະກໍອກຂ້ອມູນໃຫ້ຄົນ');
    }
    if (!editing && !form.name) return toast.error('ຕ້ອງໃສ່ຊື່ Role (ພາສາອັງກິດ ບໍ່ມີຊ່ອງວ່າງ)');

    setSaving(true);
    const fd = new FormData();
    if (!editing) fd.append('name', form.name.trim().replace(/\s+/g, '_'));
    fd.append('display_name', form.display_name);
    fd.append('description', form.description);
    fd.append('ability', form.ability);
    fd.append('team', form.team);
    if (form.image) fd.append('image', form.image);

    try {
      const url = editing ? `/api/admin/roles/${editing.id}` : '/api/admin/roles';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, { method, body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ບັນທຶກບໍ່ສຳເຮີດ');
      sounds.success();
      toast.success(editing ? 'ແກ້ໄຂແລ້ວ!' : 'ເພິ່ມ Role ແລ້ວ!');
      setShowForm(false);
      fetchRoles();
    } catch (err) {
      sounds.error();
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (role) => {
    const fd = new FormData();
    fd.append('is_active', role.is_active ? '0' : '1');
    const res = await fetch(`/api/admin/roles/${role.id}`, { method: 'PUT', body: fd });
    if (res.ok) { sounds.click(); fetchRoles(); }
  };

  const handleDelete = async (role) => {
    if (!window.confirm(`ລບ "${role.display_name}" ຈິງໆ?`)) return;
    const res = await fetch(`/api/admin/roles/${role.id}`, { method: 'DELETE' });
    if (res.ok) { sounds.error(); toast.success('ລບແລ້ວ'); fetchRoles(); }
    else toast.error('ລບບໍ່ໄດ້');
  };

  const grouped = roles.reduce((acc, r) => { (acc[r.team] = acc[r.team] || []).push(r); return acc; }, {});

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0d0a1a] to-midnight pb-10">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-[#0d0a1a]/90 backdrop-blur-sm border-b border-white/10 px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-black text-xl text-moon">⚙️ Admin Panel</h1>
            <p className="text-white/40 text-xs">ຈັດການ Role Cards</p>
          </div>
          <button onClick={openAdd} className="btn-primary py-2.5 px-4 text-sm">
            + ເພິ່ມ Role
          </button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-6">
        {loading ? (
          <div className="text-center py-20">
            <div className="text-4xl animate-bounce mb-3">⚙️</div>
            <p className="text-white/40">ໂຫລດ...</p>
          </div>
        ) : (
          ['werewolf', 'village', 'neutral'].map((team) => (
            <div key={team}>
              <h2 className={`font-bold text-sm uppercase tracking-wider mb-3 ${TEAM_COLOR[team]}`}>
                {TEAM_LABEL[team]}
              </h2>
              <div className="space-y-2">
                {(grouped[team] || []).map((role) => (
                  <div key={role.id} className={`glass-card px-4 py-3 flex items-center gap-3 ${!role.is_active ? 'opacity-50' : ''}`}>
                    <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-white/10">
                      <img
                        src={`/cards/${role.image_filename}`}
                        onError={(e) => { e.target.src = '/cards/villager.png'; }}
                        alt={role.display_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm">{role.display_name}</p>
                        {!role.is_active && <span className="text-xs bg-red-900/40 text-red-400 px-1.5 py-0.5 rounded">ປິດ</span>}
                      </div>
                      <p className="text-white/40 text-xs truncate">{role.ability || role.description}</p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleToggleActive(role)}
                        className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${role.is_active ? 'bg-green-900/40 text-green-400 hover:bg-green-900/60' : 'bg-white/10 text-white/40 hover:bg-white/20'}`}
                      >
                        {role.is_active ? '✓' : '✗'}
                      </button>
                      <button onClick={() => openEdit(role)} className="text-xs bg-white/10 hover:bg-white/20 text-white/60 px-2 py-1.5 rounded-lg transition-colors">
                        ✏️
                      </button>
                      <button onClick={() => handleDelete(role)} className="text-xs bg-red-900/30 hover:bg-red-900/50 text-red-400 px-2 py-1.5 rounded-lg transition-colors">
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
                {!(grouped[team] || []).length && (
                  <p className="text-white/20 text-sm text-center py-4">ບໍ່ມີ Role</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              className="w-full max-w-lg glass-card p-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-black text-lg">{editing ? 'ແກ້ໄຂ Role' : 'ເພິ່ມ Role ໃຫມ່'}</h2>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white text-2xl leading-none">×</button>
              </div>

              <div className="space-y-4">
                {/* Image */}
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/10 flex-shrink-0">
                    {preview ? (
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/20 text-3xl">🎴</div>
                    )}
                  </div>
                  <div>
                    <label className="btn-ghost py-2 px-4 text-sm cursor-pointer">
                      📷 ອັປໂຫລດຮູບ
                      <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                    </label>
                    <p className="text-white/30 text-xs mt-1">PNG/JPG ສູງສຸດ 5MB</p>
                  </div>
                </div>

                {!editing && (
                  <div>
                    <label className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-1 block">
                      ຊື່ Role (ບໍ່ມີຊ່ອງວ່າງ, ພາສາອັງກິດ) *
                    </label>
                    <input
                      className="input-field"
                      placeholder="ເຊ່ນ: myNewRole"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-1 block">ຊື່ແສດງ *</label>
                  <input className="input-field" placeholder="ເຊ່ນ: Village Elder" value={form.display_name} onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))} />
                </div>

                <div>
                  <label className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-1 block">ທີມ *</label>
                  <div className="flex gap-2">
                    {['village', 'werewolf', 'neutral'].map((t) => (
                      <button
                        key={t}
                        onClick={() => { setForm((f) => ({ ...f, team: t })); sounds.click(); }}
                        className={`flex-1 py-2 rounded-xl text-sm font-bold border transition-all ${form.team === t ? 'border-moon bg-moon/20 text-moon' : 'border-white/10 bg-white/5 text-white/40 hover:bg-white/10'}`}
                      >
                        {TEAM_LABEL[t]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-1 block">ຄຳອທິບາຍ *</label>
                  <textarea className="input-field resize-none" rows={2} placeholder="ອທິບາຍ Role..." value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                </div>

                <div>
                  <label className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-1 block">ຄວາມສາມາດ</label>
                  <textarea className="input-field resize-none" rows={2} placeholder="ຄວາມສາມາດພິເສດ..." value={form.ability} onChange={(e) => setForm((f) => ({ ...f, ability: e.target.value }))} />
                </div>

                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowForm(false)} className="flex-1 btn-ghost py-3">ຍົກເລີກ</button>
                  <button onClick={handleSave} disabled={saving} className="flex-1 btn-primary py-3 disabled:opacity-40">
                    {saving ? '...' : (editing ? '💾 ບັນທຶກ' : '✅ ເພິ່ມ Role')}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
