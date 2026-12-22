import React, { useState, useEffect } from 'react';
import {
  Heart,
  Share2,
  Plus,
  Trash2,
  Mail,
  MessageCircle,
  CheckCircle2,
  Newspaper,
  Send,
  Globe,
  ExternalLink,
  Music,
  Film,
  Image as ImageIcon,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { playTapBeep, playValidationBeep } from '../../utils/audio';
import { MarketplaceAutoPlayVideo } from '../../components/directory/MarketplaceAutoPlayVideo';
import { ZoomableProductImage } from '../../components/common/ZoomableProductImage';

export interface ArtistBlogPost {
  id: string;
  title: string;
  content: string;
  mediaKind?: 'none' | 'image' | 'video' | 'audio';
  mediaUrl?: string;
  createdAt: string;
  likes: number;
}

export interface BlogSubscriber {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  createdAt: string;
}

interface AcademyArtistBlogSectionProps {
  storeSlug: string;
  brandName: string;
  whatsappPhone?: string;
  customConfig?: any;
  isAdminPreview?: boolean;
  isStoreAdmin?: boolean;
}

function isAudioEmbed(url: string): string | null {
  const clean = url.trim();
  if (clean.includes('open.spotify.com/')) {
    return clean.replace('open.spotify.com/', 'open.spotify.com/embed/');
  }
  if (clean.includes('soundcloud.com/')) {
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}&color=%232563eb&auto_play=false`;
  }
  return null;
}

export const AcademyArtistBlogSection: React.FC<AcademyArtistBlogSectionProps> = ({
  storeSlug,
  brandName,
  whatsappPhone,
  customConfig,
  isAdminPreview = false,
  isStoreAdmin = false,
}) => {
  const canManage = Boolean(isAdminPreview || isStoreAdmin);
  const canonicalSlug = storeSlug.replace(/^(?:store-)?(?:client-)?/, '').trim() || storeSlug;
  const slugVariants = Array.from(
    new Set(
      [
        storeSlug,
        canonicalSlug,
        `client-${canonicalSlug}`,
        `store-${canonicalSlug}`,
        `store-client-${canonicalSlug}`,
      ].filter(Boolean)
    )
  );
  const postsKey = `nana_academy_blog_posts_${canonicalSlug}`;
  const likesKey = `nana_academy_blog_liked_${canonicalSlug}`;
  const subsKey = `nana_academy_blog_subs_${canonicalSlug}`;

  const [posts, setPosts] = useState<ArtistBlogPost[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(postsKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [likedIds, setLikedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(likesKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [subscribers, setSubscribers] = useState<BlogSubscriber[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(subsKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Formulaire publication article quotidien (Artiste / Formateur)
  const [showNewPostForm, setShowNewPostForm] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postMediaKind, setPostMediaKind] = useState<'none' | 'image' | 'video' | 'audio'>('none');
  const [postMediaUrl, setPostMediaUrl] = useState('');

  // Collecteur Email + WhatsApp du Blog
  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subWhatsapp, setSubWhatsapp] = useState('');
  const [subSuccess, setSubSuccess] = useState(false);

  // Chargement cloud Supabase (posts + abonnés) sur toutes les variantes du slug (Studio client-* & public)
  useEffect(() => {
    let cancelled = false;
    supabase
      .from('app_registry')
      .select('module_key, config_json, updated_at')
      .in('tenant_id', slugVariants)
      .in('module_key', ['academy_blog', 'academy_blog_subscribers'])
      .order('updated_at', { ascending: false })
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        const latestBlog = data.find(
          (row: any) => row.module_key === 'academy_blog' && Array.isArray(row.config_json?.posts)
        );
        if (latestBlog) {
          setPosts(latestBlog.config_json.posts);
          try {
            localStorage.setItem(postsKey, JSON.stringify(latestBlog.config_json.posts));
          } catch {}
        }
        const latestSubs = data.find(
          (row: any) => row.module_key === 'academy_blog_subscribers' && Array.isArray(row.config_json?.subscribers)
        );
        if (latestSubs) {
          setSubscribers(latestSubs.config_json.subscribers);
          try {
            localStorage.setItem(subsKey, JSON.stringify(latestSubs.config_json.subscribers));
          } catch {}
        }
      }, () => {});
    return () => {
      cancelled = true;
    };
  }, [canonicalSlug, postsKey, subsKey]);

  const persistPosts = async (nextPosts: ArtistBlogPost[]) => {
    setPosts(nextPosts);
    try {
      localStorage.setItem(postsKey, JSON.stringify(nextPosts));
      await supabase.from('app_registry').upsert(
        {
          key: `academy_blog_${canonicalSlug}`,
          name: 'academy_blog',
          tenant_id: canonicalSlug,
          module_key: 'academy_blog',
          config_json: { posts: nextPosts, updated_at: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    } catch {}
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() && !postContent.trim()) return;
    playValidationBeep();
    const newPost: ArtistBlogPost = {
      id: `blog-${Date.now()}`,
      title: postTitle.trim() || 'Journal du jour',
      content: postContent.trim(),
      mediaKind: postMediaUrl.trim() ? postMediaKind : 'none',
      mediaUrl: postMediaUrl.trim() || undefined,
      createdAt: new Date().toISOString(),
      likes: 0,
    };
    await persistPosts([newPost, ...posts]);
    setPostTitle('');
    setPostContent('');
    setPostMediaKind('none');
    setPostMediaUrl('');
    setShowNewPostForm(false);
  };

  const handleDeletePost = async (id: string) => {
    playTapBeep();
    await persistPosts(posts.filter((p) => p.id !== id));
  };

  const handleToggleLike = (postId: string) => {
    playTapBeep();
    const already = likedIds.includes(postId);
    const nextLiked = already ? likedIds.filter((id) => id !== postId) : [...likedIds, postId];
    setLikedIds(nextLiked);
    try {
      localStorage.setItem(likesKey, JSON.stringify(nextLiked));
    } catch {}
    const nextPosts = posts.map((p) =>
      p.id === postId ? { ...p, likes: Math.max(0, (p.likes || 0) + (already ? -1 : 1)) } : p
    );
    persistPosts(nextPosts);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim() && !subWhatsapp.trim()) return;
    playValidationBeep();
    const entry: BlogSubscriber = {
      id: `sub-${Date.now()}`,
      name: subName.trim() || 'Fan / Membre',
      email: subEmail.trim(),
      whatsapp: subWhatsapp.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...subscribers];
    setSubscribers(next);
    try {
      localStorage.setItem(subsKey, JSON.stringify(next));
      await supabase.from('app_registry').upsert(
        {
          key: `academy_blog_subs_${canonicalSlug}`,
          name: 'academy_blog_subscribers',
          tenant_id: canonicalSlug,
          module_key: 'academy_blog_subscribers',
          config_json: { subscribers: next, updated_at: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    } catch {}
    setSubName('');
    setSubEmail('');
    setSubWhatsapp('');
    setSubSuccess(true);
    setTimeout(() => setSubSuccess(false), 4500);
  };

  // Réseaux sociaux de l'artiste / formateur
  const socials = [
    { label: 'Instagram', url: customConfig?.instagramUrl || customConfig?.siteSettings?.instagramUrl, bg: 'bg-gradient-to-r from-pink-600 to-purple-600' },
    { label: 'TikTok', url: customConfig?.tiktokUrl || customConfig?.siteSettings?.tiktokUrl, bg: 'bg-slate-800 border border-white/20' },
    { label: 'YouTube', url: customConfig?.youtubeUrl || customConfig?.siteSettings?.youtubeUrl, bg: 'bg-red-600' },
    { label: 'Facebook', url: customConfig?.facebookUrl || customConfig?.siteSettings?.facebookUrl, bg: 'bg-blue-600' },
    {
      label: 'WhatsApp',
      url: whatsappPhone
        ? `https://wa.me/${whatsappPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Bonjour ${brandName}, je suis abonné(e) à votre blog !`)}`
        : '',
      bg: 'bg-emerald-600',
    },
  ].filter((s) => Boolean(s.url && String(s.url).trim()));

  const sharePost = (post: ArtistBlogPost) => {
    playTapBeep();
    const shareText = `${post.title} — ${brandName}\n${post.content.slice(0, 140)}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: post.title, text: shareText, url: window.location.href }).catch(() => {});
      return;
    }
    const waShare = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${typeof window !== 'undefined' ? window.location.href : ''}`)}`;
    window.open(waShare, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* EN-TÊTE BLOG & RÉSEAUX SOCIAUX */}
      <div className="rounded-3xl bg-gradient-to-br from-[#121826] via-[#0F172A] to-[#1A1330] border border-white/10 p-5 sm:p-7 space-y-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-[10px] font-black uppercase tracking-wider">
              <Newspaper className="w-3 h-3" />
              Journal &amp; Coulisses
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-1.5">
              Le Blog de {brandName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Suivez le quotidien, les sorties cinéma, les coulisses studio et les annonces exclusives.
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setShowNewPostForm((prev) => !prev);
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Publier mon quotidien</span>
            </button>
          )}
        </div>

        {/* Liens directs Réseaux Sociaux */}
        {socials.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Suivre sur les réseaux :</span>
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold text-white inline-flex items-center gap-1.5 hover:opacity-90 transition ${s.bg}`}
              >
                <span>{s.label}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* FORMULAIRE PUBLICATION QUOTIDIENNE (ARTISTE / ADMIN — LIENS UNIQUEMENT, PAS D'UPLOAD) */}
      {canManage && showNewPostForm && (
        <form
          onSubmit={handleCreatePost}
          className="rounded-3xl bg-[#121826] border border-amber-400/40 p-5 sm:p-6 space-y-4 shadow-xl"
        >
          <h3 className="text-sm font-black text-amber-300">Nouvelle publication du quotidien</h3>
          <div className="space-y-3">
            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Titre (ex: En studio pour mon nouveau single / Tournage Jour 3...)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
            />
            <textarea
              rows={4}
              required
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Racontez votre journée, vos actualités, vos dates de concert ou vos prochaines sorties..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-400"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={postMediaKind}
                onChange={(e) => setPostMediaKind(e.target.value as any)}
                className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white outline-none focus:border-amber-400"
              >
                <option value="none">Sans média</option>
                <option value="image">Lien Photo / Affiche</option>
                <option value="video">Lien Vidéo (YouTube / TikTok / MP4)</option>
                <option value="audio">Lien Musique / Audio (MP3 / Spotify / SoundCloud)</option>
              </select>
              {postMediaKind !== 'none' && (
                <input
                  type="url"
                  value={postMediaUrl}
                  onChange={(e) => setPostMediaUrl(e.target.value)}
                  placeholder="Collez le lien HTTPS (pas d'upload direct)..."
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                />
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewPostForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
            >
              Publier sur le Blog
            </button>
          </div>
        </form>
      )}

      {/* COLLECTEUR D'EMAIL ET DE WHATSAPP DU BLOG */}
      <form
        onSubmit={handleSubscribe}
        className="rounded-3xl bg-gradient-to-r from-blue-950/90 via-[#111936] to-indigo-950/90 border border-blue-500/30 p-5 sm:p-6 space-y-4 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-400" />
              <span>Rejoindre le Cercle Privé (Email &amp; WhatsApp)</span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Recevez en avant-première les nouveaux cours, films, sons et actualités de {brandName}.
            </p>
          </div>
          {canManage && subscribers.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-black">
              {subscribers.length} inscrit{subscribers.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="Votre prénom / nom"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-xs text-white placeholder-slate-400 outline-none focus:border-blue-400"
          />
          <input
            type="email"
            value={subEmail}
            onChange={(e) => setSubEmail(e.target.value)}
            placeholder="Votre email (ex: nom@gmail.com)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-xs text-white placeholder-slate-400 outline-none focus:border-blue-400"
          />
          <input
            type="tel"
            value={subWhatsapp}
            onChange={(e) => setSubWhatsapp(e.target.value)}
            placeholder="Votre WhatsApp (ex: +226 70...)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>M&apos;inscrire</span>
          </button>
        </div>

        {subSuccess && (
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3.5 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Merci ! Votre email et votre WhatsApp ont bien été enregistrés dans le club de {brandName}.</span>
          </div>
        )}
      </form>

      {/* FIL DES PUBLICATIONS QUOTIDIENNES */}
      {posts.length === 0 ? (
        <div className="rounded-3xl bg-[#121826] border border-white/10 p-10 text-center space-y-2.5">
          <Newspaper className="w-9 h-9 text-amber-400 mx-auto" />
          <p className="text-sm font-black text-white">Aucune publication dans le blog pour le moment</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {canManage
              ? 'Cliquez sur « Publier mon quotidien » pour partager vos journées, coulisses, vidéos ou extraits audio avec votre communauté.'
              : 'Inscrivez votre email et WhatsApp ci-dessus pour être prévenu dès la prochaine publication.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {posts.map((post) => {
            const isLiked = likedIds.includes(post.id);
            const audioIframe = post.mediaKind === 'audio' && post.mediaUrl ? isAudioEmbed(post.mediaUrl) : null;
            return (
              <article
                key={post.id}
                className="rounded-3xl bg-[#121826] border border-white/10 overflow-hidden shadow-xl flex flex-col justify-between"
              >
                <div>
                  {post.mediaKind === 'image' && post.mediaUrl && (
                    <div className="w-full h-64 sm:h-72 bg-[#0B0F19] overflow-hidden">
                      <ZoomableProductImage
                        src={post.mediaUrl}
                        alt={post.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  {post.mediaKind === 'video' && post.mediaUrl && (
                    <div className="w-full h-64 sm:h-72 bg-black overflow-hidden">
                      <MarketplaceAutoPlayVideo
                        videoUrl={post.mediaUrl}
                        alt={post.title}
                        interactive
                        className="w-full h-full"
                      />
                    </div>
                  )}
                  {post.mediaKind === 'audio' && post.mediaUrl && (
                    <div className="p-4 bg-gradient-to-r from-indigo-950/90 to-slate-900 border-b border-white/10">
                      {audioIframe ? (
                        <iframe
                          src={audioIframe}
                          title={post.title}
                          className="w-full h-[152px] rounded-xl border-0"
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        />
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                            <Music className="w-4 h-4" />
                            <span>Extrait Audio / Musique</span>
                          </div>
                          <audio src={post.mediaUrl} controls className="w-full h-10" />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold text-slate-400">
                        {new Date(post.createdAt).toLocaleDateString('fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h4 className="text-base font-black text-white leading-snug">{post.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.02] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      isLiked
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                        : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1] border border-white/10'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                    <span>{post.likes || 0} J&apos;aime</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => sharePost(post)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer transition"
                  >
                    <Share2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Partager</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AcademyArtistBlogSection;
