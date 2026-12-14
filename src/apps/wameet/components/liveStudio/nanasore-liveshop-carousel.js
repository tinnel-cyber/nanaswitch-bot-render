/* ============================================================================
   NANASORE LIVE SHOPPING — CARROUSEL PLEIN ÉCRAN (IMAGES + VIDÉOS + ZOOM)
   Version Production :
   - Zéro mock (aucun faux produit SVG ni faux numéro WhatsApp)
   - Synchronisation Supabase multi-tenant (public.live_shopping_carousels)
   - Supabase Realtime (Hôte -> Spectateurs en temps réel)
   - Upload médias persistant (Supabase Storage / AWS S3 via callback)
   - Import 1-clic des vrais produits de la boutique
   - Commande 1-clic Mobile Money câblée Backend (/api/payments/trigger) & Supabase
   - Double thème synchronisé (Bleu Royal Blanc Cassé Clair / Studio Sombre)
   ============================================================================ */

(function (global) {
  'use strict';

  function getStorageKey(tenantId, sessionId) {
    return `nanasore_liveshop_carousel_v2_${tenantId || 'default'}_${sessionId || 'default'}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanPhone(phone) {
    return String(phone || '').replace(/[^0-9]/g, '');
  }

  function formatXof(val) {
    const n = Number(val) || 0;
    return n.toLocaleString('fr-FR') + ' XOF';
  }

  class NanasoreLiveShopCarousel {
    constructor(options) {
      this.options = Object.assign({
        mountSelector: null,
        showLauncher: false,
        theme: 'light',            // 'light' (Bleu Royal Blanc Cassé) ou 'dark' (Studio Sombre)
        role: 'spectator',         // 'host' | 'spectator'
        tenantId: '',
        sessionId: 'default',
        supabaseClient: null,
        defaultWhatsapp: '',
        shopName: 'Boutique Nanasore Live',
        catalogProducts: [],       // Vrais produits de la boutique (session.products)
        onUploadMedia: null,       // async (file, type) => string (URL HTTPS persistante)
        onOrderConfirmed: null,    // async (payload) => { ok, orderId, status, message }
        onStateChange: null        // (summary: { count, isActive }) => void
      }, options || {});

      this.storageKey = getStorageKey(this.options.tenantId, this.options.sessionId);
      this.state = this.loadLocalState();
      this.isConfigOpen = !!this.options.mountSelector && this.options.role === 'host';
      this.isViewerOpen = false;
      this.currentIndex = 0;
      this.autoPlay = true;
      this.autoTimer = null;
      this.autoElapsed = 0;
      this.videoMuted = true;
      this.checkoutItem = null;
      this.checkoutOperator = 'Orange Money';
      this.checkoutBusy = false;
      this.uploadingMedia = false;
      this.syncStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
      this.toastTimer = null;
      this.realtimeChannel = null;
      this._boundKeyHandler = null;
      this._boundMouseUpHandler = null;

      // État Zoom & Pan (uniquement pour les slides Image)
      this.zoom = { scale: 1, tx: 0, ty: 0 };
      this.gesture = {
        dragging: false,
        panning: false,
        pinching: false,
        startX: 0,
        startY: 0,
        startTx: 0,
        startTy: 0,
        deltaX: 0,
        pinchStartDist: 0,
        pinchStartScale: 1,
        lastTapTime: 0
      };

      this.initDOM();
      this.bindGlobalKeys();
      this.render();
      this.loadFromSupabase();
      this.subscribeRealtime();
    }

    isHost() {
      return this.options.role === 'host';
    }

    notifyStateChange() {
      if (typeof this.options.onStateChange === 'function') {
        try {
          this.options.onStateChange({
            count: Array.isArray(this.state.items) ? this.state.items.length : 0,
            isActive: Boolean(this.state.isLiveBroadcast)
          });
        } catch (e) {}
      }
    }

    loadLocalState() {
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.items)) {
            return {
              theme: this.options.theme || parsed.theme || 'light',
              intervalSec: Number(parsed.intervalSec) || 7,
              defaultWhatsapp: cleanPhone(parsed.defaultWhatsapp || this.options.defaultWhatsapp || ''),
              isLiveBroadcast: parsed.isLiveBroadcast !== false,
              items: parsed.items.filter(it => it && it.src && !String(it.src).startsWith('blob:'))
            };
          }
        }
      } catch (e) {}
      return {
        theme: this.options.theme || 'light',
        intervalSec: 7,
        defaultWhatsapp: cleanPhone(this.options.defaultWhatsapp || ''),
        isLiveBroadcast: true,
        items: []
      };
    }

    saveLocalState() {
      try {
        const serializable = {
          theme: this.state.theme,
          intervalSec: this.state.intervalSec,
          defaultWhatsapp: cleanPhone(this.state.defaultWhatsapp || ''),
          isLiveBroadcast: Boolean(this.state.isLiveBroadcast),
          items: (this.state.items || []).filter(it => it && it.src && !String(it.src).startsWith('blob:'))
        };
        localStorage.setItem(this.storageKey, JSON.stringify(serializable));
      } catch (e) {}
      this.notifyStateChange();
    }

    async loadFromSupabase() {
      const sb = this.options.supabaseClient;
      const tenantId = String(this.options.tenantId || '').trim();
      const sessionId = String(this.options.sessionId || 'default').trim();
      if (!sb || !tenantId) {
        this.notifyStateChange();
        return;
      }

      try {
        this.syncStatus = 'syncing';
        const { data, error } = await sb
          .from('live_shopping_carousels')
          .select('interval_sec, default_whatsapp, is_active, items')
          .eq('tenant_id', tenantId)
          .eq('session_id', sessionId)
          .maybeSingle();

        if (error) {
          console.warn('[LiveShopCarousel] Lecture Supabase:', error.message);
          this.syncStatus = 'offline';
          this.notifyStateChange();
          return;
        }

        if (data) {
          this.applyRemoteRow(data);
        }
        this.syncStatus = 'synced';
        this.render();
      } catch (err) {
        console.warn('[LiveShopCarousel] Exception lecture Supabase:', err);
        this.syncStatus = 'offline';
      }
      this.notifyStateChange();
    }

    applyRemoteRow(row) {
      if (!row) return;
      const remoteItems = Array.isArray(row.items) ? row.items : [];
      this.state.intervalSec = Number(row.interval_sec) || this.state.intervalSec || 7;
      if (row.default_whatsapp) {
        this.state.defaultWhatsapp = cleanPhone(row.default_whatsapp);
      }
      this.state.isLiveBroadcast = row.is_active !== false;
      this.state.items = remoteItems.filter(it => it && it.src && !String(it.src).startsWith('blob:'));
      if (this.currentIndex >= this.state.items.length) {
        this.currentIndex = Math.max(0, this.state.items.length - 1);
      }
      this.saveLocalState();
    }

    async saveToSupabase() {
      this.saveLocalState();
      if (!this.isHost()) return;
      const sb = this.options.supabaseClient;
      const tenantId = String(this.options.tenantId || '').trim();
      const sessionId = String(this.options.sessionId || 'default').trim();
      if (!sb || !tenantId) return;

      const persistableItems = (this.state.items || []).filter(
        it => it && it.src && !String(it.src).startsWith('blob:')
      );

      this.syncStatus = 'syncing';
      if (this.isConfigOpen) this.render();

      try {
        const { error } = await sb
          .from('live_shopping_carousels')
          .upsert(
            {
              tenant_id: tenantId,
              session_id: sessionId,
              title: `Carrousel Live — ${this.options.shopName || 'Boutique'}`,
              interval_sec: Math.max(3, Number(this.state.intervalSec) || 7),
              default_whatsapp: cleanPhone(this.state.defaultWhatsapp || this.options.defaultWhatsapp || ''),
              is_active: Boolean(this.state.isLiveBroadcast),
              items: persistableItems
            },
            { onConflict: 'tenant_id,session_id' }
          );

        if (error) {
          console.warn('[LiveShopCarousel] Sauvegarde Supabase refusée:', error.message);
          this.syncStatus = 'error';
          this.toast('Sauvegarde locale OK (vérifiez la migration SQL Supabase pour la synchro cloud).');
        } else {
          this.syncStatus = 'synced';
        }
      } catch (err) {
        console.warn('[LiveShopCarousel] Exception sauvegarde Supabase:', err);
        this.syncStatus = 'offline';
      }
      if (this.isConfigOpen) this.render();
    }

    subscribeRealtime() {
      const sb = this.options.supabaseClient;
      const tenantId = String(this.options.tenantId || '').trim();
      const sessionId = String(this.options.sessionId || 'default').trim();
      if (!sb || !tenantId || typeof sb.channel !== 'function') return;

      this.unsubscribeRealtime();
      try {
        this.realtimeChannel = sb
          .channel(`liveshop-carousel-${tenantId}-${sessionId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'live_shopping_carousels',
              filter: `tenant_id=eq.${tenantId}`
            },
            (payload) => {
              const row = payload && payload.new;
              if (!row) return;
              if (String(row.session_id || 'default') !== sessionId) return;
              this.applyRemoteRow(row);
              this.syncStatus = 'synced';
              if (this.isViewerOpen || this.isConfigOpen) {
                this.render();
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.warn('[LiveShopCarousel] Realtime indisponible:', err);
      }
    }

    unsubscribeRealtime() {
      if (this.realtimeChannel && this.options.supabaseClient) {
        try {
          this.options.supabaseClient.removeChannel(this.realtimeChannel);
        } catch (e) {}
      }
      this.realtimeChannel = null;
    }

    toast(msg) {
      let el = document.getElementById('nsls-toast-el');
      if (!el) {
        el = document.createElement('div');
        el.id = 'nsls-toast-el';
        el.className = 'nsls-toast';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3400);
    }

    initDOM() {
      this.root = document.createElement('div');
      this.root.className = 'nsls-root';
      this.root.setAttribute('data-nsls-theme', this.state.theme || 'light');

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
        this.launcher.className = 'nsls-launcher';
        this.launcher.type = 'button';
        this.launcher.innerHTML = '<span>🛍️</span><span>Carrousel Live Shop</span>';
        this.launcher.addEventListener('click', () => {
          if (this.isHost()) this.openConfigurator();
          else this.openSpectatorFullscreen(0);
        });
        document.body.appendChild(this.launcher);
      }
    }

    setTheme(theme) {
      const normalized = theme === 'dark' ? 'dark' : 'light';
      this.options.theme = normalized;
      this.state.theme = normalized;
      if (this.root) this.root.setAttribute('data-nsls-theme', normalized);
      if (this.isConfigOpen || this.isViewerOpen) this.render();
    }

    setRole(role) {
      const normalized = role === 'host' ? 'host' : 'spectator';
      this.options.role = normalized;
      if (normalized !== 'host' && this.isConfigOpen) {
        this.isConfigOpen = false;
        this.render();
      }
    }

    setCatalogProducts(products) {
      this.options.catalogProducts = Array.isArray(products) ? products : [];
    }

    openConfigurator() {
      if (!this.isHost()) {
        this.openSpectatorFullscreen(0);
        return;
      }
      this.isConfigOpen = true;
      this.render();
    }

    closeConfigurator() {
      this.isConfigOpen = false;
      this.render();
    }

    openSpectatorFullscreen(startIdx) {
      if (!this.state.items.length) {
        this.toast(
          this.isHost()
            ? 'Ajoutez au moins une image ou vidéo dans le carrousel.'
            : 'Aucun produit n’est encore diffusé dans le carrousel Live.'
        );
        return;
      }
      this.currentIndex = Math.max(0, Math.min(startIdx || 0, this.state.items.length - 1));
      this.resetZoom(false);
      this.isViewerOpen = true;
      this.render();
      this.syncActiveVideoPlayback();
      if (this.autoPlay) this.startAutoPlay();
    }

    closeSpectatorFullscreen() {
      this.stopAutoPlay();
      this.pauseAllVideos();
      this.isViewerOpen = false;
      this.checkoutItem = null;
      this.render();
    }

    closeAll() {
      this.closeSpectatorFullscreen();
      this.closeConfigurator();
    }

    destroy() {
      this.stopAutoPlay();
      this.pauseAllVideos();
      this.unsubscribeRealtime();
      if (this._boundKeyHandler) {
        document.removeEventListener('keydown', this._boundKeyHandler);
        this._boundKeyHandler = null;
      }
      if (this._boundMouseUpHandler) {
        window.removeEventListener('mouseup', this._boundMouseUpHandler);
        this._boundMouseUpHandler = null;
      }
      if (this.launcher && this.launcher.parentNode) {
        this.launcher.parentNode.removeChild(this.launcher);
      }
      if (this.root && this.root.parentNode) {
        this.root.parentNode.removeChild(this.root);
      }
    }

    // =========================================================================
    // GESTION DES MÉDIAS DU CARROUSEL (IMAGES & VIDÉOS)
    // =========================================================================
    addItem(item) {
      if (!this.isHost()) return;
      this.state.items.push(Object.assign({
        id: 'item-' + Date.now(),
        type: 'image',
        src: '',
        title: 'Produit Live Shopping',
        price: 0,
        oldPrice: 0,
        whatsapp: cleanPhone(this.state.defaultWhatsapp || this.options.defaultWhatsapp || ''),
        note: ''
      }, item));
      this.saveToSupabase();
      this.render();
      this.toast('Média ajouté et synchronisé pour les spectateurs.');
    }

    importFromStoreCatalog() {
      if (!this.isHost()) return;
      const catalog = Array.isArray(this.options.catalogProducts) ? this.options.catalogProducts : [];
      if (!catalog.length) {
        this.toast('Aucun produit trouvé dans le catalogue de cette boutique.');
        return;
      }
      const existingIds = new Set(this.state.items.map(it => String(it.productId || it.id)));
      let added = 0;
      const defaultWa = cleanPhone(this.state.defaultWhatsapp || this.options.defaultWhatsapp || '');
      catalog.forEach((p) => {
        const src = p.imageUrl || p.image || p.videoUrl || '';
        if (!src || existingIds.has(String(p.id))) return;
        const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(src);
        this.state.items.push({
          id: 'prod-' + String(p.id),
          productId: String(p.id),
          linkedFunnelId: p.linkedFunnelId || '',
          type: isVideo ? 'video' : 'image',
          src,
          title: p.name || p.title || 'Produit Boutique',
          price: Number(p.price) || 0,
          oldPrice: Number(p.oldPrice || p.compareAtPrice) || 0,
          whatsapp: defaultWa,
          note: p.description || ''
        });
        added++;
      });
      if (added > 0) {
        this.saveToSupabase();
        this.render();
        this.toast(`${added} produit(s) importé(s) depuis votre boutique et synchronisé(s).`);
      } else {
        this.toast('Tous les produits avec image de votre boutique sont déjà dans le carrousel.');
      }
    }

    removeItem(id) {
      if (!this.isHost()) return;
      this.state.items = this.state.items.filter(it => it.id !== id);
      if (this.currentIndex >= this.state.items.length) {
        this.currentIndex = Math.max(0, this.state.items.length - 1);
      }
      this.saveToSupabase();
      this.render();
    }

    moveItem(idx, delta) {
      if (!this.isHost()) return;
      const target = idx + delta;
      if (target < 0 || target >= this.state.items.length) return;
      const arr = this.state.items;
      const tmp = arr[idx];
      arr[idx] = arr[target];
      arr[target] = tmp;
      this.saveToSupabase();
      this.render();
    }

    // =========================================================================
    // NAVIGATION CARROUSEL PLEIN ÉCRAN & AUTO-PLAY
    // =========================================================================
    goTo(index) {
      if (!this.state.items.length) return;
      const len = this.state.items.length;
      this.currentIndex = ((index % len) + len) % len;
      this.autoElapsed = 0;
      this.resetZoom(false);
      this.render();
      this.syncActiveVideoPlayback();
    }

    nextSlide() {
      this.goTo(this.currentIndex + 1);
    }

    prevSlide() {
      this.goTo(this.currentIndex - 1);
    }

    startAutoPlay() {
      this.stopAutoPlay();
      if (!this.isViewerOpen || this.state.items.length <= 1) return;
      this.autoPlay = true;
      const intervalMs = Math.max(3, Number(this.state.intervalSec || 7)) * 1000;

      this.autoTimer = setInterval(() => {
        if (this.zoom.scale > 1.02 || this.checkoutItem || this.gesture.dragging) return;
        const activeItem = this.state.items[this.currentIndex];
        if (activeItem && activeItem.type === 'video') {
          const vid = this.root.querySelector(`.nsls-slide[data-idx="${this.currentIndex}"] video`);
          if (vid && !vid.paused && !vid.ended && vid.duration && isFinite(vid.duration)) {
            const pct = Math.min(100, (vid.currentTime / vid.duration) * 100);
            this.updateActiveSegFill(pct);
            return;
          }
        }
        this.autoElapsed += 120;
        const pct = Math.min(100, (this.autoElapsed / intervalMs) * 100);
        this.updateActiveSegFill(pct);
        if (this.autoElapsed >= intervalMs) {
          this.autoElapsed = 0;
          this.nextSlide();
        }
      }, 120);
    }

    stopAutoPlay() {
      if (this.autoTimer) {
        clearInterval(this.autoTimer);
        this.autoTimer = null;
      }
    }

    toggleAutoPlay() {
      if (this.autoTimer) {
        this.autoPlay = false;
        this.stopAutoPlay();
      } else {
        this.autoPlay = true;
        this.startAutoPlay();
      }
      this.render();
    }

    updateActiveSegFill(pct) {
      const fill = this.root.querySelector(`.nsls-seg[data-seg="${this.currentIndex}"] .nsls-seg-fill`);
      if (fill) fill.style.width = pct + '%';
    }

    pauseAllVideos() {
      if (!this.root) return;
      this.root.querySelectorAll('.nsls-slide-video').forEach(v => {
        try { v.pause(); } catch (e) {}
      });
    }

    syncActiveVideoPlayback() {
      this.pauseAllVideos();
      const activeItem = this.state.items[this.currentIndex];
      if (!activeItem || activeItem.type !== 'video') return;
      const vid = this.root.querySelector(`.nsls-slide[data-idx="${this.currentIndex}"] video`);
      if (vid) {
        vid.muted = this.videoMuted;
        vid.currentTime = 0;
        const p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        vid.onended = () => {
          if (this.autoPlay && this.isViewerOpen) this.nextSlide();
        };
      }
    }

    // =========================================================================
    // MOTEUR DE ZOOM INTERACTIF SUR LES IMAGES (PINCH + DOUBLE-TAP + PAN + +/-)
    // =========================================================================
    applyZoomTransform(isPanning) {
      const img = this.root.querySelector(`.nsls-slide[data-idx="${this.currentIndex}"] .nsls-zoom-img`);
      const wrap = this.root.querySelector(`.nsls-slide[data-idx="${this.currentIndex}"] .nsls-zoom-wrap`);
      const lvl = this.root.querySelector('.nsls-zoom-level');
      if (!img) return;

      const maxOffset = Math.max(0, (this.zoom.scale - 1) * 220);
      this.zoom.tx = Math.max(-maxOffset, Math.min(maxOffset, this.zoom.tx));
      this.zoom.ty = Math.max(-maxOffset, Math.min(maxOffset, this.zoom.ty));

      img.classList.toggle('panning', !!isPanning);
      img.style.transform = `translate3d(${this.zoom.tx}px, ${this.zoom.ty}px, 0) scale(${this.zoom.scale})`;
      if (wrap) wrap.classList.toggle('is-zoomed', this.zoom.scale > 1.02);
      if (lvl) lvl.textContent = Math.round(this.zoom.scale * 100) + '%';
    }

    setZoomScale(newScale) {
      const clamped = Math.max(1, Math.min(4, Number(newScale) || 1));
      this.zoom.scale = clamped;
      if (clamped <= 1.01) {
        this.zoom.scale = 1;
        this.zoom.tx = 0;
        this.zoom.ty = 0;
      }
      this.applyZoomTransform(false);
    }

    resetZoom(applyDom) {
      this.zoom = { scale: 1, tx: 0, ty: 0 };
      if (applyDom !== false) this.applyZoomTransform(false);
    }

    cycleDoubleTapZoom() {
      if (this.zoom.scale < 1.8) this.setZoomScale(2.2);
      else if (this.zoom.scale < 3) this.setZoomScale(3.4);
      else this.resetZoom(true);
    }

    // =========================================================================
    // LIEN WHATSAPP & COMMANDE MOBILE MONEY 1-CLIC (BACKEND + SUPABASE)
    // =========================================================================
    buildWhatsappUrl(item) {
      const phone = cleanPhone(item.whatsapp || this.state.defaultWhatsapp || this.options.defaultWhatsapp || '');
      const text = `Bonjour ${this.options.shopName}, je souhaite commander depuis votre Live Shopping :\n• Produit : ${item.title}\n• Prix : ${formatXof(item.price)}\nMerci de me confirmer la disponibilité et la livraison.`;
      return phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
    }

    openCheckout(item) {
      this.checkoutItem = item;
      this.checkoutBusy = false;
      this.render();
    }

    async confirmOrder(phoneInput, qtyInput) {
      const item = this.checkoutItem;
      if (!item || this.checkoutBusy) return;
      const cleanedCustomerPhone = cleanPhone(phoneInput);
      if (cleanedCustomerPhone.length < 8) {
        this.toast('Veuillez saisir un numéro Mobile Money valide (min. 8 chiffres).');
        return;
      }
      const qty = Math.max(1, parseInt(qtyInput, 10) || 1);
      const total = qty * (Number(item.price) || 0);
      const payload = {
        itemId: item.id,
        productId: item.productId || item.id,
        linkedFunnelId: item.linkedFunnelId || '',
        title: item.title,
        unitPrice: Number(item.price) || 0,
        qty,
        totalXof: total,
        operator: this.checkoutOperator,
        customerPhone: cleanedCustomerPhone,
        merchantWhatsapp: cleanPhone(item.whatsapp || this.state.defaultWhatsapp || this.options.defaultWhatsapp || '')
      };

      this.checkoutBusy = true;
      this.render();

      try {
        let res = null;
        if (typeof this.options.onOrderConfirmed === 'function') {
          res = await this.options.onOrderConfirmed(payload);
        }
        if (global.NANASORE_LIVESHOP_HOOKS && typeof global.NANASORE_LIVESHOP_HOOKS.onOrder === 'function') {
          await global.NANASORE_LIVESHOP_HOOKS.onOrder(payload);
        }
        this.checkoutBusy = false;
        this.checkoutItem = null;
        this.render();
        this.toast(
          (res && res.message) ||
            `Commande enregistrée (${this.checkoutOperator}) : ${formatXof(total)}.`
        );
      } catch (err) {
        this.checkoutBusy = false;
        this.render();
        this.toast((err && err.message) || 'Erreur lors de la validation de la commande.');
      }
    }

    bindGlobalKeys() {
      this._boundKeyHandler = (e) => {
        if (!this.isViewerOpen) return;
        if (e.key === 'ArrowRight') this.nextSlide();
        if (e.key === 'ArrowLeft') this.prevSlide();
        if (e.key === 'Escape') {
          if (this.checkoutItem) { this.checkoutItem = null; this.render(); }
          else this.closeSpectatorFullscreen();
        }
        if (e.key === '+' || e.key === '=') this.setZoomScale(this.zoom.scale + 0.5);
        if (e.key === '-') this.setZoomScale(this.zoom.scale - 0.5);
      };
      document.addEventListener('keydown', this._boundKeyHandler);
    }

    // =========================================================================
    // RENDU INTERFACE CONFIGURATEUR (HÔTE) + SPECTATEUR PLEIN ÉCRAN
    // =========================================================================
    render() {
      if (!this.root) return;
      this.root.setAttribute('data-nsls-theme', this.state.theme || 'light');
      const isModal = !this.options.mountSelector;
      const showConfig = this.isHost() && this.isConfigOpen;
      const shellCls = 'nsls-shell' + (isModal ? ' nsls-is-modal' : '') + (!showConfig ? ' nsls-hidden' : '');

      const syncBadge =
        this.syncStatus === 'syncing'
          ? '⏳ Synchro Supabase...'
          : this.syncStatus === 'synced'
          ? '☁️ Synchronisé Supabase'
          : this.syncStatus === 'error'
          ? '⚠️ Synchro locale'
          : '☁️ Prêt';

      const catalogCount = Array.isArray(this.options.catalogProducts) ? this.options.catalogProducts.length : 0;

      this.root.innerHTML = `
        <div class="${shellCls}">
          <header class="nsls-topbar">
            <div class="nsls-brand">
              <div class="nsls-brand-icon">🛍️</div>
              <div>
                <div class="nsls-title">Live Shopping — Carrousel Plein Écran (Images &amp; Vidéos)</div>
                <div class="nsls-sub">${syncBadge} • Zoom spectateur • Boutons Acheter &amp; WhatsApp</div>
              </div>
            </div>
            <div class="nsls-actions-row">
              <button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-action="toggle-broadcast">
                ${this.state.isLiveBroadcast ? '🟢 Diffusé aux spectateurs' : '⚪ Masqué (Brouillon)'}
              </button>
              <button type="button" class="nsls-btn nsls-btn-gold" data-action="launch-viewer">
                ⛶ Plein Écran (${this.state.items.length})
              </button>
              <button type="button" class="nsls-theme-switch" data-action="toggle-theme" title="Changer de thème">
                <span class="nsls-theme-knob">${this.state.theme === 'dark' ? '☾' : '☀'}</span>
              </button>
              ${isModal ? '<button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-action="close-config">✕ Fermer</button>' : ''}
            </div>
          </header>

          <main class="nsls-body">
            <!-- Colonne 1 : Formulaire d'ajout Image / Vidéo -->
            <section class="nsls-card">
              <h3 class="nsls-card-title">1. Ajouter une Image ou une Vidéo produit</h3>
              <p class="nsls-card-desc">Téléversez depuis votre appareil (stockage cloud Nanasore) ou collez un lien direct S3 / CloudFront / R2.</p>

              <div class="nsls-grid-2">
                <div class="nsls-field">
                  <label class="nsls-label">Type de média</label>
                  <select class="nsls-select" id="nsls-new-type">
                    <option value="image">🖼️ Image (avec Zoom spectateur)</option>
                    <option value="video">🎬 Vidéo produit (MP4 / WebM)</option>
                  </select>
                </div>
                <div class="nsls-field">
                  <label class="nsls-label">Défilement auto (secondes)</label>
                  <select class="nsls-select" id="nsls-interval">
                    ${[4, 6, 7, 10, 15].map(s => `<option value="${s}" ${Number(this.state.intervalSec) === s ? 'selected' : ''}>${s} sec / média</option>`).join('')}
                  </select>
                </div>
              </div>

              <div class="nsls-field">
                <label class="nsls-label">Importer un fichier (Photo ou Vidéo depuis votre appareil)</label>
                <input class="nsls-input" type="file" id="nsls-file-input" accept="image/*,video/*" ${this.uploadingMedia ? 'disabled' : ''} />
              </div>

              <div class="nsls-field">
                <label class="nsls-label">Ou coller l’URL directe de l’image / vidéo</label>
                <input class="nsls-input" type="url" id="nsls-new-url" placeholder="https://cdn.nanasore.com/produits/article.jpg ou .mp4" />
              </div>

              <div class="nsls-field">
                <label class="nsls-label">Nom du produit affiché en bas</label>
                <input class="nsls-input" type="text" id="nsls-new-title" placeholder="Nom exact de votre produit" />
              </div>

              <div class="nsls-grid-2">
                <div class="nsls-field">
                  <label class="nsls-label">Prix Live (XOF)</label>
                  <input class="nsls-input" type="number" id="nsls-new-price" placeholder="Ex : 15000" />
                </div>
                <div class="nsls-field">
                  <label class="nsls-label">Prix barré optionnel (XOF)</label>
                  <input class="nsls-input" type="number" id="nsls-new-oldprice" placeholder="Ex : 20000" />
                </div>
              </div>

              <div class="nsls-field">
                <label class="nsls-label">Numéro WhatsApp commande (avec indicatif pays)</label>
                <input class="nsls-input" type="text" id="nsls-new-wa" placeholder="Ex : 22666782920" value="${escapeHtml(this.state.defaultWhatsapp)}" />
              </div>

              <button type="button" class="nsls-btn nsls-btn-primary" style="width:100%;" data-action="add-media" ${this.uploadingMedia ? 'disabled' : ''}>
                ${this.uploadingMedia ? '⏳ Téléversement cloud en cours...' : '+ Insérer dans le carrousel Live Shopping'}
              </button>
            </section>

            <!-- Colonne 2 : File du carrousel configuré -->
            <section class="nsls-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
                <div>
                  <h3 class="nsls-card-title" style="margin:0;">2. Médias du Carrousel (${this.state.items.length})</h3>
                  <div class="nsls-sub">Synchronisé en temps réel avec les écrans spectateurs.</div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${catalogCount > 0 ? `
                    <button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-action="import-catalog">
                      📦 Importer boutique (${catalogCount})
                    </button>
                  ` : ''}
                  <button type="button" class="nsls-btn nsls-btn-wa nsls-btn-sm" data-action="launch-viewer">
                    ▶ Aperçu Spectateur
                  </button>
                </div>
              </div>

              <div class="nsls-items-list">
                ${this.state.items.length ? this.state.items.map((it, idx) => `
                  <div class="nsls-item-row">
                    <div class="nsls-item-thumb">
                      ${it.type === 'video'
                        ? `<video src="${escapeHtml(it.src)}" muted playsinline></video><span class="nsls-type-tag">Vidéo</span>`
                        : `<img src="${escapeHtml(it.src)}" alt="" /><span class="nsls-type-tag">Zoom</span>`}
                    </div>
                    <div class="nsls-item-info">
                      <div class="nsls-item-name">${idx + 1}. ${escapeHtml(it.title)}</div>
                      <div class="nsls-item-price">
                        ${formatXof(it.price)}
                        ${it.oldPrice ? `<span style="text-decoration:line-through; color:var(--nsls-muted); font-size:11px; margin-left:4px;">${formatXof(it.oldPrice)}</span>` : ''}
                      </div>
                      ${cleanPhone(it.whatsapp) ? `<div class="nsls-sub">WhatsApp : +${escapeHtml(cleanPhone(it.whatsapp))}</div>` : ''}
                    </div>
                    <div class="nsls-item-tools">
                      <button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-move-up="${idx}" title="Monter">↑</button>
                      <button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-move-down="${idx}" title="Descendre">↓</button>
                      <button type="button" class="nsls-btn nsls-btn-gold nsls-btn-sm" data-preview-idx="${idx}" title="Voir plein écran">👁️</button>
                      <button type="button" class="nsls-btn nsls-btn-danger nsls-btn-sm" data-del-id="${it.id}" title="Supprimer">✕</button>
                    </div>
                  </div>
                `).join('') : `
                  <div class="nsls-card-desc" style="text-align:center; padding:28px 12px;">
                    Votre carrousel est vide. Ajoutez une photo/vidéo à gauche${catalogCount > 0 ? ' ou cliquez sur « Importer boutique »' : ''}.
                  </div>
                `}
              </div>
            </section>
          </main>
        </div>

        ${this.isViewerOpen ? this.renderSpectatorViewer() : ''}
        ${this.checkoutItem ? this.renderCheckoutSheet() : ''}
      `;

      this.bindEvents();
    }

    renderSpectatorViewer() {
      const items = this.state.items;
      const active = items[this.currentIndex];
      if (!active) return '';

      return `
        <div class="nsls-viewer-overlay" id="nsls-viewer">
          <div class="nsls-top-bars">
            <div class="nsls-seg-row">
              ${items.map((_, i) => `
                <div class="nsls-seg ${i < this.currentIndex ? 'done' : ''}" data-seg="${i}">
                  <div class="nsls-seg-fill" style="width:${i < this.currentIndex ? '100%' : '0%'}"></div>
                </div>
              `).join('')}
            </div>

            <div class="nsls-viewer-head">
              <div class="nsls-live-pill">
                <span class="nsls-live-dot"></span>
                <span>LIVE SHOPPING • ${this.currentIndex + 1}/${items.length}</span>
              </div>
              <div class="nsls-viewer-top-btns">
                ${active.type === 'video' ? `
                  <button type="button" class="nsls-glass-icon" data-action="toggle-mute">
                    ${this.videoMuted ? '🔇 Son coupé' : '🔊 Son actif'}
                  </button>
                ` : ''}
                <button type="button" class="nsls-glass-icon" data-action="toggle-autoplay">
                  ${this.autoTimer ? '⏸ Auto' : '▶ Auto'}
                </button>
                <button type="button" class="nsls-glass-icon" data-action="close-viewer" title="Fermer">✕</button>
              </div>
            </div>
          </div>

          <div class="nsls-stage" id="nsls-stage">
            <div class="nsls-track" id="nsls-track" style="transform: translate3d(-${this.currentIndex * 100}%, 0, 0);">
              ${items.map((it, idx) => `
                <div class="nsls-slide" data-idx="${idx}">
                  ${it.type === 'video' ? `
                    <video class="nsls-slide-video"
                      src="${escapeHtml(it.src)}"
                      ${it.poster ? `poster="${escapeHtml(it.poster)}"` : ''}
                      playsinline
                      ${this.videoMuted ? 'muted' : ''}
                      controls
                    ></video>
                  ` : `
                    <div class="nsls-zoom-wrap">
                      <img class="nsls-zoom-img" src="${escapeHtml(it.src)}" alt="${escapeHtml(it.title)}" draggable="false" />
                    </div>
                  `}
                </div>
              `).join('')}
            </div>

            ${items.length > 1 ? `
              <button type="button" class="nsls-nav-arrow nsls-nav-prev" data-action="prev-slide" aria-label="Précédent">‹</button>
              <button type="button" class="nsls-nav-arrow nsls-nav-next" data-action="next-slide" aria-label="Suivant">›</button>
            ` : ''}

            ${active.type === 'image' ? `
              <div class="nsls-zoom-controls" title="Zoom image (Double-tap ou Pincement 2 doigts)">
                <button type="button" class="nsls-zoom-btn" data-action="zoom-out">−</button>
                <span class="nsls-zoom-level">${Math.round(this.zoom.scale * 100)}%</span>
                <button type="button" class="nsls-zoom-btn" data-action="zoom-in">+</button>
                <button type="button" class="nsls-zoom-btn" data-action="zoom-reset" title="Réinitialiser">↺</button>
              </div>
            ` : ''}

            <div class="nsls-bottom-microbar">
              <div class="nsls-micro-info">
                <div class="nsls-micro-title">${escapeHtml(active.title)}</div>
                <div class="nsls-micro-price-row">
                  <span class="nsls-micro-price">${formatXof(active.price)}</span>
                  ${active.oldPrice ? `<span class="nsls-micro-old">${formatXof(active.oldPrice)}</span>` : ''}
                </div>
              </div>
              <div class="nsls-micro-btns">
                <button type="button" class="nsls-cta-mini nsls-cta-buy" data-action="buy-active">
                  🛒 Acheter
                </button>
                <a class="nsls-cta-mini nsls-cta-wa" href="${this.buildWhatsappUrl(active)}" target="_blank" rel="noopener noreferrer">
                  💬 WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    renderCheckoutSheet() {
      const it = this.checkoutItem;
      if (!it) return '';
      return `
        <div class="nsls-sheet-backdrop" id="nsls-sheet-backdrop">
          <div class="nsls-sheet">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <div>
                <div style="font-size:14.5px; font-weight:800;">⚡ Achat 1-Clic — NaNa Switch</div>
                <div class="nsls-sub">${escapeHtml(it.title)} • ${formatXof(it.price)}</div>
              </div>
              <button type="button" class="nsls-btn nsls-btn-outline nsls-btn-sm" data-action="close-checkout">✕</button>
            </div>

            <div class="nsls-momo-grid">
              ${['Orange Money', 'Moov Money', 'Wave'].map(op => `
                <button type="button" class="nsls-momo-opt ${this.checkoutOperator === op ? 'active' : ''}" data-momo="${op}">${op}</button>
              `).join('')}
            </div>

            <div class="nsls-grid-2">
              <div class="nsls-field">
                <label class="nsls-label">Numéro Mobile Money</label>
                <input class="nsls-input" id="nsls-pay-phone" type="tel" placeholder="Saisissez votre numéro Mobile Money" />
              </div>
              <div class="nsls-field">
                <label class="nsls-label">Quantité</label>
                <input class="nsls-input" id="nsls-pay-qty" type="number" min="1" value="1" />
              </div>
            </div>

            <div style="display:flex; gap:8px; margin-top:4px;">
              <button type="button" class="nsls-btn nsls-btn-primary" style="flex:1;" data-action="confirm-pay" ${this.checkoutBusy ? 'disabled' : ''}>
                ${this.checkoutBusy ? '⏳ Validation en cours...' : '✓ Confirmer la commande'}
              </button>
              <a class="nsls-btn nsls-btn-wa" href="${this.buildWhatsappUrl(it)}" target="_blank" rel="noopener noreferrer">
                💬 WhatsApp
              </a>
            </div>
          </div>
        </div>
      `;
    }

    bindEvents() {
      const q = (sel) => this.root.querySelector(sel);

      const themeBtn = q('[data-action="toggle-theme"]');
      if (themeBtn) {
        themeBtn.addEventListener('click', () => {
          this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
          this.saveLocalState();
          this.render();
        });
      }

      const broadcastBtn = q('[data-action="toggle-broadcast"]');
      if (broadcastBtn) {
        broadcastBtn.addEventListener('click', () => {
          this.state.isLiveBroadcast = !this.state.isLiveBroadcast;
          this.saveToSupabase();
          this.render();
          this.toast(
            this.state.isLiveBroadcast
              ? 'Carrousel activé pour tous les spectateurs.'
              : 'Carrousel mis en brouillon (masqué aux spectateurs).'
          );
        });
      }

      const importBtn = q('[data-action="import-catalog"]');
      if (importBtn) {
        importBtn.addEventListener('click', () => this.importFromStoreCatalog());
      }

      const closeCfg = q('[data-action="close-config"]');
      if (closeCfg) closeCfg.addEventListener('click', () => this.closeConfigurator());

      this.root.querySelectorAll('[data-action="launch-viewer"]').forEach(b => {
        b.addEventListener('click', () => this.openSpectatorFullscreen(0));
      });

      const intervalSel = q('#nsls-interval');
      if (intervalSel) {
        intervalSel.addEventListener('change', () => {
          this.state.intervalSec = parseInt(intervalSel.value, 10) || 7;
          this.saveToSupabase();
        });
      }

      // Import fichier photo/vidéo avec upload persistant vers Cloud Nanasore (Supabase Storage / S3)
      const fileInp = q('#nsls-file-input');
      const typeSel = q('#nsls-new-type');
      const urlInp = q('#nsls-new-url');
      if (fileInp) {
        fileInp.addEventListener('change', async () => {
          const file = fileInp.files && fileInp.files[0];
          if (!file) return;
          const mediaType = file.type.startsWith('video/') ? 'video' : 'image';
          if (typeSel) typeSel.value = mediaType;
          const titleInp = q('#nsls-new-title');
          if (titleInp && !titleInp.value.trim()) {
            titleInp.value = file.name.replace(/\.[^.]+$/, '');
          }

          if (typeof this.options.onUploadMedia === 'function') {
            this.uploadingMedia = true;
            this.toast('Téléversement vers le cloud Nanasore en cours...');
            try {
              const cloudUrl = await this.options.onUploadMedia(file, mediaType);
              this.uploadingMedia = false;
              if (cloudUrl && urlInp) {
                urlInp.value = cloudUrl;
                this.toast('Média hébergé sur le cloud ! Cliquez sur « Insérer dans le carrousel ».');
              } else {
                this.toast('Échec de l’upload cloud. Collez une URL directe ou réessayez.');
              }
            } catch (err) {
              this.uploadingMedia = false;
              this.toast((err && err.message) || 'Erreur lors du téléversement du fichier.');
            }
          } else {
            this.toast('Collez une URL HTTPS directe (S3 / R2 / Supabase) pour que les spectateurs puissent la voir.');
          }
        });
      }

      const addBtn = q('[data-action="add-media"]');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const src = (urlInp && urlInp.value.trim()) || '';
          const type = (typeSel && typeSel.value) || 'image';
          const title = (q('#nsls-new-title') && q('#nsls-new-title').value.trim()) || 'Produit Live Shopping';
          const price = parseInt((q('#nsls-new-price') && q('#nsls-new-price').value) || '0', 10) || 0;
          const oldPrice = parseInt((q('#nsls-new-oldprice') && q('#nsls-new-oldprice').value) || '0', 10) || 0;
          const whatsapp = cleanPhone((q('#nsls-new-wa') && q('#nsls-new-wa').value.trim()) || this.state.defaultWhatsapp);

          if (!src || src.startsWith('blob:')) {
            this.toast('Importez un fichier (upload cloud) ou collez une URL HTTPS valide.');
            return;
          }
          this.state.defaultWhatsapp = whatsapp;
          this.addItem({ type, src, title, price, oldPrice, whatsapp });
        });
      }

      this.root.querySelectorAll('[data-move-up]').forEach(b => {
        b.addEventListener('click', () => this.moveItem(parseInt(b.dataset.moveUp, 10), -1));
      });
      this.root.querySelectorAll('[data-move-down]').forEach(b => {
        b.addEventListener('click', () => this.moveItem(parseInt(b.dataset.moveDown, 10), 1));
      });
      this.root.querySelectorAll('[data-preview-idx]').forEach(b => {
        b.addEventListener('click', () => this.openSpectatorFullscreen(parseInt(b.dataset.previewIdx, 10)));
      });
      this.root.querySelectorAll('[data-del-id]').forEach(b => {
        b.addEventListener('click', () => this.removeItem(b.dataset.delId));
      });

      if (this.isViewerOpen) {
        const closeV = q('[data-action="close-viewer"]');
        if (closeV) closeV.addEventListener('click', () => this.closeSpectatorFullscreen());

        const prevB = q('[data-action="prev-slide"]');
        if (prevB) prevB.addEventListener('click', () => this.prevSlide());

        const nextB = q('[data-action="next-slide"]');
        if (nextB) nextB.addEventListener('click', () => this.nextSlide());

        const autoB = q('[data-action="toggle-autoplay"]');
        if (autoB) autoB.addEventListener('click', () => this.toggleAutoPlay());

        const muteB = q('[data-action="toggle-mute"]');
        if (muteB) {
          muteB.addEventListener('click', () => {
            this.videoMuted = !this.videoMuted;
            const vid = this.root.querySelector(`.nsls-slide[data-idx="${this.currentIndex}"] video`);
            if (vid) vid.muted = this.videoMuted;
            this.render();
          });
        }

        const zIn = q('[data-action="zoom-in"]');
        const zOut = q('[data-action="zoom-out"]');
        const zRes = q('[data-action="zoom-reset"]');
        if (zIn) zIn.addEventListener('click', () => this.setZoomScale(this.zoom.scale + 0.6));
        if (zOut) zOut.addEventListener('click', () => this.setZoomScale(this.zoom.scale - 0.6));
        if (zRes) zRes.addEventListener('click', () => this.resetZoom(true));

        const buyB = q('[data-action="buy-active"]');
        if (buyB) {
          buyB.addEventListener('click', () => {
            const active = this.state.items[this.currentIndex];
            if (active) this.openCheckout(active);
          });
        }

        this.bindStageGestures();
      }

      if (this.checkoutItem) {
        const closeC = q('[data-action="close-checkout"]');
        if (closeC) closeC.addEventListener('click', () => { this.checkoutItem = null; this.render(); });

        this.root.querySelectorAll('[data-momo]').forEach(btn => {
          btn.addEventListener('click', () => {
            this.checkoutOperator = btn.dataset.momo;
            this.render();
          });
        });

        const confirmB = q('[data-action="confirm-pay"]');
        if (confirmB) {
          confirmB.addEventListener('click', () => {
            const phone = q('#nsls-pay-phone') ? q('#nsls-pay-phone').value : '';
            const qty = q('#nsls-pay-qty') ? q('#nsls-pay-qty').value : '1';
            this.confirmOrder(phone, qty);
          });
        }
      }
    }

    bindStageGestures() {
      const stage = this.root.querySelector('#nsls-stage');
      const track = this.root.querySelector('#nsls-track');
      if (!stage || !track) return;

      const isCurrentImage = () => {
        const it = this.state.items[this.currentIndex];
        return it && it.type === 'image';
      };

      const isInteractiveTarget = (el) => {
        return !!(el && el.closest('button, a, input, video, .nsls-bottom-microbar, .nsls-zoom-controls, .nsls-nav-arrow'));
      };

      stage.addEventListener('dblclick', (e) => {
        if (!isCurrentImage() || isInteractiveTarget(e.target)) return;
        this.cycleDoubleTapZoom();
      });

      stage.addEventListener('wheel', (e) => {
        if (!isCurrentImage() || isInteractiveTarget(e.target)) return;
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.35 : -0.35;
        this.setZoomScale(this.zoom.scale + step);
      }, { passive: false });

      stage.addEventListener('mousedown', (e) => {
        if (!isCurrentImage() || isInteractiveTarget(e.target) || this.zoom.scale <= 1.02) return;
        this.gesture.panning = true;
        this.gesture.startX = e.clientX;
        this.gesture.startY = e.clientY;
        this.gesture.startTx = this.zoom.tx;
        this.gesture.startTy = this.zoom.ty;
      });
      stage.addEventListener('mousemove', (e) => {
        if (!this.gesture.panning) return;
        this.zoom.tx = this.gesture.startTx + (e.clientX - this.gesture.startX);
        this.zoom.ty = this.gesture.startTy + (e.clientY - this.gesture.startY);
        this.applyZoomTransform(true);
      });
      if (this._boundMouseUpHandler) {
        window.removeEventListener('mouseup', this._boundMouseUpHandler);
      }
      this._boundMouseUpHandler = () => {
        if (this.gesture.panning) {
          this.gesture.panning = false;
          this.applyZoomTransform(false);
        }
      };
      window.addEventListener('mouseup', this._boundMouseUpHandler);

      const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

      stage.addEventListener('touchstart', (e) => {
        if (isInteractiveTarget(e.target)) return;

        if (e.touches.length === 2 && isCurrentImage()) {
          this.gesture.pinching = true;
          this.gesture.dragging = false;
          this.gesture.panning = false;
          this.gesture.pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
          this.gesture.pinchStartScale = this.zoom.scale;
          return;
        }

        if (e.touches.length === 1) {
          const now = Date.now();
          if (isCurrentImage() && now - this.gesture.lastTapTime < 280) {
            this.gesture.lastTapTime = 0;
            this.cycleDoubleTapZoom();
            return;
          }
          this.gesture.lastTapTime = now;

          this.gesture.startX = e.touches[0].clientX;
          this.gesture.startY = e.touches[0].clientY;
          this.gesture.deltaX = 0;

          if (isCurrentImage() && this.zoom.scale > 1.02) {
            this.gesture.panning = true;
            this.gesture.startTx = this.zoom.tx;
            this.gesture.startTy = this.zoom.ty;
          } else {
            this.gesture.dragging = true;
            track.classList.add('dragging');
          }
        }
      }, { passive: true });

      stage.addEventListener('touchmove', (e) => {
        if (this.gesture.pinching && e.touches.length === 2 && isCurrentImage()) {
          e.preventDefault();
          const dist = getTouchDist(e.touches[0], e.touches[1]);
          const ratio = dist / Math.max(10, this.gesture.pinchStartDist);
          this.setZoomScale(this.gesture.pinchStartScale * ratio);
          return;
        }

        if (this.gesture.panning && e.touches.length === 1) {
          e.preventDefault();
          this.zoom.tx = this.gesture.startTx + (e.touches[0].clientX - this.gesture.startX);
          this.zoom.ty = this.gesture.startTy + (e.touches[0].clientY - this.gesture.startY);
          this.applyZoomTransform(true);
          return;
        }

        if (this.gesture.dragging && e.touches.length === 1) {
          this.gesture.deltaX = e.touches[0].clientX - this.gesture.startX;
          const basePct = -this.currentIndex * 100;
          track.style.transform = `translate3d(calc(${basePct}% + ${this.gesture.deltaX}px), 0, 0)`;
        }
      }, { passive: false });

      stage.addEventListener('touchend', () => {
        if (this.gesture.pinching) {
          this.gesture.pinching = false;
          return;
        }
        if (this.gesture.panning) {
          this.gesture.panning = false;
          this.applyZoomTransform(false);
          return;
        }
        if (this.gesture.dragging) {
          this.gesture.dragging = false;
          track.classList.remove('dragging');
          if (Math.abs(this.gesture.deltaX) > 55) {
            if (this.gesture.deltaX < 0) this.nextSlide();
            else this.prevSlide();
          } else {
            track.style.transform = `translate3d(-${this.currentIndex * 100}%, 0, 0)`;
          }
        }
      }, { passive: true });
    }
  }

  global.NanasoreLiveShopCarousel = {
    instance: null,
    init: function (options) {
      if (this.instance) {
        this.instance.destroy();
        this.instance = null;
      }
      this.instance = new NanasoreLiveShopCarousel(options);
      return this.instance;
    },
    openConfigurator: function () {
      if (!this.instance) return;
      this.instance.openConfigurator();
    },
    openSpectator: function (idx) {
      if (!this.instance) return;
      this.instance.openSpectatorFullscreen(idx || 0);
    },
    setTheme: function (theme) {
      if (this.instance) this.instance.setTheme(theme);
    },
    setRole: function (role) {
      if (this.instance) this.instance.setRole(role);
    },
    setCatalogProducts: function (products) {
      if (this.instance) this.instance.setCatalogProducts(products);
    },
    close: function () {
      if (this.instance) this.instance.closeAll();
    },
    destroy: function () {
      if (this.instance) {
        this.instance.destroy();
        this.instance = null;
      }
    }
  };
})(window);
