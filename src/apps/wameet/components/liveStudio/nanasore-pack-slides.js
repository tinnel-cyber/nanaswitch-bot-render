/* ============================================================================
   NANASORE PACK CLONER & COURSE SLIDES ADD-ON (v1.0)
   - Clonage de packs Marque Blanche par collage de lien / code (Copy-on-Write S3)
   - Procédure de configuration & activation par module (3 étapes)
   - Présentateur de slides de cours défilant (Auto-Play + Ticker + Swipe)
   - Écran Étudiant synchronisé (vidéos, PDF, slides en direct, progression)
   - Hooks prêts pour Supabase RPC & Northflank CloudFront/S3
   ============================================================================ */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'nanasore_pack_slides_state_v1';

  // Catalogue de packs modèles installables via lien de partage (démo immédiate hors-ligne)
  const TEMPLATE_CATALOG = {
    'NANA-MOTION26': {
      template_pack_id: 'tpl-motion-pro-01',
      title: 'Formation Montage Vidéo Motion Pro',
      price_xof: 25000,
      pricing_type: 'one_time',
      description: 'Pack Marque Blanche complet prêt à personnaliser et revendre sous votre marque.',
      modules: [
        {
          id: 'mod-1',
          title: 'Dossier 1 — Bases du Montage & Rythme Cinéma',
          drip_delay_days: 0,
          is_configured: false,
          is_active: false,
          slide_config: {
            auto_play: true,
            interval_sec: 8,
            loop: true,
            show_ticker: true,
            ticker_text: 'Dossier 1 : Maîtriser le découpage J-Cut / L-Cut • Exporter en 1080p optimisé 4G • Exercice pratique inclus'
          },
          lessons: [
            {
              id: 'les-101',
              title: '1. Structurer sa timeline comme un monteur pro',
              duration: '08:45',
              video_provider: 's3_cloudfront',
              video_key: 'plr/motion-pro/lecon-01-timeline.mp4',
              is_free_preview: true,
              pdf: 'Checklist-Timeline-MotionPro.pdf'
            },
            {
              id: 'les-102',
              title: '2. Transitions fluides & Sound Design percutant',
              duration: '12:20',
              video_provider: 's3_cloudfront',
              video_key: 'plr/motion-pro/lecon-02-transitions.mp4',
              is_free_preview: false,
              pdf: 'Pack-Raccourcis-Montage.pdf'
            }
          ],
          slides: [
            {
              id: 'sl-1',
              kicker: 'MODULE 1 • INTRODUCTION',
              title: 'Pourquoi 80 % des vidéos perdent leur audience en 3 secondes',
              body: 'Un montage professionnel repose sur le rythme visuel, les points de coupe précis et une narration claire dès la première image.',
              bullets: [
                'Accroche visuelle dans les 2 premières secondes',
                'Règle des changements de plan toutes les 3 à 5 secondes',
                'Cohérence colorimétrique Bleu Royal & Or'
              ]
            },
            {
              id: 'sl-2',
              kicker: 'MÉTHODE PRATIQUE',
              title: 'La structure de Timeline en 4 pistes propres',
              body: 'Organisez systématiquement vos projets pour monter 2x plus vite sur ordinateur ou smartphone.',
              bullets: [
                'Piste V1 : Plans principaux (A-Roll) stabilisés',
                'Piste V2 : Plans d’illustration (B-Roll) & Captures',
                'Piste V3 : Titres Motion & Sous-titres dynamiques',
                'Pistes A1-A2 : Voix traitée + Musique ducking -18 dB'
              ]
            },
            {
              id: 'sl-3',
              kicker: 'EXPORT & QUALITÉ',
              title: 'Réglages d’export parfaits pour WhatsApp, Facebook & TikTok',
              body: 'Conservez une image nette sans alourdir le fichier pour les connexions mobiles en Afrique de l’Ouest.',
              bullets: [
                'Codec H.264 MP4 • 1080x1920 (9:16) ou 1920x1080 (16:9)',
                'Débit cible 8 à 10 Mbps (VBR 2 passes)',
                'Audio AAC 48 kHz • 192 kbps normalisé'
              ]
            }
          ]
        },
        {
          id: 'mod-2',
          title: 'Dossier 2 — Animations Motion, Keyframes & Effets',
          drip_delay_days: 3,
          is_configured: false,
          is_active: false,
          slide_config: {
            auto_play: true,
            interval_sec: 10,
            loop: true,
            show_ticker: true,
            ticker_text: 'Dossier 2 : Courbes de Bézier & Keyframes fluides • Templates réutilisables • Rendu rapide sur smartphone'
          },
          lessons: [
            {
              id: 'les-201',
              title: '1. Maîtriser les images clés (Keyframes) et courbes de vitesse',
              duration: '14:10',
              video_provider: 's3_cloudfront',
              video_key: 'plr/motion-pro/lecon-03-keyframes.mp4',
              is_free_preview: false,
              pdf: 'Guide-Courbes-Bezier.pdf'
            },
            {
              id: 'les-202',
              title: '2. Créer un habillage de marque animé réutilisable',
              duration: '11:05',
              video_provider: 's3_cloudfront',
              video_key: 'plr/motion-pro/lecon-04-branding.mp4',
              is_free_preview: false,
              pdf: 'Kit-Titres-Animes.pdf'
            }
          ],
          slides: [
            {
              id: 'sl-21',
              kicker: 'MODULE 2 • MOTION DESIGN',
              title: 'Passer d’un mouvement mécanique à une animation fluide',
              body: 'La différence entre un amateur et un pro tient aux courbes d’accélération (Ease-In / Ease-Out) appliquées à chaque keyframe.',
              bullets: [
                'Jamais de mouvement linéaire brutal sur un titre',
                'Superposer opacité + léger glissement vertical (12 px)',
                'Synchroniser chaque apparition sur un temps musical'
              ]
            },
            {
              id: 'sl-22',
              kicker: 'ATELIER CLIENT',
              title: 'Facturer ses prestations de montage vidéo au Burkina & UEMOA',
              body: 'Transformez vos compétences Motion Pro en offres packagées pour commerçants, créateurs et entreprises.',
              bullets: [
                'Pack 4 vidéos publicitaires mensuelles',
                'Livraison rapide en 48h avec 1 série de retouches',
                'Encaissement sécurisé Mobile Money via Nanasore'
              ]
            }
          ]
        }
      ]
    },
    'NANA-ECOM26': {
      template_pack_id: 'tpl-ecom-afrik-02',
      title: 'Pack E-Commerce & Mini-Market Automatisé',
      price_xof: 15000,
      pricing_type: 'one_time',
      description: 'Système clé en main pour lancer une boutique locale rentable avec paiement Mobile Money.',
      modules: [
        {
          id: 'mod-e1',
          title: 'Dossier 1 — Sourcing Local & Offre Irrésistible',
          drip_delay_days: 0,
          is_configured: false,
          is_active: false,
          slide_config: {
            auto_play: true,
            interval_sec: 9,
            loop: true,
            show_ticker: true,
            ticker_text: 'Pack E-Commerce : Choisir un produit gagnant • Marge nette > 35 % • Tunnel WhatsApp + Mobile Money'
          },
          lessons: [
            {
              id: 'les-e101',
              title: '1. Identifier un produit à forte rotation en 24h',
              duration: '09:30',
              video_provider: 's3_cloudfront',
              video_key: 'plr/ecom-afrik/lecon-01-sourcing.mp4',
              is_free_preview: true,
              pdf: 'Grille-Produit-Gagnant.pdf'
            }
          ],
          slides: [
            {
              id: 'sl-e1',
              kicker: 'E-COMMERCE • FONDATIONS',
              title: 'Les 3 critères d’un produit qui se vend dès le premier Live',
              body: 'Un bon produit résout un besoin visible immédiatement en vidéo et dégage assez de marge pour couvrir la livraison.',
              bullets: [
                'Démonstration visuelle évidente en moins de 15 secondes',
                'Prix psychologique entre 5 000 et 25 000 XOF',
                'Stock disponible localement sans délai douanier'
              ]
            },
            {
              id: 'sl-e2',
              kicker: 'CONVERSION',
              title: 'Encaisser sans friction avec Wave, Orange & Moov Money',
              body: 'Réduisez les paniers abandonnés grâce à la commande en 1 clic intégrée au Live Shopping Nanasore.',
              bullets: [
                'Confirmation instantanée sur WhatsApp',
                'Suivi automatique du stock POS + Mini-Market',
                'Zéro erreur de caisse grâce à la traçabilité'
              ]
            }
          ]
        }
      ]
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function extractShareCode(raw) {
    if (!raw) return '';
    const trimmed = raw.trim();
    const match = trimmed.match(/[?&]code=([A-Za-z0-9_-]+)/i);
    if (match) return match[1].toUpperCase();
    return trimmed.toUpperCase();
  }

  class NanasorePackSlidesApp {
    constructor(options) {
      this.options = Object.assign({
        mountSelector: null,       // Si null -> mode add-on modal + bouton lanceur flottant
        showLauncher: true,
        theme: 'light',            // 'light' (Bleu Royal Blanc Cassé) ou 'dark'
        tenantId: 'tenant-demo-01',
        supabaseClient: null,      // Optionnel : votre client Supabase déjà initialisé
        apiBaseUrl: ''             // Optionnel : ex. 'https://api.nanasore.com'
      }, options || {});

      this.state = this.loadState();
      this.autoTimer = null;
      this.autoElapsed = 0;
      this.toastTimer = null;
      this.modalModuleId = null;
      this.modalStep = 1;
      this.isOpen = !!this.options.mountSelector;
      this.isFullscreen = false;

      this.initDOM();
      this.bindGlobalShortcuts();
      this.render();
    }

    loadState() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) return JSON.parse(saved);
      } catch (e) {}
      return {
        theme: this.options.theme,
        role: 'instructor', // 'instructor' | 'student'
        packs: [],
        selectedPackId: null,
        selectedModuleId: null,
        activeSlideIndex: 0,
        slidePlaying: false,
        tickerPaused: false,
        studentFollowLive: true,
        selectedLessonId: null,
        completedLessons: {},
        videoUrls: {}
      };
    }

    saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {}
    }

    showToast(msg) {
      let el = document.getElementById('nsp-toast-el');
      if (!el) {
        el = document.createElement('div');
        el.id = 'nsp-toast-el';
        el.className = 'nsp-toast';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
    }

    initDOM() {
      this.root = document.createElement('div');
      this.root.className = 'nsp-root';
      this.root.setAttribute('data-nsp-theme', this.state.theme || 'light');

      if (this.options.mountSelector) {
        const target = document.querySelector(this.options.mountSelector);
        if (target) {
          target.appendChild(this.root);
          return;
        }
      }
      document.body.appendChild(this.root);

      if (this.options.showLauncher) {
        this.launcher = document.createElement('button');
        this.launcher.className = 'nsp-launcher-btn';
        this.launcher.type = 'button';
        this.launcher.innerHTML = '<span class="nsp-launcher-dot"></span><span>Packs & Slides LMS</span>';
        this.launcher.addEventListener('click', () => this.open());
        document.body.appendChild(this.launcher);
      }
    }

    open() {
      this.isOpen = true;
      this.render();
    }

    close() {
      this.stopAutoSlide();
      this.isOpen = false;
      this.isFullscreen = false;
      this.render();
    }

    getCurrentPack() {
      return this.state.packs.find(p => p.id === this.state.selectedPackId) || this.state.packs[0] || null;
    }

    getCurrentModule() {
      const pack = this.getCurrentPack();
      if (!pack) return null;
      return pack.modules.find(m => m.id === this.state.selectedModuleId) || pack.modules[0] || null;
    }

    // =========================================================================
    // 1. CLONAGE DE PACK PAR LIEN / CODE (SUPABASE RPC OU MODE LOCAL)
    // =========================================================================
    async clonePackFromLink(rawInput) {
      const code = extractShareCode(rawInput);
      if (!code) {
        this.showToast('Collez un lien ou un code de partage (ex: NANA-MOTION26).');
        return;
      }

      // Hook production Supabase (si branché dans votre app Nanasore)
      if (this.options.supabaseClient && typeof this.options.supabaseClient.rpc === 'function') {
        try {
          const { data: newPackId, error } = await this.options.supabaseClient.rpc('install_pack_for_tenant', {
            p_template_pack_id: null,
            p_target_tenant_id: this.options.tenantId,
            p_share_code: code
          });
          if (error) throw error;
          if (global.NANASORE_PACK_BRIDGE && typeof global.NANASORE_PACK_BRIDGE.onPackCloned === 'function') {
            await global.NANASORE_PACK_BRIDGE.onPackCloned(newPackId, code);
          }
          this.showToast('Pack cloné dans Supabase ! Chargez et activez vos modules.');
        } catch (err) {
          this.showToast('Erreur Supabase : ' + (err.message || 'code invalide'));
          return;
        }
      }

      // Résolution locale (catalogue démo ou pack généré dynamiquement pour tout lien collé)
      const tpl = TEMPLATE_CATALOG[code] || {
        template_pack_id: 'tpl-custom-' + Date.now(),
        title: 'Pack Importé (' + code + ')',
        price_xof: 20000,
        pricing_type: 'one_time',
        description: 'Pack cloné via lien de partage Marque Blanche (vidéos centralisées S3 sans duplication).',
        modules: [
          {
            id: 'mod-c1-' + Date.now(),
            title: 'Dossier 1 — Démarrage & Mise en pratique',
            drip_delay_days: 0,
            is_configured: false,
            is_active: false,
            slide_config: {
              auto_play: true,
              interval_sec: 8,
              loop: true,
              show_ticker: true,
              ticker_text: 'Pack ' + code + ' cloné avec succès • Configurez et activez chaque dossier pour vos étudiants'
            },
            lessons: [
              {
                id: 'les-c1-' + Date.now(),
                title: '1. Vidéo de bienvenue & plan du module',
                duration: '07:15',
                video_provider: 's3_cloudfront',
                video_key: 'plr/' + code.toLowerCase() + '/lecon-01.mp4',
                is_free_preview: true,
                pdf: 'Support-Cours-Module1.pdf'
              }
            ],
            slides: [
              {
                id: 'sl-c1-' + Date.now(),
                kicker: 'MODULE 1 • BIENVENUE',
                title: 'Présentation du programme ' + code,
                body: 'Personnalisez cette slide avec votre nom de marque, vos objectifs et vos exemples locaux.',
                bullets: [
                  'Clonage instantané Copy-on-Write (0 duplication vidéo S3)',
                  'Activation dossier par dossier depuis la régie formateur',
                  'Lecture sécurisée sur l’écran étudiant'
                ]
              }
            ]
          }
        ]
      };

      const cloned = deepClone(tpl);
      cloned.id = 'pack-' + Date.now();
      cloned.share_code = code;
      cloned.cloned_at = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      cloned.modules.forEach((m, idx) => {
        m.id = cloned.id + '-m' + (idx + 1);
        m.is_active = false;
        m.is_configured = false;
      });

      this.state.packs.unshift(cloned);
      this.state.selectedPackId = cloned.id;
      this.state.selectedModuleId = cloned.modules[0] ? cloned.modules[0].id : null;
      this.state.activeSlideIndex = 0;
      this.saveState();
      this.render();
      this.showToast('Pack "' + cloned.title + '" cloné ! Configurez chaque dossier avant activation.');
    }

    // =========================================================================
    // 2. PROCÉDURE DE CONFIGURATION & ACTIVATION PAR MODULE
    // =========================================================================
    openModuleConfig(moduleId) {
      this.modalModuleId = moduleId;
      this.modalStep = 1;
      this.render();
    }

    closeModuleConfig() {
      this.modalModuleId = null;
      this.render();
    }

    async saveAndActivateModule(activateNow) {
      const pack = this.getCurrentPack();
      if (!pack) return;
      const mod = pack.modules.find(m => m.id === this.modalModuleId);
      if (!mod) return;

      mod.is_configured = true;
      if (activateNow) {
        mod.is_active = true;
      }

      // Synchronisation optionnelle avec Supabase
      if (this.options.supabaseClient) {
        try {
          await this.options.supabaseClient
            .from('plr_modules')
            .update({
              title: mod.title,
              drip_delay_days: mod.drip_delay_days,
              is_configured: Boolean(mod.is_configured),
              is_active: mod.is_active,
              slides_config: mod.slide_config,
              slides_items: mod.slides
            })
            .eq('id', mod.id);
        } catch (e) {}
      }

      this.state.selectedModuleId = mod.id;
      this.state.activeSlideIndex = 0;
      this.modalModuleId = null;
      this.saveState();
      this.render();
      this.showToast(
        activateNow
          ? 'Module configuré et ACTIVÉ ! Il est maintenant visible sur l’écran étudiant.'
          : 'Configuration du module enregistrée (prêt à activer).'
      );
    }

    toggleModuleActivation(moduleId) {
      const pack = this.getCurrentPack();
      if (!pack) return;
      const mod = pack.modules.find(m => m.id === moduleId);
      if (!mod) return;

      // Règle stricte : Configurer avant d'activer
      if (!mod.is_configured && !mod.is_active) {
        this.showToast('Procédure requise : configurez ce module avant de l’activer.');
        this.openModuleConfig(moduleId);
        return;
      }

      mod.is_active = !mod.is_active;
      this.saveState();
      this.render();
      this.showToast(mod.is_active ? 'Module publié sur l’écran étudiant !' : 'Module masqué aux étudiants.');
    }

    // =========================================================================
    // 3. MOTEUR DE SLIDES DE COURS DÉFILANT (AUTO-PLAY, SWIPE, CLAVIER)
    // =========================================================================
    startAutoSlide() {
      this.stopAutoSlide();
      const mod = this.getCurrentModule();
      if (!mod || !mod.slides || mod.slides.length <= 1) return;
      const intervalMs = Math.max(3, Number(mod.slide_config.interval_sec || 8)) * 1000;
      this.state.slidePlaying = true;
      this.autoElapsed = 0;

      this.autoTimer = setInterval(() => {
        this.autoElapsed += 150;
        const pct = Math.min(100, (this.autoElapsed / intervalMs) * 100);
        const fill = this.root.querySelector('.nsp-auto-progress-fill');
        if (fill) fill.style.width = pct + '%';

        if (this.autoElapsed >= intervalMs) {
          this.autoElapsed = 0;
          this.nextSlide(true);
        }
      }, 150);
      this.renderStageControlsOnly();
    }

    stopAutoSlide() {
      if (this.autoTimer) {
        clearInterval(this.autoTimer);
        this.autoTimer = null;
      }
      this.state.slidePlaying = false;
      this.autoElapsed = 0;
    }

    toggleAutoSlide() {
      if (this.state.slidePlaying) {
        this.stopAutoSlide();
        this.render();
      } else {
        this.startAutoSlide();
        this.render();
      }
    }

    goToSlide(idx) {
      const mod = this.getCurrentModule();
      if (!mod || !mod.slides.length) return;
      const max = mod.slides.length - 1;
      this.state.activeSlideIndex = Math.max(0, Math.min(idx, max));
      this.autoElapsed = 0;
      this.saveState();
      this.render();
    }

    nextSlide(fromAuto) {
      const mod = this.getCurrentModule();
      if (!mod || !mod.slides.length) return;
      if (this.state.activeSlideIndex < mod.slides.length - 1) {
        this.state.activeSlideIndex += 1;
      } else if (mod.slide_config.loop) {
        this.state.activeSlideIndex = 0;
      } else if (fromAuto) {
        this.stopAutoSlide();
      }
      this.saveState();
      this.render();
    }

    prevSlide() {
      const mod = this.getCurrentModule();
      if (!mod || !mod.slides.length) return;
      this.state.activeSlideIndex = this.state.activeSlideIndex > 0
        ? this.state.activeSlideIndex - 1
        : mod.slides.length - 1;
      this.autoElapsed = 0;
      this.saveState();
      this.render();
    }

    renderStageControlsOnly() {
      const btn = this.root.querySelector('[data-action="toggle-auto"]');
      if (btn) {
        btn.textContent = this.state.slidePlaying ? '⏸ Pause défilement' : '▶ Défilement auto';
      }
    }

    // Lecture vidéo étudiant (avec hook URL signée CloudFront si backend configuré)
    async playStudentLesson(lesson) {
      this.state.selectedLessonId = lesson.id;
      if (this.options.apiBaseUrl && this.options.supabaseClient) {
        try {
          const { data: { session } } = await this.options.supabaseClient.auth.getSession();
          if (session) {
            const res = await fetch(this.options.apiBaseUrl + '/api/lessons/' + lesson.id + '/video-url', {
              headers: { Authorization: 'Bearer ' + session.access_token }
            });
            if (res.ok) {
              const payload = await res.json();
              if (payload.url) this.state.videoUrls[lesson.id] = payload.url;
            }
          }
        } catch (e) {}
      }
      this.saveState();
      this.render();
    }

    toggleLessonComplete(lessonId) {
      this.state.completedLessons[lessonId] = !this.state.completedLessons[lessonId];
      this.saveState();
      this.render();
    }

    bindGlobalShortcuts() {
      document.addEventListener('keydown', (e) => {
        if (!this.isOpen || this.modalModuleId) return;
        if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
        if (e.key === 'ArrowRight') this.nextSlide(false);
        if (e.key === 'ArrowLeft') this.prevSlide();
        if (e.key === 'Escape' && this.isFullscreen) {
          this.isFullscreen = false;
          this.render();
        }
      });
    }

    // =========================================================================
    // 4. RENDU HTML COMPLET
    // =========================================================================
    render() {
      this.root.setAttribute('data-nsp-theme', this.state.theme || 'light');
      const isModal = !this.options.mountSelector;
      const shellClass = 'nsp-shell' + (isModal ? ' nsp-is-modal' : '') + (!this.isOpen ? ' nsp-hidden' : '');

      const pack = this.getCurrentPack();
      const mod = this.getCurrentModule();

      this.root.innerHTML = `
        <div class="${shellClass}">
          <header class="nsp-topbar">
            <div class="nsp-brand">
              <div class="nsp-brand-badge">NS</div>
              <div>
                <div class="nsp-brand-title">Nanasore — Packs Marque Blanche & Slides Défilants</div>
                <div class="nsp-brand-sub">Clonage par lien • Activation par module • Synchronisation Étudiant</div>
              </div>
            </div>

            <div class="nsp-role-switch" role="tablist">
              <button type="button" class="nsp-role-btn ${this.state.role === 'instructor' ? 'active' : ''}" data-role="instructor">
                🎛️ Studio Formateur
              </button>
              <button type="button" class="nsp-role-btn ${this.state.role === 'student' ? 'active' : ''}" data-role="student">
                🎓 Écran Étudiant (${this.countActiveModules(pack)} actifs)
              </button>
            </div>

            <div class="nsp-topbar-actions">
              <button type="button" class="nsp-theme-toggle" data-action="toggle-theme" title="Changer de thème (Bleu Royal / Studio Sombre)">
                <span class="nsp-theme-knob">${this.state.theme === 'dark' ? '☾' : '☀'}</span>
              </button>
              ${isModal ? '<button type="button" class="nsp-icon-btn" data-action="close-shell" title="Fermer">✕</button>' : ''}
            </div>
          </header>

          <main class="nsp-body">
            ${this.state.role === 'instructor' ? this.renderInstructorView(pack, mod) : this.renderStudentView(pack)}
          </main>
        </div>
        ${this.modalModuleId ? this.renderConfigModal(pack) : ''}
      `;

      this.attachEvents(pack, mod);
    }

    countActiveModules(pack) {
      if (!pack) return 0;
      return pack.modules.filter(m => m.is_active).length;
    }

    renderInstructorView(pack, mod) {
      return `
        <section class="nsp-cloner-card">
          <div class="nsp-cloner-head">
            <div>
              <h2 class="nsp-section-title">1. Cloner un Pack de Formation en collant son lien</h2>
              <p class="nsp-section-desc">
                Collez un lien de partage Nanasore : la structure, les leçons et les slides sont clonés en 1 clic sans dupliquer les vidéos sur S3.
              </p>
            </div>
            <span class="nsp-badge-pill">⚡ Copy-on-Write S3 • 0 Go dupliqué</span>
          </div>

          <div class="nsp-clone-bar">
            <input id="nsp-link-input" class="nsp-input" type="text"
              placeholder="Collez le lien ici : https://nanasore.com/install?code=NANA-MOTION26" />
            <button type="button" class="nsp-btn nsp-btn-primary" data-action="clone-pack">
              📥 Cloner & Installer le Pack
            </button>
          </div>

          <div class="nsp-demo-links">
            <span>Liens de test rapide :</span>
            <button type="button" class="nsp-chip" data-demo-link="https://nanasore.com/install?code=NANA-MOTION26">
              🎬 Pack Montage Vidéo Motion Pro
            </button>
            <button type="button" class="nsp-chip" data-demo-link="https://nanasore.com/install?code=NANA-ECOM26">
              🛍️ Pack E-Commerce Afrique
            </button>
          </div>
        </section>

        ${!pack ? `
          <div class="nsp-panel" style="text-align:center; padding:38px 20px;">
            <div style="font-size:34px; margin-bottom:8px;">📦</div>
            <h3 class="nsp-section-title">Aucun pack cloné pour l’instant</h3>
            <p class="nsp-section-desc">Cliquez sur un lien de test ci-dessus ou collez votre lien de partage pour importer instantanément vos modules.</p>
          </div>
        ` : `
          <div class="nsp-workspace">
            <section class="nsp-panel">
              <div class="nsp-pack-tabs">
                ${this.state.packs.map(p => `
                  <button type="button" class="nsp-pack-tab ${p.id === pack.id ? 'active' : ''}" data-select-pack="${p.id}">
                    ${escapeHtml(p.title)}
                  </button>
                `).join('')}
              </div>

              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <div>
                  <div style="font-size:13.5px; font-weight:800;">2. Modules du pack (Configuration & Activation)</div>
                  <div class="nsp-section-desc">Configurez chaque dossier avant de l’activer pour les étudiants.</div>
                </div>
                <span class="nsp-badge-pill">${pack.price_xof.toLocaleString('fr-FR')} XOF</span>
              </div>

              <div class="nsp-module-list">
                ${pack.modules.map(m => {
                  const statusClass = m.is_active ? 'nsp-status-live' : (m.is_configured ? 'nsp-status-ready' : 'nsp-status-draft');
                  const statusLabel = m.is_active ? '● Actif (Visible étudiants)' : (m.is_configured ? '● Configuré' : '○ À configurer');
                  return `
                    <article class="nsp-module-card ${m.is_active ? 'is-active' : ''}">
                      <div class="nsp-module-top">
                        <div>
                          <h4 class="nsp-module-title">${escapeHtml(m.title)}</h4>
                          <div class="nsp-module-meta">
                            ${m.lessons.length} vidéo(s) • ${m.slides.length} slide(s) • Drip : J+${m.drip_delay_days}
                          </div>
                        </div>
                        <span class="nsp-status ${statusClass}">${statusLabel}</span>
                      </div>
                      <div class="nsp-module-actions">
                        <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" data-config-mod="${m.id}">
                          ⚙️ Configurer
                        </button>
                        <button type="button" class="nsp-btn ${m.is_active ? 'nsp-btn-outline' : 'nsp-btn-success'} nsp-btn-sm" data-toggle-mod="${m.id}">
                          ${m.is_active ? '⏸ Désactiver' : '✓ Activer'}
                        </button>
                        <button type="button" class="nsp-btn nsp-btn-gold nsp-btn-sm" data-present-mod="${m.id}">
                          🎞️ Présenter en Slides
                        </button>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            </section>

            <section class="nsp-panel" style="padding:12px;">
              ${this.renderSlidePresenter(mod, false)}
            </section>
          </div>
        `}
      `;
    }

    renderSlidePresenter(mod, isStudentMode) {
      if (!mod) return '<div class="nsp-section-desc" style="padding:20px;">Sélectionnez un module pour afficher ses slides défilantes.</div>';
      const slides = mod.slides || [];
      const activeIdx = Math.min(this.state.activeSlideIndex, Math.max(0, slides.length - 1));
      const cfg = mod.slide_config || { interval_sec: 8, show_ticker: true, ticker_text: '' };

      return `
        <div class="nsp-stage-shell ${this.isFullscreen ? 'nsp-stage-fullscreen' : ''}">
          <div class="nsp-stage-header">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="nsp-badge-pill">🎞️ SLIDES DÉFILANTES</span>
              <strong style="font-size:13px;">${escapeHtml(mod.title)}</strong>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:11.5px; color:#CBD5E1;">Slide ${slides.length ? activeIdx + 1 : 0} / ${slides.length}</span>
              <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" style="color:#FFF; border-color:rgba(255,255,255,0.22);" data-action="toggle-fullscreen">
                ${this.isFullscreen ? '✕ Quitter plein écran' : '⛶ Plein écran'}
              </button>
            </div>
          </div>

          <div class="nsp-auto-progress">
            <div class="nsp-auto-progress-fill" style="width:${this.state.slidePlaying ? '20%' : '0%'}"></div>
          </div>

          <div class="nsp-stage-viewport" id="nsp-swipe-zone">
            <div class="nsp-slides-track" style="transform: translateX(-${activeIdx * 100}%);">
              ${slides.map((sl, i) => `
                <div class="nsp-slide">
                  <span class="nsp-slide-kicker">${escapeHtml(sl.kicker || ('SLIDE ' + (i + 1)))}</span>
                  <h2 class="nsp-slide-h2">${escapeHtml(sl.title)}</h2>
                  <p class="nsp-slide-body">${escapeHtml(sl.body)}</p>
                  ${(sl.bullets && sl.bullets.length) ? `
                    <ul class="nsp-slide-bullets">
                      ${sl.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
                    </ul>
                  ` : ''}
                </div>
              `).join('')}
            </div>

            ${cfg.show_ticker && cfg.ticker_text ? `
              <div class="nsp-ticker-bar ${this.state.tickerPaused ? 'paused' : ''}">
                <div class="nsp-ticker-track">
                  <span>★ ${escapeHtml(cfg.ticker_text)}</span>
                  <span>★ ${escapeHtml(cfg.ticker_text)}</span>
                </div>
              </div>
            ` : ''}
          </div>

          <div class="nsp-stage-controls">
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" style="color:#FFF; border-color:rgba(255,255,255,0.22);" data-action="prev-slide">◀ Précédente</button>
              <button type="button" class="nsp-btn nsp-btn-gold nsp-btn-sm" data-action="toggle-auto">
                ${this.state.slidePlaying ? '⏸ Pause défilement' : '▶ Défilement auto (' + (cfg.interval_sec || 8) + 's)'}
              </button>
              <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" style="color:#FFF; border-color:rgba(255,255,255,0.22);" data-action="next-slide">Suivante ▶</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" style="color:#FDE68A; border-color:rgba(229,169,76,0.4);" data-action="toggle-ticker">
                ${this.state.tickerPaused ? '▶ Reprendre bandeau' : '⏸ Figer bandeau'}
              </button>
              ${!isStudentMode ? `
                <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" style="color:#FFF; border-color:rgba(255,255,255,0.22);" data-config-mod="${mod.id}">
                  ⚙️ Éditer slides
                </button>
              ` : ''}
            </div>
          </div>

          <div class="nsp-slide-thumbs">
            ${slides.map((sl, i) => `
              <button type="button" class="nsp-thumb ${i === activeIdx ? 'active' : ''}" data-goto-slide="${i}">
                ${i + 1}. ${escapeHtml(sl.title)}
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    renderStudentView(pack) {
      if (!pack) {
        return `
          <div class="nsp-panel" style="text-align:center; padding:42px 20px;">
            <div style="font-size:34px; margin-bottom:8px;">🎓</div>
            <h3 class="nsp-section-title">Espace Étudiant en attente de cours</h3>
            <p class="nsp-section-desc">Passez sur « Studio Formateur », collez un lien de pack et activez au moins un dossier pour le voir apparaître ici instantanément.</p>
          </div>
        `;
      }

      const activeModules = pack.modules.filter(m => m.is_active);
      if (!activeModules.length) {
        return `
          <div class="nsp-panel" style="text-align:center; padding:42px 20px;">
            <div style="font-size:34px; margin-bottom:8px;">🔒</div>
            <h3 class="nsp-section-title">${escapeHtml(pack.title)}</h3>
            <p class="nsp-section-desc">Aucun dossier n’est encore activé par le formateur. Activez un module côté Studio Formateur pour débloquer instantanément les vidéos et slides ici.</p>
          </div>
        `;
      }

      const currentMod = activeModules.find(m => m.id === this.state.selectedModuleId) || activeModules[0];
      const allLessons = activeModules.flatMap(m => m.lessons);
      const currentLesson = currentMod.lessons.find(l => l.id === this.state.selectedLessonId) || currentMod.lessons[0];
      const completedCount = allLessons.filter(l => this.state.completedLessons[l.id]).length;
      const progressPct = allLessons.length ? Math.round((completedCount / allLessons.length) * 100) : 0;
      const signedVideoUrl = currentLesson ? this.state.videoUrls[currentLesson.id] : null;

      return `
        <div class="nsp-student-grid">
          <div style="display:flex; flex-direction:column; gap:16px;">
            <section class="nsp-panel">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                <div>
                  <span class="nsp-badge-pill">🎬 LECTEUR VIDÉO SÉCURISÉ</span>
                  <h3 class="nsp-section-title" style="margin-top:6px;">${currentLesson ? escapeHtml(currentLesson.title) : 'Sélectionnez une leçon'}</h3>
                </div>
                ${currentLesson ? `
                  <button type="button" class="nsp-btn ${this.state.completedLessons[currentLesson.id] ? 'nsp-btn-success' : 'nsp-btn-outline'} nsp-btn-sm" data-complete-lesson="${currentLesson.id}">
                    ${this.state.completedLessons[currentLesson.id] ? '✓ Leçon terminée' : '○ Marquer terminée'}
                  </button>
                ` : ''}
              </div>

              <div class="nsp-video-box">
                <span class="nsp-video-tag">☁️ S3 + CloudFront • ${currentLesson ? escapeHtml(currentLesson.video_key) : ''}</span>
                ${signedVideoUrl ? `
                  <video src="${escapeHtml(signedVideoUrl)}" controls playsinline></video>
                ` : `
                  <div style="font-size:44px; margin-bottom:8px;">▶</div>
                  <div style="font-size:15px; font-weight:800;">${currentLesson ? escapeHtml(currentLesson.title) : ''}</div>
                  <div style="font-size:12px; color:#94A3B8; margin-top:4px;">
                    Durée : ${currentLesson ? escapeHtml(currentLesson.duration) : '--:--'} • Flux prêt à lire (branchez <code>apiBaseUrl</code> pour l’URL signée CloudFront)
                  </div>
                `}
              </div>

              ${currentLesson && currentLesson.pdf ? `
                <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border-radius:10px; background:var(--nsp-surface-2); border:1px solid var(--nsp-border);">
                  <span style="font-size:12.5px; font-weight:700;">📄 Support joint : ${escapeHtml(currentLesson.pdf)}</span>
                  <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" data-download-pdf="${escapeHtml(currentLesson.pdf)}">⬇ Télécharger PDF</button>
                </div>
              ` : ''}
            </section>

            <section class="nsp-panel" style="padding:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 4px 10px 4px;">
                <strong style="font-size:13.5px;">🎞️ Slides de cours défilantes du module</strong>
                <span class="nsp-badge-pill">Synchronisé avec le formateur</span>
              </div>
              ${this.renderSlidePresenter(currentMod, true)}
            </section>
          </div>

          <aside class="nsp-panel">
            <h3 class="nsp-section-title">${escapeHtml(pack.title)}</h3>
            <div class="nsp-section-desc" style="margin-bottom:10px;">Progression globale : <strong>${progressPct}%</strong> (${completedCount}/${allLessons.length} leçons)</div>
            <div style="height:8px; background:var(--nsp-surface-2); border-radius:999px; overflow:hidden; margin-bottom:14px;">
              <div style="height:100%; width:${progressPct}%; background:linear-gradient(90deg, #0F296D, #C88A2E);"></div>
            </div>

            ${pack.modules.map(m => `
              <div style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                  <strong style="font-size:13px;">${m.is_active ? '📂' : '🔒'} ${escapeHtml(m.title)}</strong>
                  ${m.is_active ? '<span class="nsp-status nsp-status-live">Ouvert</span>' : '<span class="nsp-status nsp-status-draft">Bientôt</span>'}
                </div>
                ${m.is_active ? m.lessons.map(les => `
                  <div class="nsp-lesson-row ${currentLesson && currentLesson.id === les.id ? 'active' : ''}" data-student-lesson="${les.id}" data-student-mod="${m.id}">
                    <div style="font-size:12.5px; font-weight:700;">
                      ${this.state.completedLessons[les.id] ? '✅' : '▶'} ${escapeHtml(les.title)}
                    </div>
                    <span style="font-size:11px; color:var(--nsp-text-muted);">${escapeHtml(les.duration)}</span>
                  </div>
                `).join('') : `
                  <div class="nsp-section-desc" style="padding:6px 0;">En attente d’activation par le formateur.</div>
                `}
              </div>
            `).join('')}
          </aside>
        </div>
      `;
    }

    renderConfigModal(pack) {
      if (!pack) return '';
      const mod = pack.modules.find(m => m.id === this.modalModuleId);
      if (!mod) return '';
      const cfg = mod.slide_config;

      return `
        <div class="nsp-modal-backdrop" id="nsp-config-backdrop">
          <div class="nsp-modal-card">
            <div class="nsp-modal-head">
              <div>
                <div style="font-size:15px; font-weight:800;">⚙️ Procédure de configuration du module</div>
                <div class="nsp-section-desc">Complétez les réglages puis activez la diffusion vers l’écran étudiant.</div>
              </div>
              <button type="button" class="nsp-icon-btn" data-action="close-modal">✕</button>
            </div>

            <div class="nsp-stepper">
              <button type="button" class="nsp-step-pill ${this.modalStep === 1 ? 'active' : ''}" data-step="1">1. Identité & Accès</button>
              <button type="button" class="nsp-step-pill ${this.modalStep === 2 ? 'active' : ''}" data-step="2">2. Vidéos S3 & PDF</button>
              <button type="button" class="nsp-step-pill ${this.modalStep === 3 ? 'active' : ''}" data-step="3">3. Slides Défilantes</button>
            </div>

            <div class="nsp-modal-body">
              ${this.modalStep === 1 ? `
                <div class="nsp-field">
                  <label class="nsp-label">Titre du dossier (Marque Blanche personnalisable)</label>
                  <input class="nsp-input" id="cfg-mod-title" value="${escapeHtml(mod.title)}" />
                </div>
                <div class="nsp-grid-2">
                  <div class="nsp-field">
                    <label class="nsp-label">Déblocage progressif / Drip (en jours)</label>
                    <input class="nsp-input" id="cfg-mod-drip" type="number" min="0" value="${mod.drip_delay_days}" />
                  </div>
                  <div class="nsp-field">
                    <label class="nsp-label">Statut actuel</label>
                    <div style="padding:10px 12px; border-radius:10px; background:var(--nsp-surface-2); font-size:12.5px; font-weight:700;">
                      ${mod.is_active ? '🟢 Actif sur l’écran étudiant' : '🟡 En préparation (masqué)'}
                    </div>
                  </div>
                </div>
              ` : ''}

              ${this.modalStep === 2 ? `
                <div class="nsp-section-desc">
                  Les vidéos clonées pointent sur le dossier partagé <code>plr/</code> sans duplication. Vous pouvez remplacer n’importe quelle vidéo par la vôtre (Copy-on-Write).
                </div>
                ${mod.lessons.map((l, i) => `
                  <div class="nsp-module-card">
                    <div class="nsp-field">
                      <label class="nsp-label">Leçon ${i + 1} — Titre</label>
                      <input class="nsp-input" data-les-title="${l.id}" value="${escapeHtml(l.title)}" />
                    </div>
                    <div class="nsp-grid-2" style="margin-top:8px;">
                      <div class="nsp-field">
                        <label class="nsp-label">Clé vidéo S3 / CloudFront</label>
                        <input class="nsp-input" data-les-key="${l.id}" value="${escapeHtml(l.video_key)}" />
                      </div>
                      <div class="nsp-field">
                        <label class="nsp-label">Fichier PDF joint</label>
                        <input class="nsp-input" data-les-pdf="${l.id}" value="${escapeHtml(l.pdf || '')}" />
                      </div>
                    </div>
                  </div>
                `).join('')}
                <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" data-action="add-lesson">+ Ajouter une leçon vidéo</button>
              ` : ''}

              ${this.modalStep === 3 ? `
                <div class="nsp-grid-2">
                  <div class="nsp-field">
                    <label class="nsp-label">Vitesse de défilement auto (secondes)</label>
                    <select class="nsp-select" id="cfg-slide-interval">
                      ${[5, 8, 10, 15, 20, 30].map(sec => `
                        <option value="${sec}" ${Number(cfg.interval_sec) === sec ? 'selected' : ''}>Toutes les ${sec} secondes</option>
                      `).join('')}
                    </select>
                  </div>
                  <div class="nsp-field">
                    <label class="nsp-label">Bandeau défilant (Ticker de cours)</label>
                    <select class="nsp-select" id="cfg-slide-ticker-on">
                      <option value="1" ${cfg.show_ticker ? 'selected' : ''}>Afficher le bandeau défilant</option>
                      <option value="0" ${!cfg.show_ticker ? 'selected' : ''}>Masquer le bandeau</option>
                    </select>
                  </div>
                </div>
                <div class="nsp-field">
                  <label class="nsp-label">Texte du bandeau défilant en bas des slides</label>
                  <input class="nsp-input" id="cfg-slide-ticker-text" value="${escapeHtml(cfg.ticker_text || '')}" />
                </div>

                <div style="font-size:12.5px; font-weight:800; margin-top:4px;">Slides du module (${mod.slides.length})</div>
                ${mod.slides.map((sl, i) => `
                  <div class="nsp-module-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                      <strong style="font-size:12px;">Slide #${i + 1}</strong>
                      ${mod.slides.length > 1 ? `<button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" data-del-slide="${sl.id}">Supprimer</button>` : ''}
                    </div>
                    <div class="nsp-field">
                      <label class="nsp-label">Titre de la slide</label>
                      <input class="nsp-input" data-sl-title="${sl.id}" value="${escapeHtml(sl.title)}" />
                    </div>
                    <div class="nsp-field" style="margin-top:6px;">
                      <label class="nsp-label">Texte principal</label>
                      <textarea class="nsp-textarea" data-sl-body="${sl.id}">${escapeHtml(sl.body)}</textarea>
                    </div>
                  </div>
                `).join('')}
                <button type="button" class="nsp-btn nsp-btn-outline nsp-btn-sm" data-action="add-slide">+ Ajouter une slide au module</button>
              ` : ''}
            </div>

            <div class="nsp-modal-foot">
              <button type="button" class="nsp-btn nsp-btn-outline" data-action="save-only">Enregistrer en brouillon</button>
              <div style="display:flex; gap:8px;">
                ${this.modalStep < 3 ? `
                  <button type="button" class="nsp-btn nsp-btn-primary" data-action="next-step">Étape suivante →</button>
                ` : ''}
                <button type="button" class="nsp-btn nsp-btn-success" data-action="save-activate">
                  ✓ Valider & Activer sur l’écran étudiant
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    syncModalInputsIntoModel(pack) {
      if (!pack || !this.modalModuleId) return;
      const mod = pack.modules.find(m => m.id === this.modalModuleId);
      if (!mod) return;

      const titleEl = this.root.querySelector('#cfg-mod-title');
      if (titleEl) mod.title = titleEl.value.trim() || mod.title;

      const dripEl = this.root.querySelector('#cfg-mod-drip');
      if (dripEl) mod.drip_delay_days = Math.max(0, parseInt(dripEl.value, 10) || 0);

      this.root.querySelectorAll('[data-les-title]').forEach(inp => {
        const les = mod.lessons.find(l => l.id === inp.dataset.lesTitle);
        if (les) les.title = inp.value;
      });
      this.root.querySelectorAll('[data-les-key]').forEach(inp => {
        const les = mod.lessons.find(l => l.id === inp.dataset.lesKey);
        if (les) les.video_key = inp.value;
      });
      this.root.querySelectorAll('[data-les-pdf]').forEach(inp => {
        const les = mod.lessons.find(l => l.id === inp.dataset.lesPdf);
        if (les) les.pdf = inp.value;
      });

      const intEl = this.root.querySelector('#cfg-slide-interval');
      if (intEl) mod.slide_config.interval_sec = parseInt(intEl.value, 10) || 8;
      const tickOn = this.root.querySelector('#cfg-slide-ticker-on');
      if (tickOn) mod.slide_config.show_ticker = tickOn.value === '1';
      const tickTxt = this.root.querySelector('#cfg-slide-ticker-text');
      if (tickTxt) mod.slide_config.ticker_text = tickTxt.value;

      this.root.querySelectorAll('[data-sl-title]').forEach(inp => {
        const sl = mod.slides.find(s => s.id === inp.dataset.slTitle);
        if (sl) sl.title = inp.value;
      });
      this.root.querySelectorAll('[data-sl-body]').forEach(inp => {
        const sl = mod.slides.find(s => s.id === inp.dataset.slBody);
        if (sl) sl.body = inp.value;
      });
    }

    attachEvents(pack, mod) {
      this.root.querySelectorAll('[data-role]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.state.role = btn.dataset.role;
          this.saveState();
          this.render();
        });
      });

      const themeBtn = this.root.querySelector('[data-action="toggle-theme"]');
      if (themeBtn) {
        themeBtn.addEventListener('click', () => {
          this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
          this.saveState();
          this.render();
        });
      }

      const closeShell = this.root.querySelector('[data-action="close-shell"]');
      if (closeShell) closeShell.addEventListener('click', () => this.close());

      const cloneBtn = this.root.querySelector('[data-action="clone-pack"]');
      const linkInp = this.root.querySelector('#nsp-link-input');
      if (cloneBtn && linkInp) {
        cloneBtn.addEventListener('click', () => this.clonePackFromLink(linkInp.value));
        linkInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') this.clonePackFromLink(linkInp.value);
        });
      }

      this.root.querySelectorAll('[data-demo-link]').forEach(chip => {
        chip.addEventListener('click', () => {
          if (linkInp) linkInp.value = chip.dataset.demoLink;
          this.clonePackFromLink(chip.dataset.demoLink);
        });
      });

      this.root.querySelectorAll('[data-select-pack]').forEach(tab => {
        tab.addEventListener('click', () => {
          this.state.selectedPackId = tab.dataset.selectPack;
          const p = this.getCurrentPack();
          this.state.selectedModuleId = p && p.modules[0] ? p.modules[0].id : null;
          this.state.activeSlideIndex = 0;
          this.stopAutoSlide();
          this.saveState();
          this.render();
        });
      });

      this.root.querySelectorAll('[data-config-mod]').forEach(btn => {
        btn.addEventListener('click', () => this.openModuleConfig(btn.dataset.configMod));
      });

      this.root.querySelectorAll('[data-toggle-mod]').forEach(btn => {
        btn.addEventListener('click', () => this.toggleModuleActivation(btn.dataset.toggleMod));
      });

      this.root.querySelectorAll('[data-present-mod]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.state.selectedModuleId = btn.dataset.presentMod;
          this.state.activeSlideIndex = 0;
          this.stopAutoSlide();
          this.saveState();
          this.render();
          this.showToast('Module chargé dans le présentateur de slides.');
        });
      });

      const prevBtn = this.root.querySelector('[data-action="prev-slide"]');
      if (prevBtn) prevBtn.addEventListener('click', () => this.prevSlide());

      const nextBtn = this.root.querySelector('[data-action="next-slide"]');
      if (nextBtn) nextBtn.addEventListener('click', () => this.nextSlide(false));

      const autoBtn = this.root.querySelector('[data-action="toggle-auto"]');
      if (autoBtn) autoBtn.addEventListener('click', () => this.toggleAutoSlide());

      const tickBtn = this.root.querySelector('[data-action="toggle-ticker"]');
      if (tickBtn) {
        tickBtn.addEventListener('click', () => {
          this.state.tickerPaused = !this.state.tickerPaused;
          this.render();
        });
      }

      const fsBtn = this.root.querySelector('[data-action="toggle-fullscreen"]');
      if (fsBtn) {
        fsBtn.addEventListener('click', () => {
          this.isFullscreen = !this.isFullscreen;
          this.render();
        });
      }

      this.root.querySelectorAll('[data-goto-slide]').forEach(t => {
        t.addEventListener('click', () => this.goToSlide(parseInt(t.dataset.gotoSlide, 10)));
      });

      // Swipe tactile mobile sur les slides
      const swipeZone = this.root.querySelector('#nsp-swipe-zone');
      if (swipeZone) {
        let startX = 0;
        swipeZone.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
        swipeZone.addEventListener('touchend', (e) => {
          const dx = e.changedTouches[0].clientX - startX;
          if (Math.abs(dx) > 45) {
            if (dx < 0) this.nextSlide(false);
            else this.prevSlide();
          }
        }, { passive: true });
      }

      // Événements écran étudiant
      this.root.querySelectorAll('[data-student-lesson]').forEach(row => {
        row.addEventListener('click', () => {
          if (!pack) return;
          const m = pack.modules.find(x => x.id === row.dataset.studentMod);
          if (!m) return;
          const les = m.lessons.find(l => l.id === row.dataset.studentLesson);
          this.state.selectedModuleId = m.id;
          if (les) this.playStudentLesson(les);
        });
      });

      this.root.querySelectorAll('[data-complete-lesson]').forEach(btn => {
        btn.addEventListener('click', () => this.toggleLessonComplete(btn.dataset.completeLesson));
      });

      this.root.querySelectorAll('[data-download-pdf]').forEach(btn => {
        btn.addEventListener('click', () => this.showToast('Téléchargement de ' + btn.dataset.downloadPdf + ' lancé.'));
      });

      // Événements modale de configuration
      if (this.modalModuleId && pack) {
        const closeModal = this.root.querySelector('[data-action="close-modal"]');
        if (closeModal) closeModal.addEventListener('click', () => this.closeModuleConfig());

        this.root.querySelectorAll('[data-step]').forEach(s => {
          s.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            this.modalStep = parseInt(s.dataset.step, 10);
            this.render();
          });
        });

        const nextStep = this.root.querySelector('[data-action="next-step"]');
        if (nextStep) {
          nextStep.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            this.modalStep = Math.min(3, this.modalStep + 1);
            this.render();
          });
        }

        const addLesson = this.root.querySelector('[data-action="add-lesson"]');
        if (addLesson) {
          addLesson.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            const m = pack.modules.find(x => x.id === this.modalModuleId);
            if (m) {
              m.lessons.push({
                id: 'les-' + Date.now(),
                title: (m.lessons.length + 1) + '. Nouvelle vidéo de cours',
                duration: '08:00',
                video_provider: 's3_cloudfront',
                video_key: 'tenants/' + this.options.tenantId + '/lecon-' + (m.lessons.length + 1) + '.mp4',
                is_free_preview: false,
                pdf: ''
              });
              this.render();
            }
          });
        }

        const addSlide = this.root.querySelector('[data-action="add-slide"]');
        if (addSlide) {
          addSlide.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            const m = pack.modules.find(x => x.id === this.modalModuleId);
            if (m) {
              m.slides.push({
                id: 'sl-' + Date.now(),
                kicker: 'SLIDE ' + (m.slides.length + 1),
                title: 'Nouveau point clé du cours',
                body: 'Ajoutez ici l’explication claire à présenter aux étudiants.',
                bullets: ['Point essentiel 1', 'Point essentiel 2']
              });
              this.render();
            }
          });
        }

        this.root.querySelectorAll('[data-del-slide]').forEach(btn => {
          btn.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            const m = pack.modules.find(x => x.id === this.modalModuleId);
            if (m && m.slides.length > 1) {
              m.slides = m.slides.filter(s => s.id !== btn.dataset.delSlide);
              this.render();
            }
          });
        });

        const saveOnly = this.root.querySelector('[data-action="save-only"]');
        if (saveOnly) {
          saveOnly.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            this.saveAndActivateModule(false);
          });
        }

        const saveActivate = this.root.querySelector('[data-action="save-activate"]');
        if (saveActivate) {
          saveActivate.addEventListener('click', () => {
            this.syncModalInputsIntoModel(pack);
            this.saveAndActivateModule(true);
          });
        }
      }
    }

    setTheme(theme) {
      const next = theme === 'dark' ? 'dark' : 'light';
      this.state.theme = next;
      this.saveState();
      if (this.root) this.root.setAttribute('data-nsp-theme', next);
      if (this.isOpen) this.render();
    }

    setRole(role) {
      const next = role === 'student' ? 'student' : 'instructor';
      this.state.role = next;
      this.saveState();
      if (this.isOpen) this.render();
    }

    destroy() {
      this.stopAutoSlide();
      clearTimeout(this.toastTimer);
      if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      if (this.launcher && this.launcher.parentNode) this.launcher.parentNode.removeChild(this.launcher);
    }
  }

  global.NanasorePackSlides = {
    instance: null,
    init: function (options) {
      if (this.instance) {
        this.instance.destroy();
        this.instance = null;
      }
      this.instance = new NanasorePackSlidesApp(options);
      return this.instance;
    },
    open: function () {
      if (!this.instance) this.init({});
      this.instance.open();
    },
    close: function () {
      if (this.instance) this.instance.close();
    },
    setTheme: function (theme) {
      if (this.instance) this.instance.setTheme(theme);
    },
    setRole: function (role) {
      if (this.instance) this.instance.setRole(role);
    },
    destroy: function () {
      if (this.instance) {
        this.instance.destroy();
        this.instance = null;
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
