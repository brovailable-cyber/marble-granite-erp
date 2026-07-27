import { useEffect, useState } from 'react';
import { Card, Button, Input, Select, PageHeader, Badge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { getSettings, upsertSettings, updateProfile } from '@/lib/data';
import type { Settings, Profile } from '@/lib/types';
import { Save, Upload, User, Shield, Building2 } from 'lucide-react';

export function SettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [bizName, setBizName] = useState('MOM Modern Interior');
  const [logoUrl, setLogoUrl] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [language, setLanguage] = useState('en');
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      if (s) {
        setSettings(s);
        setBizName(s.business_name);
        setLogoUrl(s.logo_url);
        setCurrency(s.currency);
        setLanguage(s.language);
      }
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await upsertSettings({ business_name: bizName, logo_url: logoUrl, currency, language });
      if (profile && fullName !== profile.full_name) {
        await updateProfile(profile.id, { full_name: fullName });
        await refreshProfile();
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally { setSaving(false); }
  };

  const handleLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(reader.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader title="Settings" subtitle="Business profile, preferences, and account" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Business Profile */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4"><Building2 className="w-5 h-5 text-brand-600" /><h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Business Profile</h3></div>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700" />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-brand-100 dark:bg-brand-900 flex items-center justify-center"><Building2 className="w-8 h-8 text-brand-600" /></div>
              )}
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"><Upload className="w-4 h-4" /> Upload Logo</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
              </label>
            </div>
            <Input label="Business Name" value={bizName} onChange={(e) => setBizName(e.target.value)} />
            <Select label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="PKR">PKR (Pakistani Rupee)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="EUR">EUR (Euro)</option>
            </Select>
            <Select label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="en">English</option>
              <option value="ur">Urdu</option>
            </Select>
          </div>
        </Card>

        {/* Account */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4"><User className="w-5 h-5 text-brand-600" /><h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Account & Profile</h3></div>
          <div className="space-y-4">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Email" value={profile?.email ?? ''} disabled />
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Role</label>
              <div className="flex items-center gap-2">
                <Badge color={profile?.role === 'admin' ? 'blue' : 'gray'}>{profile?.role ?? 'admin'}</Badge>
                <span className="text-xs text-slate-400">{profile?.role === 'admin' ? 'Full access' : 'Limited permissions'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm text-slate-500">
              <Shield className="w-4 h-4" />
              <span>{profile?.role === 'admin' ? 'You have full control of all modules.' : 'Staff access — limited to permitted modules.'}</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex items-center gap-3 mt-6">
        <Button onClick={handleSave} loading={saving}><Save className="w-4 h-4" /> Save Changes</Button>
        {saved && <span className="text-sm text-green-600 animate-fade-in">Saved successfully</span>}
      </div>
    </div>
  );
}
