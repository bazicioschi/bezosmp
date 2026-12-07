import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Save, Loader2, Camera, ImagePlus, Trash2, Lock, Globe, UserPlus, X, Search, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/Header';
import { BadgeCollection } from '@/components/BadgeCollection';
import { useTheme } from '@/hooks/useTheme';
import { parseBioPrivacy, encodeBioPrivacy, type SocialLink } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface AllowedViewer {
  user_id: string;
  username: string;
  avatar_url: string | null;
}

interface Profile {
  username: string;
  avatar_url: string | null;
  bio: string | null;
  banner_url: string | null;
  is_private: boolean;
}

export default function Profile() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { theme } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [allowedViewers, setAllowedViewers] = useState<AllowedViewer[]>([]);
  const [viewerSearch, setViewerSearch] = useState('');
  const [viewerSearchResults, setViewerSearchResults] = useState<AllowedViewer[]>([]);
  const [viewerSearchLoading, setViewerSearchLoading] = useState(false);
  const [linkedAccounts, setLinkedAccounts] = useState<AllowedViewer[]>([]);
  const [linkedSearch, setLinkedSearch] = useState('');
  const [linkedSearchResults, setLinkedSearchResults] = useState<AllowedViewer[]>([]);
  const [linkedSearchLoading, setLinkedSearchLoading] = useState(false);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [newSocialPlatform, setNewSocialPlatform] = useState<SocialLink['platform']>('youtube');
  const [newSocialUrl, setNewSocialUrl] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
      return;
    }
    if (user) fetchProfile();
  }, [user, authLoading, navigate]);

  const fetchProfile = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('username, avatar_url, bio, banner_url')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!error && data) {
      const { displayBio, isPrivate, allowedViewerIds, linkedAccountIds } = parseBioPrivacy(data.bio);
      setProfile({ ...data, bio: displayBio, is_private: isPrivate });
      // Load viewer profiles if any
      if (allowedViewerIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, username, avatar_url')
          .in('user_id', allowedViewerIds);
        setAllowedViewers(profiles?.map(p => ({ user_id: p.user_id, username: p.username, avatar_url: p.avatar_url })) || []);
      }
      // Load linked account profiles if any
      if (linkedAccountIds.length > 0) {
        const { data: linked } = await supabase
          .from('profiles')
          .select('user_id, username, avatar_url')
          .in('user_id', linkedAccountIds);
        setLinkedAccounts(linked?.map(p => ({ user_id: p.user_id, username: p.username, avatar_url: p.avatar_url })) || []);
      }
      setSocialLinks(parseBioPrivacy(data.bio).socialLinks);
    }
    setLoading(false);
  };

  const fetchAllowedViewers = async () => {
    // Not needed — viewer IDs are decoded from bio on fetchProfile
  };

  const searchViewerUsers = async (q: string) => {
    if (!q.trim() || !user) { setViewerSearchResults([]); return; }
    setViewerSearchLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('user_id, username, avatar_url')
      .ilike('username', `%${q}%`)
      .neq('user_id', user.id)
      .limit(6);
    setViewerSearchResults(data?.map(p => ({ user_id: p.user_id, username: p.username, avatar_url: p.avatar_url })) || []);
    setViewerSearchLoading(false);
  };

  const addAllowedViewer = async (viewer: AllowedViewer) => {
    const already = allowedViewers.some(v => v.user_id === viewer.user_id);
    if (already) return;
    setAllowedViewers(prev => [...prev, viewer]);
    setViewerSearch('');
    setViewerSearchResults([]);
  };

  const removeAllowedViewer = async (viewerUserId: string) => {
    setAllowedViewers(prev => prev.filter(v => v.user_id !== viewerUserId));
  };

  const searchLinkedUsers = async (q: string) => {
    if (!q.trim() || !user) { setLinkedSearchResults([]); return; }
    setLinkedSearchLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('user_id, username, avatar_url')
      .ilike('username', `%${q}%`)
      .neq('user_id', user.id)
      .limit(6);
    setLinkedSearchResults(data?.map(p => ({ user_id: p.user_id, username: p.username, avatar_url: p.avatar_url })) || []);
    setLinkedSearchLoading(false);
  };

  const addLinkedAccount = (account: AllowedViewer) => {
    if (linkedAccounts.some(a => a.user_id === account.user_id)) return;
    setLinkedAccounts(prev => [...prev, account]);
    setLinkedSearch('');
    setLinkedSearchResults([]);
  };

  const removeLinkedAccount = (userId: string) => {
    setLinkedAccounts(prev => prev.filter(a => a.user_id !== userId));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file type', description: 'Please upload an image file', variant: 'destructive' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Please upload an image smaller than 2MB', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);
      setProfile(p => p ? { ...p, avatar_url: publicUrl } : null);
      toast({ title: 'Avatar uploaded!' });
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file type', description: 'Please upload an image file', variant: 'destructive' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Please upload an image smaller than 5MB', variant: 'destructive' });
      return;
    }
    setUploadingBanner(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/banner_${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);
      setProfile(p => p ? { ...p, banner_url: publicUrl } : null);
      toast({ title: 'Banner uploaded!' });
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSave = async () => {
    if (!user || !profile) return;
    setSaving(true);
    // Encode privacy settings into bio before saving
    const bioToSave = encodeBioPrivacy(
      profile.bio,
      profile.is_private,
      allowedViewers.map(v => v.user_id),
      linkedAccounts.map(a => a.user_id),
      socialLinks
    );
    const { error } = await supabase
      .from('profiles')
      .update({
        username: profile.username,
        avatar_url: profile.avatar_url,
        bio: bioToSave,
        banner_url: profile.banner_url,
      })
      .eq('user_id', user.id);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Profile updated!' });
    }
    setSaving(false);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="w-full min-w-0 max-w-2xl mx-auto [overflow-wrap:anywhere]">
        {/* Banner */}
        <div className="profile-banner relative h-36 sm:h-48 bg-secondary/50 group">
          {profile?.banner_url ? (
            <img src={profile.banner_url} alt="Banner" className="w-full h-full object-cover" />
          ) : (
            <div className="profile-banner-placeholder w-full h-full bg-gradient-to-r from-primary/20 to-primary/5" />
          )}
          <Button
            variant="ghost"
            aria-label="Change banner"
            onClick={() => bannerInputRef.current?.click()}
            disabled={uploadingBanner}
            className="absolute inset-0 h-full w-full rounded-none flex items-center justify-center bg-background/40 text-foreground opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          >
            {uploadingBanner ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : (
              <div className="flex flex-col items-center gap-1">
                <ImagePlus className="h-8 w-8" />
                <span className="mc-text text-xs">CHANGE BANNER</span>
              </div>
            )}
          </Button>
          <input ref={bannerInputRef} type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />

          {/* Avatar overlapping banner */}
          <div className="absolute -bottom-12 sm:-bottom-16 left-4">
            <div className="relative group/avatar">
              <Avatar className="h-24 w-24 sm:h-32 sm:w-32 border-4 border-background">
                <AvatarImage src={profile?.avatar_url || undefined} />
                <AvatarFallback className="bg-primary/20 text-primary font-display text-3xl">
                  {profile?.username?.slice(0, 2).toUpperCase() || <User className="h-12 w-12" />}
                </AvatarFallback>
              </Avatar>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Change profile picture"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute bottom-0 right-0 h-9 w-9 rounded-full border-2 border-background opacity-100 sm:inset-0 sm:h-full sm:w-full sm:bg-background/60 sm:opacity-0 sm:group-hover/avatar:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
              >
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Camera className="h-6 w-6" />
                )}
              </Button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </div>
          </div>
        </div>

        {/* Profile info */}
        <div className="min-w-0 pt-16 sm:pt-20 px-4 pb-8 min-h-screen bg-background">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-foreground">{profile?.username}</h1>
            <p className="text-muted-foreground text-sm">{user?.email}</p>
          </div>

          <div className="space-y-6">
            {user && <BadgeCollection userId={user.id} />}
            <div className="space-y-2">
              <Label htmlFor="username" className="mc-text text-sm">USERNAME</Label>
              <Input
                id="username"
                value={profile?.username || ''}
                onChange={(e) => setProfile(p => p ? { ...p, username: e.target.value } : null)}
                className="bg-secondary/50 border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio" className="mc-text text-sm">BIO</Label>
              <Textarea
                id="bio"
                value={profile?.bio || ''}
                onChange={(e) => setProfile(p => p ? { ...p, bio: e.target.value } : null)}
                placeholder="Tell us about yourself..."
                className="bg-secondary/50 border-border resize-none"
                rows={4}
              />
            </div>

            <Button onClick={handleSave} disabled={saving} className="w-full" size="lg">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>

            {/* Public / Private toggle */}
            <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-border bg-secondary/30">
              <div className="flex min-w-0 items-center gap-3 [&>svg]:shrink-0">
                {profile?.is_private ? (
                  <Lock className="h-5 w-5 text-primary" />
                ) : (
                  <Globe className="h-5 w-5 text-muted-foreground" />
                )}
                <div>
                  <p className="mc-text text-sm text-foreground">{profile?.is_private ? 'Private Account' : 'Public Account'}</p>
                  {!profile?.is_private && (
                    <p className="text-xs text-muted-foreground">Anyone can view your profile and posts</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile?.is_private}
                onClick={() => setProfile(p => p ? { ...p, is_private: !p.is_private } : null)}
                className={`relative inline-flex shrink-0 h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  profile?.is_private ? 'bg-primary' : 'bg-muted'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    profile?.is_private ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Trusted Viewers */}
            <div className="space-y-3 p-4 rounded-lg border border-border bg-secondary/30">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-primary" />
                <div>
                  <p className="mc-text text-sm text-foreground">Trusted Viewers</p>
                  <p className="text-xs text-muted-foreground">Only these users can see your posts</p>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by username..."
                  value={viewerSearch}
                  onChange={(e) => { setViewerSearch(e.target.value); searchViewerUsers(e.target.value); }}
                  className="pl-9 bg-background border-border"
                />
                {(viewerSearchResults.length > 0 || viewerSearchLoading) && (
                  <div className="absolute z-10 mt-1 w-full bg-popover border border-border rounded-md shadow-md overflow-hidden">
                    {viewerSearchLoading ? (
                      <div className="p-3 flex justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
                    ) : viewerSearchResults.map(u => (
                      <button
                        key={u.user_id}
                        type="button"
                        onClick={() => addAllowedViewer(u)}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary/70 text-left"
                      >
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={u.avatar_url || undefined} />
                          <AvatarFallback className="text-xs">{u.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 text-sm">{u.username}</span>
                        {allowedViewers.some(v => v.user_id === u.user_id) && (
                          <span className="ml-auto text-xs text-muted-foreground">Added</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {allowedViewers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">No trusted viewers yet — everyone can see your posts</p>
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {allowedViewers.map(v => (
                    <div key={v.user_id} className="flex items-center gap-2 px-2 py-1.5 rounded bg-background/50">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={v.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">{v.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 text-sm flex-1">{v.username}</span>
                      <button
                        type="button"
                        onClick={() => removeAllowedViewer(v.user_id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Linked Accounts (alts) */}
            <div className="space-y-3 p-4 rounded-lg border border-border bg-secondary/30">
              <div className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" />
                <div>
                  <p className="mc-text text-sm text-foreground">Connections</p>
                  <p className="text-xs text-muted-foreground">Both users must link each other to appear on profiles</p>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by username..."
                  value={linkedSearch}
                  onChange={(e) => { setLinkedSearch(e.target.value); searchLinkedUsers(e.target.value); }}
                  className="pl-9 bg-background border-border"
                />
                {(linkedSearchResults.length > 0 || linkedSearchLoading) && (
                  <div className="absolute z-10 mt-1 w-full bg-popover border border-border rounded-md shadow-md overflow-hidden">
                    {linkedSearchLoading ? (
                      <div className="p-3 flex justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
                    ) : linkedSearchResults.map(u => (
                      <button
                        key={u.user_id}
                        type="button"
                        onClick={() => addLinkedAccount(u)}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary/70 text-left"
                      >
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={u.avatar_url || undefined} />
                          <AvatarFallback className="text-xs">{u.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 text-sm">{u.username}</span>
                        {linkedAccounts.some(a => a.user_id === u.user_id) && (
                          <span className="ml-auto text-xs text-muted-foreground">Added</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {linkedAccounts.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">No linked accounts yet</p>
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {linkedAccounts.map(a => (
                    <div key={a.user_id} className="flex items-center gap-2 px-2 py-1.5 rounded bg-background/50">
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={a.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">{a.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 text-sm flex-1">{a.username}</span>
                      <button
                        type="button"
                        onClick={() => removeLinkedAccount(a.user_id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Social Media Links */}
            <div className="space-y-3 p-4 rounded-lg border border-border bg-secondary/30">
              <div className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" />
                <div>
                  <p className="mc-text text-sm text-foreground">Social Media Links</p>
                  <p className="text-xs text-muted-foreground">Show your social accounts on your profile</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={newSocialPlatform}
                  onChange={e => setNewSocialPlatform(e.target.value as SocialLink['platform'])}
                  aria-label="Social platform"
                  className="min-w-0 h-10 text-sm rounded-md border border-border bg-background px-2 py-1.5 text-foreground"
                >
                  <option value="youtube">YouTube</option>
                  <option value="tiktok">TikTok</option>
                  <option value="instagram">Instagram</option>
                  <option value="twitter">Twitter / X</option>
                  <option value="twitch">Twitch</option>
                  <option value="github">GitHub</option>
                  <option value="gitlab">GitLab</option>
                  <option value="discord">Discord</option>
                  <option value="reddit">Reddit</option>
                  <option value="other">Other</option>
                </select>
                <Input
                  placeholder="Paste your URL..."
                  value={newSocialUrl}
                  onChange={e => setNewSocialUrl(e.target.value)}
                  className="min-w-0 sm:flex-1 bg-background border-border text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!newSocialUrl.trim()}
                  onClick={() => {
                    const raw = newSocialUrl.trim();
                    if (!raw) return;
                    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                    if (socialLinks.some(s => s.url === url)) return;
                    setSocialLinks(prev => [...prev, { platform: newSocialPlatform, url }]);
                    setNewSocialUrl('');
                  }}
                >
                  Add
                </Button>
              </div>
              {socialLinks.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">No social links added yet</p>
              ) : (
                <div className="space-y-1">
                  {socialLinks.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 px-2 py-1.5 rounded bg-background/50">
                      <span className="text-xs font-bold uppercase text-primary w-16 shrink-0">{s.platform}</span>
                      <span className="min-w-0 text-xs text-muted-foreground flex-1 break-all">{s.url}</span>
                      <button
                        type="button"
                        onClick={() => setSocialLinks(prev => prev.filter((_, idx) => idx !== i))}
                        className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Change email */}
            <ChangeEmailSection currentEmail={user?.email ?? ''} />

            {/* Delete Account */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className={`w-full border-destructive hover:bg-destructive/10 ${theme === 'bazimazi' ? 'text-black' : 'text-destructive'}`} size="lg">
                  <Trash2 className="h-4 w-4 mr-2 text-destructive" />
                  Delete Account
                </Button>
              </DialogTrigger>
              <DialogContent className="minecraft-card">
                <DialogHeader>
                  <DialogTitle className="mc-text text-destructive">DELETE ACCOUNT</DialogTitle>
                  <DialogDescription>
                    This action is permanent. All your posts, comments, and data will be deleted. Enter your password to confirm.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="delete-password" className="mc-text text-sm">PASSWORD</Label>
                  <Input
                    id="delete-password"
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password"
                    className="bg-secondary/50 border-border"
                  />
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => { setDeleteDialogOpen(false); setDeletePassword(''); }}>
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={deleting || !deletePassword}
                    onClick={async () => {
                      if (!user || !deletePassword) return;
                      setDeleting(true);
                      // Verify password by re-authenticating
                      const { error: signInError } = await supabase.auth.signInWithPassword({
                        email: user.email!,
                        password: deletePassword,
                      });
                      if (signInError) {
                        toast({ title: 'Wrong password', description: 'Please enter the correct password.', variant: 'destructive' });
                        setDeleting(false);
                        return;
                      }
                      // Delete user data
                      await supabase.from('posts').delete().eq('user_id', user.id);
                      await supabase.from('comments').delete().eq('user_id', user.id);
                      await supabase.from('likes').delete().eq('user_id', user.id);
                      await supabase.from('follows').delete().eq('follower_id', user.id);
                      await supabase.from('follows').delete().eq('following_id', user.id);
                      await supabase.from('profiles').delete().eq('user_id', user.id);
                      await supabase.auth.signOut();
                      toast({ title: 'Account deleted', description: 'Your account has been removed.' });
                      navigate('/login');
                      setDeleting(false);
                    }}
                  >
                    {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                    Delete Forever
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </main>
    </div>
  );
}

function ChangeEmailSection({ currentEmail }: { currentEmail: string }) {
  const [newEmail, setNewEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSendCode = async () => {
    if (!newEmail || newEmail === currentEmail) return;
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail });
    if (error) {
      toast({ title: 'Could not update email', description: error.message, variant: 'destructive' });
    } else {
      toast({
        title: 'Code sent',
        description: `Enter the 6-digit code sent to ${newEmail}.`,
      });
      setStep('otp');
    }
    setSubmitting(false);
  };

  const handleVerifyCode = async () => {
    if (!otp) return;
    setSubmitting(true);
    const { error } = await supabase.auth.verifyOtp({ email: newEmail, token: otp, type: 'email_change' });
    if (error) {
      toast({ title: 'Invalid code', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Email updated', description: 'Your email has been changed successfully.' });
      setNewEmail('');
      setOtp('');
      setStep('email');
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-2 pt-2 border-t border-border">
      <Label className="mc-text text-sm">CHANGE EMAIL</Label>
      <p className="text-xs text-muted-foreground">Current: {currentEmail || '—'}</p>
      {step === 'email' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              id="new-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new@email.com"
              className="bg-secondary/50 border-border min-w-0 sm:flex-1"
            />
            <Button onClick={handleSendCode} disabled={submitting || !newEmail || newEmail === currentEmail}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Code'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            We'll send a 6-digit verification code to your new email address.
          </p>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">Code sent to <strong>{newEmail}</strong>.</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              id="otp-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="bg-secondary/50 border-border min-w-0 sm:flex-1 tracking-widest"
            />
            <Button onClick={handleVerifyCode} disabled={submitting || otp.length < 6}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
            </Button>
          </div>
          <button
            onClick={() => { setStep('email'); setOtp(''); }}
            className="text-xs text-muted-foreground underline underline-offset-2"
          >
            Use a different email
          </button>
        </>
      )}
    </div>
  );
}
